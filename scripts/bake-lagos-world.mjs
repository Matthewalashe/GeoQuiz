/**
 * Bakes OpenStreetMap vector tiles (OpenFreeMap / OpenMapTiles schema) into the
 * compact binary world used by Wanda World (src/world).
 *
 *   1. Download tiles:   node scripts/bake-lagos-world.mjs --download
 *   2. Bake:             node scripts/bake-lagos-world.mjs
 *   (find landmark coordinates with: node scripts/find-pois.mjs "<regex>")
 *
 * Output: public/world/lagos.bin.gz (geometry, typed arrays; pre-gzipped because hosts
 *         rarely compress application/octet-stream — the client inflates it with DecompressionStream)
 *         public/world/lagos.json (names, POIs, streets, chunk index)
 *
 * Map data © OpenStreetMap contributors (ODbL), tiles by OpenFreeMap.
 */
import { VectorTile } from '@mapbox/vector-tile'
import Pbf from 'pbf'
import earcut from 'earcut'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import zlib from 'node:zlib'
import crypto from 'node:crypto'

const Z = 14
const TILES_X = [8344, 8353]
const TILES_Y = [7894, 7899]
const CACHE = 'scripts/.tilecache'
const OUT_DIR = 'public/world'
const TILEJSON = 'https://tiles.openfreemap.org/planet'

// World origin (metres are measured east/south of this point). Must match src/world/engine/geo.js
const ORIGIN = { lat: 6.4575, lng: 3.45 }
const M_PER_DEG_LAT = 110574
const M_PER_DEG_LNG = 111320 * Math.cos(ORIGIN.lat * Math.PI / 180)
const CHUNK = 1000 // metres

const toWorld = (lng, lat) => [(lng - ORIGIN.lng) * M_PER_DEG_LNG, -(lat - ORIGIN.lat) * M_PER_DEG_LAT]

const tile2lng = (x) => x / 2 ** Z * 360 - 180
const tile2lat = (y) => { const n = Math.PI - 2 * Math.PI * y / 2 ** Z; return 180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))) }

// ─── Download ────────────────────────────────────────────
if (process.argv.includes('--download')) {
  fs.mkdirSync(CACHE, { recursive: true })
  // curl is used instead of fetch: it honours system proxies on all platforms
  const tj = JSON.parse(execFileSync('curl', ['-s', '-m', '30', TILEJSON], { encoding: 'utf8' }))
  const tpl = tj.tiles[0]
  for (let x = TILES_X[0]; x <= TILES_X[1]; x++) for (let y = TILES_Y[0]; y <= TILES_Y[1]; y++) {
    const f = path.join(CACHE, `${Z}_${x}_${y}.pbf`)
    if (fs.existsSync(f) && fs.statSync(f).size > 0) continue
    execFileSync('curl', ['-s', '-m', '60', '--compressed', '-o', f, tpl.replace('{z}', Z).replace('{x}', x).replace('{y}', y)])
    console.log('downloaded', f)
  }
}

// ─── Geometry helpers ────────────────────────────────────
function ringArea(r) {
  let a = 0
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1])
  return a / 2
}

function centroid(r) {
  let x = 0, y = 0
  for (const p of r) { x += p[0]; y += p[1] }
  return [x / r.length, y / r.length]
}

/** Remove closing duplicate + points closer than `tol` metres + near-collinear points. */
function cleanRing(r, tol = 0.35) {
  const out = []
  for (const p of r) {
    const q = out[out.length - 1]
    if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > tol) out.push(p)
  }
  if (out.length > 1) {
    const a = out[0], b = out[out.length - 1]
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) <= tol) out.pop()
  }
  // drop collinear vertices
  let changed = true
  while (changed && out.length > 3) {
    changed = false
    for (let i = 0; i < out.length && out.length > 3; i++) {
      const a = out[(i + out.length - 1) % out.length], b = out[i], c = out[(i + 1) % out.length]
      const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
      const len = Math.hypot(c[0] - a[0], c[1] - a[1])
      if (len > 0 && Math.abs(cross) / len < 0.15) { out.splice(i, 1); changed = true; i-- }
    }
  }
  return out
}

/** Sutherland–Hodgman clip of a ring against an axis-aligned rect (lng/lat). */
function clipRing(ring, [w, s, e, n]) {
  const edges = [
    [(p) => p[0] >= w, (a, b) => { const t = (w - a[0]) / (b[0] - a[0]); return [w, a[1] + t * (b[1] - a[1])] }],
    [(p) => p[0] <= e, (a, b) => { const t = (e - a[0]) / (b[0] - a[0]); return [e, a[1] + t * (b[1] - a[1])] }],
    [(p) => p[1] >= s, (a, b) => { const t = (s - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), s] }],
    [(p) => p[1] <= n, (a, b) => { const t = (n - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), n] }],
  ]
  let out = ring
  for (const [inside, cut] of edges) {
    const inp = out; out = []
    if (!inp.length) break
    for (let i = 0; i < inp.length; i++) {
      const cur = inp[i], prev = inp[(i + inp.length - 1) % inp.length]
      if (inside(cur)) {
        if (!inside(prev)) out.push(cut(prev, cur))
        out.push(cur)
      } else if (inside(prev)) out.push(cut(prev, cur))
    }
  }
  return out
}

/** Clip a polyline to rect, returning 0..n pieces. */
function clipLine(line, [w, s, e, n]) {
  const pieces = []
  let cur = []
  for (let i = 0; i < line.length - 1; i++) {
    let [x0, y0] = line[i], [x1, y1] = line[i + 1]
    let t0 = 0, t1 = 1
    const dx = x1 - x0, dy = y1 - y0
    let ok = true
    for (const [p, q] of [[-dx, x0 - w], [dx, e - x0], [-dy, y0 - s], [dy, n - y0]]) {
      if (p === 0) { if (q < 0) { ok = false; break } continue }
      const r = q / p
      if (p < 0) { if (r > t1) { ok = false; break } if (r > t0) t0 = r }
      else { if (r < t0) { ok = false; break } if (r < t1) t1 = r }
    }
    if (!ok) { if (cur.length > 1) pieces.push(cur); cur = []; continue }
    const a = [x0 + t0 * dx, y0 + t0 * dy], b = [x0 + t1 * dx, y0 + t1 * dy]
    if (!cur.length) cur.push(a)
    cur.push(b)
    if (t1 < 1) { if (cur.length > 1) pieces.push(cur); cur = [] }
  }
  if (cur.length > 1) pieces.push(cur)
  return pieces
}

function simplifyLine(pts, tol) {
  if (pts.length < 3) return pts
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1
  const stack = [[0, pts.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    let max = 0, idx = -1
    const [ax, ay] = pts[a], [bx, by] = pts[b]
    const len = Math.hypot(bx - ax, by - ay) || 1e-9
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / len
      if (d > max) { max = d; idx = i }
    }
    if (max > tol) { keep[idx] = 1; stack.push([a, idx], [idx, b]) }
  }
  return pts.filter((_, i) => keep[i])
}

const hash = (n) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }

// ─── Classes ─────────────────────────────────────────────
// Ground polygon classes (index = id). Colours are decided client-side.
const GROUND = ['grass', 'wood', 'wetland', 'sand', 'farmland', 'pitch', 'industrial', 'commercial', 'residential',
  'hospital', 'school', 'cemetery', 'stadium', 'military', 'park', 'parking', 'railway', 'beach']
const GROUND_MAP = {
  grass: 'grass', wood: 'wood', forest: 'wood', wetland: 'wetland', sand: 'sand', beach: 'beach', farmland: 'farmland',
  pitch: 'pitch', playground: 'grass', theme_park: 'park', industrial: 'industrial', garages: 'industrial', retail: 'commercial',
  commercial: 'commercial', residential: 'residential', hospital: 'hospital', school: 'school', college: 'school',
  university: 'school', kindergarten: 'school', cemetery: 'cemetery', stadium: 'stadium', military: 'military',
  nature_reserve: 'wood', park: 'park', railway: 'railway', bus_station: 'parking',
}
const WATER = ['ocean', 'lake', 'river', 'dock', 'pond', 'swimming_pool']
const ROAD = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service', 'track', 'path', 'rail', 'transit', 'pier', 'canal']

// ─── Read tiles ──────────────────────────────────────────
const buildings = []
const ground = [] // { cls, rings (world) }
const water = []
const lines = []   // { cls, bridge, tunnel, construction, layer, pts }
const pois = []
const services = [] // [name, kind, lat, lng]
const SERVICE_KIND = { car: 'garage', fuel: 'fuel', restaurant: 'food', fast_food: 'food', cafe: 'food', bakery: 'food', ice_cream: 'food', bar: 'lounge', police: 'police', clothing_store: 'shop', grocery: 'shop', pharmacy: 'shop' }
const places = []
const streets = new Map() // name -> [{cls, pts}]

const files = fs.readdirSync(CACHE).filter((f) => f.endsWith('.pbf'))
if (!files.length) { console.error('No tiles. Run with --download first.'); process.exit(1) }

for (const f of files) {
  const [, , tx, ty] = f.match(/(\d+)_(\d+)_(\d+)/).map(Number)
  const bounds = [tile2lng(tx), tile2lat(ty + 1), tile2lng(tx + 1), tile2lat(ty)] // w s e n
  const t = new VectorTile(new Pbf(fs.readFileSync(path.join(CACHE, f))))
  const each = (layer, fn) => { const l = t.layers[layer]; if (l) for (let i = 0; i < l.length; i++) fn(l.feature(i)) }
  const polys = (g) => g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []
  const linesOf = (g) => g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []

  each('building', (ft) => {
    const p = ft.properties
    for (const poly of polys(ft.toGeoJSON(tx, ty, Z).geometry)) {
      const c = centroid(poly[0])
      if (c[0] < bounds[0] || c[0] >= bounds[2] || c[1] < bounds[1] || c[1] >= bounds[3]) continue // owned by another tile
      const rings = poly.map((r) => cleanRing(r.map(([lng, lat]) => toWorld(lng, lat)))).filter((r) => r.length >= 3)
      if (!rings.length) continue
      const area = Math.abs(ringArea(rings[0]))
      if (area < 14) continue
      buildings.push({ rings, area, h: p.render_height ?? 5, minH: p.render_min_height ?? 0, real: (p.render_height ?? 5) !== 5 })
    }
  })

  const addArea = (target, cls, geom) => {
    for (const poly of polys(geom)) {
      const rings = poly.map((r) => clipRing(r, bounds)).filter((r) => r.length >= 3)
        .map((r) => cleanRing(r.map(([lng, lat]) => toWorld(lng, lat)), 0.5)).filter((r) => r.length >= 3)
      if (rings.length && Math.abs(ringArea(rings[0])) > 4) target.push({ cls, rings })
    }
  }
  each('water', (ft) => { const c = ft.properties.class; if (WATER.includes(c)) addArea(water, WATER.indexOf(c), ft.toGeoJSON(tx, ty, Z).geometry) })
  for (const layer of ['landcover', 'landuse', 'park']) {
    each(layer, (ft) => {
      const p = ft.properties
      const g = GROUND_MAP[p.subclass] && layer === 'landcover' ? GROUND_MAP[p.subclass] : GROUND_MAP[p.class]
      if (!g) return
      addArea(ground, GROUND.indexOf(g), ft.toGeoJSON(tx, ty, Z).geometry)
    })
  }

  each('transportation', (ft) => {
    const p = ft.properties
    let cls = p.class
    const construction = cls.endsWith('_construction')
    if (construction) cls = cls.replace('_construction', '')
    if (cls === 'bridge') cls = 'pier' // man_made=bridge areas
    if (!ROAD.includes(cls)) return
    if (cls === 'path' && p.subclass !== 'footway' && p.subclass !== 'pedestrian' && p.subclass !== 'cycleway') return
    const geom = ft.toGeoJSON(tx, ty, Z).geometry
    if (geom.type.includes('Polygon')) return
    for (const l of linesOf(geom)) {
      for (const piece of clipLine(l, bounds)) {
        lines.push({ cls: ROAD.indexOf(cls), bridge: p.brunnel === 'bridge', tunnel: p.brunnel === 'tunnel', construction,
          oneway: p.oneway === 1, layer: p.layer ?? 0, ramp: p.ramp === 1, pts: piece.map(([lng, lat]) => toWorld(lng, lat)) })
      }
    }
  })
  each('waterway', (ft) => {
    const p = ft.properties
    if (p.class !== 'canal' && p.class !== 'river') return
    for (const l of linesOf(ft.toGeoJSON(tx, ty, Z).geometry)) for (const piece of clipLine(l, bounds)) {
      lines.push({ cls: ROAD.indexOf('canal'), bridge: false, tunnel: false, construction: false, oneway: false, layer: 0, ramp: false,
        pts: piece.map(([lng, lat]) => toWorld(lng, lat)) })
    }
  })

  each('transportation_name', (ft) => {
    const p = ft.properties
    if (!p.name || !['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor'].includes(p.class)) return
    for (const l of linesOf(ft.toGeoJSON(tx, ty, Z).geometry)) for (const piece of clipLine(l, bounds)) {
      if (!streets.has(p.name)) streets.set(p.name, [])
      streets.get(p.name).push({ cls: p.class, pts: simplifyLine(piece.map(([lng, lat]) => toWorld(lng, lat)), 3) })
    }
  })

  each('place', (ft) => {
    const p = ft.properties
    if (!p.name || !['suburb', 'town', 'island', 'neighbourhood', 'city', 'village', 'quarter'].includes(p.class)) return
    const [lng, lat] = ft.toGeoJSON(tx, ty, Z).geometry.coordinates
    if (lng < bounds[0] || lng >= bounds[2] || lat < bounds[1] || lat >= bounds[3]) return
    places.push({ name: p['name:en'] || p.name, cls: p.class, lat: +lat.toFixed(5), lng: +lng.toFixed(5) })
  })

  const POI_CLASSES = new Set(['stadium', 'hospital', 'college', 'museum', 'theatre', 'cinema', 'grocery', 'place_of_worship', 'lodging',
    'shop', 'ferry_terminal', 'railway', 'bus', 'park', 'golf', 'toll_booth', 'attraction', 'town_hall', 'library', 'harbor', 'zoo', 'monument'])
  each('poi', (ft) => {
    const p = ft.properties
    // everyday services for Wanda World's driving loop (mechanics, fuel, places to cool off, police)
    const kind = SERVICE_KIND[p.class]
    if (kind) {
      const [lng, lat] = ft.toGeoJSON(tx, ty, Z).geometry.coordinates
      if (lng >= bounds[0] && lng < bounds[2] && lat >= bounds[1] && lat < bounds[3]) services.push([p.name || '', kind, +lat.toFixed(5), +lng.toFixed(5)])
    }
    if (!p.name || !POI_CLASSES.has(p.class) || p.name.length < 4) return
    if (p.class === 'bus' && p.subclass !== 'bus_station') return
    if (p.class === 'shop' && p.subclass !== 'mall') return
    if (p.class === 'grocery' && p.subclass !== 'marketplace') return
    if (p.class === 'hospital' && p.subclass !== 'hospital') return
    if (/^(market|church|mosque)$/i.test(p.name) || p.name === p.name.toLowerCase()) return
    const [lng, lat] = ft.toGeoJSON(tx, ty, Z).geometry.coordinates
    if (lng < bounds[0] || lng >= bounds[2] || lat < bounds[1] || lat >= bounds[3]) return
    pois.push({ name: p.name, cls: p.class, sub: p.subclass, rank: p.rank, lat: +lat.toFixed(5), lng: +lng.toFixed(5) })
  })
}

// ─── Merge line pieces split at tile edges ───────────────
function mergeLines(list) {
  const key = (p) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`
  const groups = new Map()
  for (const l of list) {
    const g = `${l.cls}|${l.bridge}|${l.tunnel}|${l.construction}|${l.layer}|${l.oneway}|${l.ramp}`
    if (!groups.has(g)) groups.set(g, [])
    groups.get(g).push(l)
  }
  const out = []
  for (const items of groups.values()) {
    const byEnd = new Map()
    const add = (k, l) => { if (!byEnd.has(k)) byEnd.set(k, []); byEnd.get(k).push(l) }
    for (const l of items) { add(key(l.pts[0]), l); add(key(l.pts[l.pts.length - 1]), l) }
    const used = new Set()
    for (const l of items) {
      if (used.has(l)) continue
      used.add(l)
      let pts = l.pts.slice()
      // extend forward then backward
      for (const dir of [1, -1]) {
        for (;;) {
          const end = dir === 1 ? pts[pts.length - 1] : pts[0]
          const cand = (byEnd.get(key(end)) || []).find((o) => !used.has(o))
          if (!cand) break
          used.add(cand)
          let op = cand.pts
          const startsHere = key(op[0]) === key(end)
          if (dir === 1) { if (!startsHere) op = op.slice().reverse(); pts = pts.concat(op.slice(1)) }
          else { if (startsHere) op = op.slice().reverse(); pts = op.slice(0, -1).concat(pts) }
        }
      }
      out.push({ ...l, pts })
    }
  }
  return out
}
const merged = mergeLines(lines).map((l) => ({ ...l, pts: simplifyLine(l.pts, 0.6) })).filter((l) => l.pts.length >= 2)

// ─── Synthesised heights for untagged buildings ──────────
for (let i = 0; i < buildings.length; i++) {
  const b = buildings[i]
  if (b.real) continue
  const [cx, cz] = centroid(b.rings[0])
  const r = hash(Math.round(cx * 7) ^ Math.round(cz * 13))
  let floors
  if (b.area < 45) floors = 1
  else if (b.area < 130) floors = 1 + Math.floor(r * 2.2)
  else if (b.area < 350) floors = 1 + Math.floor(r * r * 4)
  else if (b.area < 1200) floors = 2 + Math.floor(r * r * 5)
  else if (b.area < 3000) floors = 2 + Math.floor(r * 4)
  else floors = 2 + Math.floor(r * 2)
  b.h = floors * 3.3 + 0.5
}

// ─── Pack buildings by chunk ─────────────────────────────
const chunkOf = (x, z) => [Math.floor(x / CHUNK), Math.floor(z / CHUNK)]
const chunkMap = new Map()
for (const b of buildings) {
  const [cx, cz] = chunkOf(...centroid(b.rings[0]))
  const k = `${cx},${cz}`
  if (!chunkMap.has(k)) chunkMap.set(k, { cx, cz, items: [] })
  chunkMap.get(k).items.push(b)
}
const chunks = [...chunkMap.values()].sort((a, b) => a.cz - b.cz || a.cx - b.cx)

const bRings = [], ringLen = [], pts = [], bH = [], bMinH = [], bFlags = []
const chunkIndex = []
let bi = 0
for (const c of chunks) {
  const ox = (c.cx + 0.5) * CHUNK, oz = (c.cz + 0.5) * CHUNK
  chunkIndex.push({ cx: c.cx, cz: c.cz, start: bi, count: c.items.length })
  for (const b of c.items) {
    // points are delta-encoded per ring (first point relative to chunk centre) so gzip packs them tightly
    const rings = b.rings.slice(0, 255)
    for (const r of rings) {
      let px = 0, pz = 0
      const n = Math.min(r.length, 65535)
      for (let i = 0; i < n; i++) {
        const x = Math.round((r[i][0] - ox) * 10), z = Math.round((r[i][1] - oz) * 10)
        pts.push(x - px, z - pz); px = x; pz = z
      }
      ringLen.push(n)
    }
    bRings.push(rings.length)
    bH.push(Math.min(65535, Math.round(b.h * 10)))
    bMinH.push(Math.min(65535, Math.round(b.minH * 10)))
    bFlags.push(b.real ? 1 : 0)
    bi++
  }
}

// ─── Triangulate ground & water ──────────────────────────
function triangulate(items) {
  const pos = [], idx = [], cls = []
  for (const it of items) {
    const flat = [], holes = []
    for (const r of it.rings) { if (flat.length) holes.push(flat.length / 2); for (const p of r) flat.push(p[0], p[1]) }
    const tri = earcut(flat, holes)
    const base = pos.length / 2
    for (let i = 0; i < flat.length; i += 2) { pos.push(Math.round(flat[i] * 10), Math.round(flat[i + 1] * 10)); cls.push(it.cls) }
    for (const t of tri) idx.push(base + t)
  }
  return { pos, idx, cls }
}
const G = triangulate(ground)
const W = triangulate(water)

// ─── Lines ───────────────────────────────────────────────
const lStart = [0], lPt = [], lCls = [], lFlags = [], lLayer = []
for (const l of merged) {
  for (const [x, z] of l.pts) lPt.push(Math.round(x * 10), Math.round(z * 10))
  lStart.push(lPt.length / 2)
  lCls.push(l.cls)
  lFlags.push((l.bridge ? 1 : 0) | (l.tunnel ? 2 : 0) | (l.construction ? 4 : 0) | (l.oneway ? 8 : 0) | (l.ramp ? 16 : 0))
  lLayer.push(Math.max(-8, Math.min(8, l.layer)))
}

// ─── Write binary ────────────────────────────────────────
const sections = {
  bRings: new Uint8Array(bRings), ringLen: new Uint16Array(ringLen), bPts: new Int16Array(pts),
  bH: new Uint16Array(bH), bMinH: new Uint16Array(bMinH), bFlags: new Uint8Array(bFlags),
  gPos: new Int32Array(G.pos), gIdx: new Uint32Array(G.idx), gCls: new Uint8Array(G.cls),
  wPos: new Int32Array(W.pos), wIdx: new Uint32Array(W.idx), wCls: new Uint8Array(W.cls),
  lStart: new Uint32Array(lStart), lPt: new Int32Array(lPt), lCls: new Uint8Array(lCls), lFlags: new Uint8Array(lFlags), lLayer: new Int8Array(lLayer),
}
const layout = {}
let offset = 0
for (const [name, arr] of Object.entries(sections)) {
  offset = Math.ceil(offset / 4) * 4
  layout[name] = { type: arr.constructor.name, offset, length: arr.length }
  offset += arr.byteLength
}
const bin = Buffer.alloc(offset)
for (const [name, arr] of Object.entries(sections)) Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength).copy(bin, layout[name].offset)

// world bounds in metres from tile coverage
const [wx0, wz0] = toWorld(tile2lng(TILES_X[0]), tile2lat(TILES_Y[0]))
const [wx1, wz1] = toWorld(tile2lng(TILES_X[1] + 1), tile2lat(TILES_Y[1] + 1))

/** Drop exact duplicates that appear in several overlapping tiles. */
function dedupeServices(list) {
  const seen = new Set()
  return list.filter((s) => { const k = s.join(); if (seen.has(k)) return false; seen.add(k); return true })
}

// dedupe POIs by name within 150m
const poiOut = []
for (const p of pois.sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))) {
  if (poiOut.some((q) => q.name === p.name && Math.hypot((q.lat - p.lat) * M_PER_DEG_LAT, (q.lng - p.lng) * M_PER_DEG_LNG) < 150)) continue
  poiOut.push(p)
}
const placeOut = []
for (const p of places) if (!placeOut.some((q) => q.name === p.name)) placeOut.push(p)
const streetOut = [...streets.entries()].map(([name, segs]) => ({
  name, cls: segs[0].cls, lines: segs.map((s) => s.pts.map(([x, z]) => [Math.round(x), Math.round(z)])),
}))

const meta = {
  version: 1,
  attribution: '© OpenStreetMap contributors · OpenFreeMap',
  origin: ORIGIN, chunkSize: CHUNK, bounds: { minX: wx0, minZ: wz0, maxX: wx1, maxZ: wz1 },
  classes: { ground: GROUND, water: WATER, road: ROAD },
  layout, chunks: chunkIndex,
  pois: poiOut, places: placeOut, streets: streetOut, services: dedupeServices(services),
}

fs.mkdirSync(OUT_DIR, { recursive: true })
const gz = zlib.gzipSync(bin, { level: 9 })
// content hash → ?v= query, so the service worker can cache the 2.7 MB file forever
meta.binVersion = crypto.createHash('sha1').update(gz).digest('hex').slice(0, 12)
fs.writeFileSync(path.join(OUT_DIR, 'lagos.bin.gz'), gz)
fs.rmSync(path.join(OUT_DIR, 'lagos.bin'), { force: true })
fs.writeFileSync(path.join(OUT_DIR, 'lagos.json'), JSON.stringify(meta))
console.log({
  buildings: buildings.length, realHeights: buildings.filter((b) => b.real).length, buildingPts: pts.length / 2,
  ground: ground.length, water: water.length, lines: merged.length, linePts: lPt.length / 2,
  pois: poiOut.length, places: placeOut.length, streets: streetOut.length, chunks: chunks.length,
  binKB: Math.round(bin.length / 1024), jsonKB: Math.round(JSON.stringify(meta).length / 1024),
})
