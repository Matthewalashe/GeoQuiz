/**
 * City geometry worker.
 * Turns the baked Lagos data (public/world/lagos.bin) into GPU-ready typed arrays so the
 * main thread never stalls: building shells + roofs, ground cover, water, roads & bridges,
 * tree placements and collision data.
 */
import earcut from 'earcut'

const ROAD_WIDTH = { motorway: 20, trunk: 16, primary: 13, secondary: 10, tertiary: 8, minor: 6, service: 4, track: 3.5, path: 2.2, rail: 4, transit: 4, pier: 4, canal: 6 }
const ROAD_Y = { canal: 0.06, rail: 0.1, path: 0.12, track: 0.13, service: 0.14, minor: 0.15, tertiary: 0.16, secondary: 0.17, primary: 0.18, trunk: 0.19, motorway: 0.2, transit: 0.1, pier: 1.2 }
const DRIVABLE = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor'])

const GROUND_COLOR = {
  grass: 0x86b04e, wood: 0x4f8a3a, wetland: 0x6a9a5a, sand: 0xf0dfae, beach: 0xf6e4b4, farmland: 0xa9b85e, pitch: 0x5fae4a,
  industrial: 0xb3a998, commercial: 0xc7b9a2, residential: 0xc6ad86, hospital: 0xdccfc4, school: 0xd8c98f, cemetery: 0x96b46e,
  stadium: 0x8fbb62, military: 0xa6ad86, park: 0x74b04a, parking: 0x9c9a96, railway: 0xa89c8a,
}
const GROUND_Y = { residential: 0.02, commercial: 0.022, industrial: 0.024, military: 0.026, railway: 0.028, school: 0.03, hospital: 0.03, parking: 0.032, farmland: 0.034, grass: 0.036, cemetery: 0.036, stadium: 0.038, park: 0.04, wood: 0.042, wetland: 0.044, sand: 0.046, beach: 0.046, pitch: 0.05 }
const TREE_DENSITY = { wood: 1 / 70, park: 1 / 200, grass: 1 / 450, wetland: 1 / 260, cemetery: 1 / 260, school: 1 / 900, hospital: 1 / 900, residential: 1 / 2500, military: 1 / 900, farmland: 1 / 900 }

// Building palettes — stylised Lagos: sun-washed paint, longspan roofing, teal/blue glass.
const PLASTER = [0xf3e6c8, 0xf6efe0, 0xeccb94, 0xe08f62, 0xf4d77a, 0xb5d6a6, 0xa6d0e2, 0xeab0a6, 0xd7d2c6, 0xf2c29a, 0xfbeedb, 0xe3dccd, 0xc7e0d0, 0xf0a96e]
const GLASS = [0x6fa9c4, 0x4d7189, 0x9cc0cf, 0x5f9ea4, 0x7c93ab, 0x9a8a72]
// rusty zinc and the coloured aluminium "longspan" sheets that cover modern Lagos houses
const ROOFING = [0x9b5a3c, 0xa8432f, 0x2f6595, 0x3f7f4c, 0x7d2f30, 0x8f8a80, 0x6e4a36, 0xb5603e, 0x9b9a92]
const CONCRETE = [0xb7b2a8, 0xc8c3b8, 0xaba79e, 0xd4cfc3]
const AWNING = [0xd8402f, 0x2a6fb0, 0x2f9a5a, 0xf2b630, 0xe0702a, 0x7b3fa0, 0x1f9aa0]
const SIDEWALK = { primary: 2.6, secondary: 2.4, tertiary: 2.0, minor: 1.6 }

const hash = (n) => { n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); return ((n ^ (n >>> 16)) >>> 0) / 4294967296 }
const pick = (arr, r) => arr[Math.floor(r * arr.length) % arr.length]

class Grow {
  constructor(Type, cap = 4096) { this.Type = Type; this.a = new Type(cap); this.n = 0 }
  push(...v) {
    if (this.n + v.length > this.a.length) { const b = new this.Type(Math.max(this.a.length * 2, this.n + v.length)); b.set(this.a); this.a = b }
    for (let i = 0; i < v.length; i++) this.a[this.n++] = v[i]
  }
  out() { return this.a.slice(0, this.n) }
}

function sections(buffer, layout) {
  const out = {}
  const T = { Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array }
  for (const [name, { type, offset, length }] of Object.entries(layout)) out[name] = new T[type](buffer, offset, length)
  return out
}

function signedArea(r) {
  let a = 0
  for (let i = 0, n = r.length / 2; i < n; i++) {
    const j = (i + 1) % n
    a += r[i * 2] * r[j * 2 + 1] - r[j * 2] * r[i * 2 + 1]
  }
  return a / 2
}

function reverseRing(r) {
  const o = new Float32Array(r.length)
  for (let i = 0, n = r.length / 2; i < n; i++) { o[i * 2] = r[(n - 1 - i) * 2]; o[i * 2 + 1] = r[(n - 1 - i) * 2 + 1] }
  return o
}

// ─── Occupancy raster (4 m cells) for tree placement & water collision ──
const CELL = 4
const OCC_BUILDING = 1, OCC_ROAD = 2, OCC_WATER = 4, OCC_POOL = 8
let occ, occW, occH, occX0, occZ0
function occInit(b) {
  occX0 = b.minX; occZ0 = b.minZ
  occW = Math.ceil((b.maxX - b.minX) / CELL); occH = Math.ceil((b.maxZ - b.minZ) / CELL)
  occ = new Uint8Array(occW * occH)
}
const occAt = (x, z) => {
  const i = Math.floor((x - occX0) / CELL), j = Math.floor((z - occZ0) / CELL)
  return i < 0 || j < 0 || i >= occW || j >= occH ? OCC_WATER : occ[j * occW + i]
}
function occPolygon(ring, ox, oz, flag) {
  let minZ = Infinity, maxZ = -Infinity
  const n = ring.length / 2
  for (let i = 0; i < n; i++) { const z = ring[i * 2 + 1] + oz; if (z < minZ) minZ = z; if (z > maxZ) maxZ = z }
  const j0 = Math.max(0, Math.floor((minZ - occZ0) / CELL)), j1 = Math.min(occH - 1, Math.floor((maxZ - occZ0) / CELL))
  const xs = []
  for (let j = j0; j <= j1; j++) {
    const zc = occZ0 + (j + 0.5) * CELL
    xs.length = 0
    for (let i = 0, k = n - 1; i < n; k = i++) {
      const zi = ring[i * 2 + 1] + oz, zk = ring[k * 2 + 1] + oz
      if ((zi > zc) !== (zk > zc)) xs.push(ring[i * 2] + ox + (zc - zi) / (zk - zi) * (ring[k * 2] - ring[i * 2]))
    }
    xs.sort((a, b) => a - b)
    for (let q = 0; q + 1 < xs.length; q += 2) {
      const i0 = Math.max(0, Math.floor((xs[q] - occX0) / CELL)), i1 = Math.min(occW - 1, Math.floor((xs[q + 1] - occX0) / CELL))
      for (let i = i0; i <= i1; i++) occ[j * occW + i] |= flag
    }
  }
}
function occTriangle(ax, az, bx, bz, cx, cz, flag) {
  const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - occX0) / CELL)), i1 = Math.min(occW - 1, Math.floor((Math.max(ax, bx, cx) - occX0) / CELL))
  const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - occZ0) / CELL)), j1 = Math.min(occH - 1, Math.floor((Math.max(az, bz, cz) - occZ0) / CELL))
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
  if (Math.abs(d) < 1e-9) return
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const px = occX0 + (i + 0.5) * CELL, pz = occZ0 + (j + 0.5) * CELL
    const l1 = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / d
    const l2 = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / d
    if (l1 >= -0.05 && l2 >= -0.05 && l1 + l2 <= 1.05) occ[j * occW + i] |= flag
  }
}
function occLine(x0, z0, x1, z1, half, flag) {
  const len = Math.hypot(x1 - x0, z1 - z0), steps = Math.max(1, Math.ceil(len / 2))
  const r = Math.ceil(half / CELL)
  for (let s = 0; s <= steps; s++) {
    const x = x0 + (x1 - x0) * s / steps, z = z0 + (z1 - z0) * s / steps
    const ci = Math.floor((x - occX0) / CELL), cj = Math.floor((z - occZ0) / CELL)
    for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
      if (i >= 0 && j >= 0 && i < occW && j < occH) occ[j * occW + i] |= flag
    }
  }
}

// ─── Main build ──────────────────────────────────────────
let EXCL = []
function build({ buffer, meta, exclusions = [] }) {
  EXCL = exclusions
  const S = sections(buffer, meta.layout)
  const { chunks, chunkSize, bounds, classes } = meta
  const progress = (p, label) => self.postMessage({ type: 'progress', p, label })
  occInit(bounds)

  // ── decode buildings ──
  progress(0.05, 'Reading 170,000 buildings…')
  const decoded = [] // per chunk: [{rings:[Float32Array], h, minH, real, area}]
  let ri = 0, pi = 0
  for (const c of chunks) {
    const list = []
    for (let b = c.start; b < c.start + c.count; b++) {
      const rings = []
      for (let r = 0; r < S.bRings[b]; r++) {
        const n = S.ringLen[ri++]
        const ring = new Float32Array(n * 2)
        let x = 0, z = 0
        for (let k = 0; k < n; k++) {
          x += S.bPts[pi * 2]; z += S.bPts[pi * 2 + 1]; pi++
          ring[k * 2] = x / 10; ring[k * 2 + 1] = z / 10
        }
        rings.push(ring)
      }
      const area = Math.abs(signedArea(rings[0]))
      list.push({ id: b, rings, h: S.bH[b] / 10, minH: S.bMinH[b] / 10, real: S.bFlags[b] & 1, area })
    }
    decoded.push(list)
  }

  // ── roads first: buildings look at them to put shop awnings on street-facing walls ──
  progress(0.08, 'Laying the roads…')
  const roads = buildRoads(S, classes.road)

  // ── buildings → geometry ──
  const chunkOut = []
  for (let ci = 0; ci < chunks.length; ci++) {
    const c = chunks[ci]
    const ox = (c.cx + 0.5) * chunkSize, oz = (c.cz + 0.5) * chunkSize
    const groups = [makeGroup(), makeGroup()] // major, minor
    const segs = new Grow(Float32Array, 4096)
    const props = new Grow(Float32Array, 1024) // rooftop clutter: x, y, z, rot, type (chunk-local)
    const signs = new Grow(Float32Array, 1024) // shop signboards over awnings: x, y, z, rot, width (chunk-local)
    const walls = new Grow(Float32Array, 256) // big advert spaces on tall street-facing walls: x, y, z, rot, width (chunk-local)
    for (const b of decoded[ci]) {
      // make room for hand-built landmark models
      const r0 = b.rings[0]
      let bx = 0, bz = 0
      for (let k = 0; k < r0.length; k += 2) { bx += r0[k]; bz += r0[k + 1] }
      bx = bx / (r0.length / 2) + ox; bz = bz / (r0.length / 2) + oz
      if (exclusions.some((e) => (bx - e.x) ** 2 + (bz - e.z) ** 2 < e.r * e.r)) { b.skip = true; continue }
      const minor = b.area < 150 && b.h < 10
      addBuilding(minor ? groups[1] : groups[0], b, ox, oz, props, signs, walls)
      // collision segments (world space) + occupancy
      for (const r of b.rings) {
        const n = r.length / 2
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n
          segs.push(r[i * 2] + ox, r[i * 2 + 1] + oz, r[j * 2] + ox, r[j * 2 + 1] + oz, b.h)
        }
      }
      occPolygon(b.rings[0], ox, oz, OCC_BUILDING)
    }
    chunkOut.push({ cx: c.cx, cz: c.cz, ox, oz, major: groupOut(groups[0]), minor: groupOut(groups[1]), segs: segs.out(), props: props.out(), signs: signs.out(), walls: walls.out() })
    if (ci % 20 === 0) progress(0.12 + 0.45 * ci / chunks.length, 'Raising the skyline…')
  }

  // ── lamps + billboard sites need both roads and buildings in the raster ──
  const furniture = placeStreetFurniture(roads.furnitureEdges)

  // ── ground + water ──
  progress(0.62, 'Painting the ground…')
  const ground = flatLayer(S.gPos, S.gIdx, (v) => {
    const name = classes.ground[S.gCls[v]]
    return { y: GROUND_Y[name] ?? 0.03, color: GROUND_COLOR[name] ?? 0xc9bca3 }
  })
  const water = flatLayer(S.wPos, S.wIdx, (v) => {
    const pool = classes.water[S.wCls[v]] === 'swimming_pool'
    return { y: pool ? 0.35 : 0.0, color: pool ? 1 : 0 }
  }, true)
  for (let t = 0; t < S.wIdx.length; t += 3) {
    const a = S.wIdx[t], b = S.wIdx[t + 1], c = S.wIdx[t + 2]
    const pool = classes.water[S.wCls[a]] === 'swimming_pool'
    occTriangle(S.wPos[a * 2] / 10, S.wPos[a * 2 + 1] / 10, S.wPos[b * 2] / 10, S.wPos[b * 2 + 1] / 10, S.wPos[c * 2] / 10, S.wPos[c * 2 + 1] / 10, pool ? OCC_POOL : OCC_WATER)
  }

  // ── trees ──
  progress(0.8, 'Planting palms…')
  const trees = placeTrees(S, classes, decoded, chunks, chunkSize, roads.streetEdges)

  // ── water collision bitset (bridges override it on the main thread) ──
  const waterBits = new Uint8Array(Math.ceil(occW * occH / 8))
  for (let i = 0; i < occ.length; i++) if ((occ[i] & OCC_WATER) && !(occ[i] & OCC_ROAD)) waterBits[i >> 3] |= 1 << (i & 7)

  // attach trees to chunks
  for (const co of chunkOut) co.trees = trees.get(`${co.cx},${co.cz}`) || null
  const extraTreeChunks = [...trees.entries()].filter(([k]) => !chunkOut.some((co) => `${co.cx},${co.cz}` === k))
    .map(([k, t]) => { const [cx, cz] = k.split(',').map(Number); return { cx, cz, ox: (cx + 0.5) * chunkSize, oz: (cz + 0.5) * chunkSize, major: null, minor: null, segs: new Float32Array(0), trees: t } })

  progress(0.95, 'Opening the city…')
  const all = chunkOut.concat(extraTreeChunks)
  const transfer = []
  for (const c of all) {
    for (const g of [c.major, c.minor]) if (g) transfer.push(g.pos.buffer, g.fac.buffer, g.bd.buffer, g.idx.buffer)
    transfer.push(c.segs.buffer)
    if (c.props) transfer.push(c.props.buffer)
    if (c.signs) transfer.push(c.signs.buffer)
    if (c.walls) transfer.push(c.walls.buffer)
    if (c.trees) transfer.push(c.trees.data.buffer)
  }
  const walk = roads.walk
  transfer.push(ground.pos.buffer, ground.col.buffer, ground.idx.buffer, water.pos.buffer, water.col.buffer, water.idx.buffer,
    roads.pos.buffer, roads.uv.buffer, roads.info.buffer, roads.idx.buffer, roads.pillars.buffer, roads.drive.buffer,
    roads.driveIndex.buffer, roads.decks.buffer, walk.pos.buffer, walk.uv.buffer, walk.idx.buffer,
    furniture.lamps.buffer, furniture.boards.buffer, waterBits.buffer)
  self.postMessage({
    type: 'done',
    chunks: all,
    ground, water,
    roads: { pos: roads.pos, uv: roads.uv, info: roads.info, idx: roads.idx, pillars: roads.pillars, drive: roads.drive, driveIndex: roads.driveIndex, decks: roads.decks, walk },
    furniture,
    waterGrid: { bits: waterBits, w: occW, h: occH, x0: occX0, z0: occZ0, cell: CELL },
  }, transfer)
}

function makeGroup() {
  return { pos: new Grow(Int16Array, 8192), fac: new Grow(Int16Array, 8192), bd: new Grow(Uint8Array, 8192), idx: new Grow(Uint32Array, 8192), v: 0 }
}
function groupOut(g) {
  if (!g.v) return null
  return { pos: g.pos.out(), fac: g.fac.out(), bd: g.bd.out(), idx: g.idx.out() }
}

function buildingStyle(b) {
  const r = hash(b.id * 2654435761)
  const r2 = hash(b.id * 40503 + 7)
  let style, wall, roof
  if (b.minH > 1.5) { style = 5; wall = pick(CONCRETE, r2); roof = pick(CONCRETE, r) } // canopies, skybridges, raised roofs
  else if (b.h >= 40) { style = r < 0.55 ? 3 : 2; wall = pick(GLASS, r2); roof = pick(CONCRETE, r) }
  else if (b.h >= 18) { style = r < 0.4 ? 2 : 1; wall = style === 2 ? pick(GLASS, r2) : pick(PLASTER, r2); roof = pick(CONCRETE, r) }
  else if (b.area > 2500 && b.h < 12) { style = 4; wall = pick([0xd9d3c6, 0xc7c2b6, 0xe8dfcc, 0xafb7bd], r2); roof = pick(ROOFING, r) }
  else if (b.h >= 7) { style = 1; wall = pick(PLASTER, r2); roof = r < 0.35 ? pick(ROOFING, r2) : pick(CONCRETE, r) }
  else { style = 0; wall = pick(PLASTER, r2); roof = pick(ROOFING, r2) }
  return { style, wall, roof, seed: Math.floor(r2 * 16), r, r2 }
}

const rgbOf = (c) => [(c >> 16) & 255, (c >> 8) & 255, c & 255]

/** Oriented bounding box of a ring (min-area over its edge directions); u is the long axis. */
function orientedBox(r) {
  const n = r.length / 2
  let best = null
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    let ax = r[j * 2] - r[i * 2], az = r[j * 2 + 1] - r[i * 2 + 1]
    const l = Math.hypot(ax, az)
    if (l < 0.5) continue
    ax /= l; az /= l
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity
    for (let k = 0; k < n; k++) {
      const x = r[k * 2], z = r[k * 2 + 1], p = x * ax + z * az, q = -x * az + z * ax
      if (p < a0) a0 = p; if (p > a1) a1 = p; if (q < b0) b0 = q; if (q > b1) b1 = q
    }
    const area = (a1 - a0) * (b1 - b0)
    if (!best || area < best.area) best = { area, ax, az, pa: (a0 + a1) / 2, pb: (b0 + b1) / 2, ea: (a1 - a0) / 2, eb: (b1 - b0) / 2 }
  }
  if (!best) return null
  let { ax, az, ea, eb } = best
  const cx = ax * best.pa - az * best.pb, cz = az * best.pa + ax * best.pb
  let ux = ax, uz = az, vx = -az, vz = ax
  if (eb > ea) { [ea, eb] = [eb, ea]; ux = -az; uz = ax; vx = -ax; vz = -az }
  return { area: best.area, cx, cz, ux, uz, vx, vz, ea, eb }
}

function pointInRing(r, x, z) {
  let inside = false
  for (let i = 0, n = r.length / 2, j = n - 1; i < n; j = i++) {
    const xi = r[i * 2], zi = r[i * 2 + 1], xj = r[j * 2], zj = r[j * 2 + 1]
    if ((zi > z) !== (zj > z) && x < xi + (z - zi) / (zj - zi) * (xj - xi)) inside = !inside
  }
  return inside
}

/**
 * Emits a planar polygon (metres) into a building group. `up` is the side the face should
 * point to (outward/upward); winding is fixed to match. uvOf(p) → façade coords in metres.
 */
function poly(g, P, up, rgb, info, uvOf) {
  const [a, b, c] = P
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]
  const flip = n[0] * up[0] + n[1] * up[1] + n[2] * up[2] < 0
  const v0 = g.v
  for (const p of P) {
    const [u, v] = uvOf(p)
    g.pos.push(Math.round(p[0] * 10), Math.round(p[1] * 10), Math.round(p[2] * 10))
    g.fac.push(Math.round(u * 10) % 32000, Math.round(v * 10))
    g.bd.push(rgb[0], rgb[1], rgb[2], info)
    g.v++
  }
  for (let i = 1; i < P.length - 1; i++) {
    if (flip) g.idx.push(v0, v0 + i + 1, v0 + i)
    else g.idx.push(v0, v0 + i, v0 + i + 1)
  }
}

/** Hipped roof over the footprint's oriented box, with a small overhang and an eave soffit. */
function hipRoof(g, box, eaveY, rgb, info) {
  const o = 0.45
  const A = box.ea + o, B = box.eb + o
  const R = Math.max(0, A - B)
  const H = Math.min(3.4, Math.max(1.1, B * 0.62))
  const at = (a, b, y) => [box.cx + box.ux * a + box.vx * b, y, box.cz + box.uz * a + box.vz * b]
  const E1 = at(A, B, eaveY), E2 = at(-A, B, eaveY), E3 = at(-A, -B, eaveY), E4 = at(A, -B, eaveY)
  const R1 = at(R, 0, eaveY + H), R2 = at(-R, 0, eaveY + H)
  // façade coords: along the ridge / down the slope, so corrugation runs downhill
  const uvA = (p) => [(p[0] - box.cx) * box.ux + (p[2] - box.cz) * box.uz, p[1] * 3]
  const uvB = (p) => [(p[0] - box.cx) * box.vx + (p[2] - box.cz) * box.vz, p[1] * 3]
  const roofInfo = info | 8
  poly(g, R > 0.01 ? [E1, E2, R2, R1] : [E1, E2, R1], [box.vx, 1, box.vz], rgb, roofInfo, uvA)
  poly(g, R > 0.01 ? [E3, E4, R1, R2] : [E3, E4, R1], [-box.vx, 1, -box.vz], rgb, roofInfo, uvA)
  poly(g, [E4, E1, R1], [box.ux, 1, box.uz], rgb, roofInfo, uvB)
  poly(g, [E2, E3, R2], [-box.ux, 1, -box.uz], rgb, roofInfo, uvB)
  // soffit seen from the street
  poly(g, [E1, E2, E3, E4].map((p) => [p[0], p[1] - 0.02, p[2]]), [0, -1, 0], [205, 196, 182], roofInfo, (p) => [p[0], p[2]])
}

/**
 * Building shell: walls (+ parapet), roof (hipped for simple houses, flat otherwise),
 * awnings on street-facing shop walls and rooftop clutter for flat roofs.
 */
function addBuilding(g, b, ox, oz, props, signs, walls) {
  const { style, wall, roof, seed, r, r2 } = buildingStyle(b)
  const floorH = style === 4 ? 6 : 3.3
  // align the roofline with the floor grid so the façade never ends in half a window
  const h = style <= 3 && b.minH <= 1.5 ? Math.max(floorH, Math.round(b.h / floorH) * floorH) : b.h
  const box = b.rings.length === 1 && b.rings[0].length <= 20 ? orientedBox(b.rings[0]) : null
  const hip = box && b.area / box.area > 0.8 && box.eb > 2.2 && box.eb < 14 &&
    ((style === 0 && r < 0.88) || (style === 1 && h <= 14 && r < 0.35) || (style === 4 && r < 0.5))
  const parapet = !hip && style !== 5 && (style >= 1 || r < 0.6) ? (style >= 2 ? 1.3 : 0.9) : 0
  const top = Math.round(h * 10), base = Math.round(b.minH * 10), crown = Math.round((h + parapet) * 10)
  const wRGB = rgbOf(wall), rRGB = rgbOf(roof)
  const info = style | (seed << 4)
  // walls: outer rings clockwise (negative area), holes counter-clockwise → left-hand normals face outward
  const rings = b.rings.map((ring, i) => {
    const a = signedArea(ring)
    return (i === 0 ? a > 0 : a < 0) ? reverseRing(ring) : ring
  })
  for (const ring of rings) {
    const n = ring.length / 2
    let u = 0
    const v0 = g.v
    for (let i = 0; i <= n; i++) {
      const k = i % n
      if (i > 0) { const p = (i - 1) % n; u += Math.hypot(ring[k * 2] - ring[p * 2], ring[k * 2 + 1] - ring[p * 2 + 1]) }
      const x = Math.round(ring[k * 2] * 10), z = Math.round(ring[k * 2 + 1] * 10), uu = Math.round(u * 10) % 32000
      g.pos.push(x, base, z, x, crown, z)
      g.fac.push(uu, base, uu, crown)
      g.bd.push(wRGB[0], wRGB[1], wRGB[2], info, wRGB[0], wRGB[1], wRGB[2], info)
      g.v += 2
      if (parapet) {
        // inner face of the parapet (roof flag → no windows)
        g.pos.push(x, top, z, x, crown, z)
        g.fac.push(uu, top, uu, crown)
        g.bd.push(wRGB[0], wRGB[1], wRGB[2], info | 8, wRGB[0], wRGB[1], wRGB[2], info | 8)
        g.v += 2
      }
    }
    const stride = parapet ? 4 : 2
    for (let i = 0; i < n; i++) {
      const a = v0 + i * stride, b2 = a + stride
      g.idx.push(a, b2, b2 + 1, a, b2 + 1, a + 1)
      if (parapet) g.idx.push(a + 2, b2 + 3, b2 + 2, a + 2, a + 3, b2 + 3)
    }
  }
  // roof
  if (hip) {
    hipRoof(g, box, h, rRGB, info)
  } else {
    const flat = [], holes = []
    for (const ring of rings) { if (flat.length) holes.push(flat.length / 2); for (let i = 0; i < ring.length; i++) flat.push(ring[i]) }
    const tri = earcut(flat, holes)
    const v0 = g.v
    for (let i = 0; i < flat.length; i += 2) {
      const x = Math.round(flat[i] * 10), z = Math.round(flat[i + 1] * 10)
      g.pos.push(x, top, z)
      g.fac.push(x, z)
      g.bd.push(rRGB[0], rRGB[1], rRGB[2], info | 8)
      g.v++
    }
    for (let t = 0; t < tri.length; t += 3) {
      const a = tri[t], b2 = tri[t + 1], c = tri[t + 2]
      const ny = (flat[b2 * 2 + 1] - flat[a * 2 + 1]) * (flat[c * 2] - flat[a * 2]) - (flat[b2 * 2] - flat[a * 2]) * (flat[c * 2 + 1] - flat[a * 2 + 1])
      if (ny >= 0) g.idx.push(v0 + a, v0 + b2, v0 + c)
      else g.idx.push(v0 + a, v0 + c, v0 + b2)
    }
    // rooftop clutter: polytanks on stands, AC units / generators, satellite dishes, solar panels
    if (b.area > 45 && b.minH <= 1.5 && style !== 5) {
      const want = b.area < 160 ? 1 : b.area < 700 ? 2 : style >= 2 ? 3 : 4
      const ring = rings[0]
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
      for (let k = 0; k < ring.length; k += 2) { minX = Math.min(minX, ring[k]); maxX = Math.max(maxX, ring[k]); minZ = Math.min(minZ, ring[k + 1]); maxZ = Math.max(maxZ, ring[k + 1]) }
      let placed = 0
      for (let t = 0; t < 14 && placed < want; t++) {
        const x = minX + hash(b.id * 31 + t * 7) * (maxX - minX), z = minZ + hash(b.id * 17 + t * 13 + 5) * (maxZ - minZ)
        const m = 1.4
        if (!pointInRing(ring, x, z) || !pointInRing(ring, x + m, z) || !pointInRing(ring, x - m, z) || !pointInRing(ring, x, z + m) || !pointInRing(ring, x, z - m)) continue
        const k = hash(b.id * 7 + t)
        const type = style >= 2 ? (k < 0.6 ? 1 : 2) : k < 0.55 ? 0 : k < 0.75 ? 1 : k < 0.9 ? 2 : 3
        props.push(x, h, z, hash(b.id + t) * Math.PI * 2, type)
        placed++
      }
    }
  }
  // wallscape advert on the longest street-facing wall of tall blocks
  if (h >= 15 && style >= 1 && style <= 3 && b.minH <= 1.5 && walls) {
    const ring = rings[0], n = ring.length / 2
    let best = null
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const x0 = ring[i * 2], z0 = ring[i * 2 + 1], x1 = ring[j * 2], z1 = ring[j * 2 + 1]
      const len = Math.hypot(x1 - x0, z1 - z0)
      if (len < 9 || (best && len <= best.len)) continue
      const dx = (x1 - x0) / len, dz = (z1 - z0) / len
      let nx = -dz, nz = dx
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2
      if (pointInRing(ring, mx + nx * 0.3, mz + nz * 0.3)) { nx = -nx; nz = -nz }
      const road = [6, 12, 20].some((d) => occAt(mx + nx * d + ox, mz + nz * d + oz) & OCC_ROAD)
      if (road) best = { len, mx, mz, nx, nz }
    }
    if (best) {
      const w = Math.min(best.len * 0.8, 18, h * 0.9)
      walls.push(best.mx + best.nx * 0.1, Math.max(w / 4 + 4, h - w / 4 - 2.5), best.mz + best.nz * 0.1, Math.atan2(best.nx, best.nz), w)
    }
  }
  // shop awnings along street-facing walls of low/mid-rise blocks
  if ((style === 1 || (style === 0 && b.area > 90)) && b.minH <= 1.5 && r2 > 0.25) {
    const ring = rings[0], n = ring.length / 2
    const aRGB = rgbOf(pick(AWNING, hash(b.id * 3 + 1)))
    const ainfo = 6 | (seed << 4)
    const ay = Math.min(3.1, h - 0.4)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const x0 = ring[i * 2], z0 = ring[i * 2 + 1], x1 = ring[j * 2], z1 = ring[j * 2 + 1]
      const len = Math.hypot(x1 - x0, z1 - z0)
      if (len < 3.5) continue
      const dx = (x1 - x0) / len, dz = (z1 - z0) / len
      let nx = -dz, nz = dx
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2
      if (pointInRing(ring, mx + nx * 0.3, mz + nz * 0.3)) { nx = -nx; nz = -nz }
      const near = (d) => occAt(mx + nx * d + ox, mz + nz * d + oz) & OCC_ROAD
      if (!near(4) && !near(8)) continue
      const inset = Math.min(0.6, len * 0.1), depth = 1.5
      const ax0 = x0 + dx * inset, az0 = z0 + dz * inset, ax1 = x1 - dx * inset, az1 = z1 - dz * inset
      const P = [[ax0, ay, az0], [ax1, ay, az1], [ax1 + nx * depth, ay - 0.55, az1 + nz * depth], [ax0 + nx * depth, ay - 0.55, az0 + nz * depth]]
      const uvOf = (p) => [(p[0] - x0) * dx + (p[2] - z0) * dz, (p[0] - x0) * nx + (p[2] - z0) * nz]
      poly(g, P, [nx, 1, nz], aRGB, ainfo, uvOf)
      poly(g, P, [0, -1, 0], aRGB, ainfo, uvOf)
      // valance
      const V = [P[3], P[2], [P[2][0], P[2][1] - 0.35, P[2][2]], [P[3][0], P[3][1] - 0.35, P[3][2]]]
      poly(g, V, [nx, 0, nz], aRGB, ainfo, uvOf)
      // signboard slot on the wall above the awning (faces the street)
      const sw = Math.min(len - inset * 2 - 0.4, 7.5)
      if (sw > 2.4) {
        // on the wall above the awning, or (single-storey shops) standing on the roof edge
        if (h > ay + 1.6) signs.push(mx + nx * 0.06, ay + 0.75, mz + nz * 0.06, Math.atan2(nx, nz), sw)
        else signs.push(mx + nx * 0.6, h + 0.55, mz + nz * 0.6, Math.atan2(nx, nz), sw)
      }
    }
  }
}

function flatLayer(posDm, idx, styleOf, isWater = false) {
  const n = posDm.length / 2
  const pos = new Float32Array(n * 3), col = new Uint8Array(n * 4)
  for (let v = 0; v < n; v++) {
    const { y, color } = styleOf(v)
    pos[v * 3] = posDm[v * 2] / 10; pos[v * 3 + 1] = y; pos[v * 3 + 2] = posDm[v * 2 + 1] / 10
    if (isWater) { col[v * 4] = color * 255 }
    else { col[v * 4] = (color >> 16) & 255; col[v * 4 + 1] = (color >> 8) & 255; col[v * 4 + 2] = color & 255 }
    col[v * 4 + 3] = 255
  }
  const out = new Uint32Array(idx.length)
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2]
    const ny = (pos[b * 3 + 2] - pos[a * 3 + 2]) * (pos[c * 3] - pos[a * 3]) - (pos[b * 3] - pos[a * 3]) * (pos[c * 3 + 2] - pos[a * 3 + 2])
    out[t] = a
    if (ny >= 0) { out[t + 1] = b; out[t + 2] = c } else { out[t + 1] = c; out[t + 2] = b }
  }
  return { pos, col, idx: out }
}

// ─── Roads & bridges ─────────────────────────────────────
function buildRoads(S, ROAD) {
  const pos = new Grow(Float32Array, 1 << 16), uv = new Grow(Float32Array, 1 << 16), info = new Grow(Uint8Array, 1 << 16), idx = new Grow(Uint32Array, 1 << 16)
  const pillars = new Grow(Float32Array, 4096)
  const drive = new Grow(Float32Array, 1 << 16) // x,y,z triples of drivable lines
  const driveIndex = new Grow(Uint32Array, 4096) // per line: start(pt), count, cls, flags
  const decks = new Grow(Float32Array, 4096) // x0,y0,z0,x1,y1,z1,halfWidth
  const streetEdges = [] // for street palms: {pts, w}
  const furnitureEdges = [] // lamps + billboards: {X, Y, Z, A, w, cls, bridge}
  // pavements: a wider ribbon drawn under the asphalt, so junctions stay clean
  const wPos = new Grow(Float32Array, 1 << 16), wUv = new Grow(Float32Array, 1 << 16), wIdx = new Grow(Uint32Array, 1 << 16)
  let wv = 0
  let v = 0
  const nLines = S.lStart.length - 1

  for (let l = 0; l < nLines; l++) {
    const cls = ROAD[S.lCls[l]], flags = S.lFlags[l], layer = S.lLayer[l]
    const bridge = (flags & 1) !== 0, tunnel = (flags & 2) !== 0, construction = (flags & 4) !== 0
    if (tunnel) continue
    const s0 = S.lStart[l], s1 = S.lStart[l + 1], n = s1 - s0
    if (n < 2) continue
    const px = new Float32Array(n), pz = new Float32Array(n), along = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      px[i] = S.lPt[(s0 + i) * 2] / 10; pz[i] = S.lPt[(s0 + i) * 2 + 1] / 10
      if (i) along[i] = along[i - 1] + Math.hypot(px[i] - px[i - 1], pz[i] - pz[i - 1])
    }
    const L = along[n - 1]
    if (L < 1) continue
    const w = (ROAD_WIDTH[cls] ?? 6) * (construction ? 0.8 : 1)
    const baseY = ROAD_Y[cls] ?? 0.15
    // bridge elevation profile
    let H = 0, ramp = 1
    if (bridge) {
      H = L > 300 ? Math.min(14, 7 + L / 600) : Math.max(5.5, 5.5 * Math.max(1, layer))
      ramp = Math.min(L * 0.4, 30 + H * 10)
    }
    const smooth = (t) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
    const yAt = (s) => bridge ? baseY + H * smooth(s / ramp) * smooth((L - s) / ramp) : baseY
    const py = new Float32Array(n)
    for (let i = 0; i < n; i++) py[i] = yAt(along[i])

    // resample long bridge segments so the ramp profile is smooth
    let X = px, Z = pz, Y = py, A = along
    if (bridge) {
      const rx = [], rz = [], ry = [], ra = []
      for (let i = 0; i < n - 1; i++) {
        const seg = along[i + 1] - along[i], steps = Math.max(1, Math.ceil(seg / 12))
        for (let k = 0; k < steps; k++) {
          const t = k / steps, s = along[i] + seg * t
          rx.push(px[i] + (px[i + 1] - px[i]) * t); rz.push(pz[i] + (pz[i + 1] - pz[i]) * t); ry.push(yAt(s)); ra.push(s)
        }
      }
      rx.push(px[n - 1]); rz.push(pz[n - 1]); ry.push(yAt(L)); ra.push(L)
      X = Float32Array.from(rx); Z = Float32Array.from(rz); Y = Float32Array.from(ry); A = Float32Array.from(ra)
    }
    const m = X.length
    const clsId = S.lCls[l]
    const flagByte = (bridge ? 1 : 0) | (flags & 8 ? 2 : 0) | (construction ? 4 : 0)

    // ribbon top surface
    const left = new Float32Array(m * 2), right = new Float32Array(m * 2)
    for (let i = 0; i < m; i++) {
      const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1)
      let tx = X[b] - X[a], tz = Z[b] - Z[a]
      const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl
      let miter = 1
      if (i > 0 && i < m - 1) {
        let sx = X[i + 1] - X[i], sz = Z[i + 1] - Z[i]
        const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl
        miter = 1 / Math.max(0.4, tx * sx + tz * sz)
      }
      const nx = -tz * w / 2 * miter, nz = tx * w / 2 * miter
      left[i * 2] = X[i] + nx; left[i * 2 + 1] = Z[i] + nz
      right[i * 2] = X[i] - nx; right[i * 2 + 1] = Z[i] - nz
    }
    const top0 = v
    for (let i = 0; i < m; i++) {
      pos.push(left[i * 2], Y[i], left[i * 2 + 1], right[i * 2], Y[i], right[i * 2 + 1])
      uv.push(-1, A[i], 1, A[i])
      info.push(clsId, flagByte, 0, Math.min(255, Math.round(L / 8)), clsId, flagByte, 0, Math.min(255, Math.round(L / 8)))
      v += 2
    }
    for (let i = 0; i < m - 1; i++) {
      const a = top0 + i * 2
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
    }

    if (bridge) {
      // parapets + deck edge (outer faces) and underside
      const side = (edge, outward) => {
        const s0v = v
        for (let i = 0; i < m; i++) {
          const x = edge[i * 2], z = edge[i * 2 + 1]
          pos.push(x, Y[i] - 1.4, z, x, Y[i] + 0.7, z)
          uv.push(0, A[i], 1, A[i])
          info.push(clsId, flagByte, 1, 0, clsId, flagByte, 1, 0)
          v += 2
        }
        for (let i = 0; i < m - 1; i++) {
          const a = s0v + i * 2
          if (outward) idx.push(a, a + 2, a + 3, a, a + 3, a + 1)
          else idx.push(a, a + 3, a + 2, a, a + 1, a + 3)
        }
      }
      side(left, true); side(right, false)
      const u0 = v
      for (let i = 0; i < m; i++) {
        pos.push(left[i * 2], Y[i] - 1.4, left[i * 2 + 1], right[i * 2], Y[i] - 1.4, right[i * 2 + 1])
        uv.push(0, A[i], 1, A[i])
        info.push(clsId, flagByte, 1, 0, clsId, flagByte, 1, 0)
        v += 2
      }
      for (let i = 0; i < m - 1; i++) { const a = u0 + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
      // pillars every ~32 m where the deck is high enough
      let next = 16
      for (let i = 0; i < m - 1; i++) {
        while (next <= A[i + 1]) {
          const t = (next - A[i]) / Math.max(1e-6, A[i + 1] - A[i])
          const y = Y[i] + (Y[i + 1] - Y[i]) * t
          if (y > 3) pillars.push(X[i] + (X[i + 1] - X[i]) * t, y - 1.4, Z[i] + (Z[i + 1] - Z[i]) * t, w)
          next += 32
        }
        if (cls !== 'rail' && cls !== 'pier' && cls !== 'path') decks.push(X[i], Y[i], Z[i], X[i + 1], Y[i + 1], Z[i + 1], w / 2)
      }
    } else {
      for (let i = 0; i < m - 1; i++) occLine(X[i], Z[i], X[i + 1], Z[i + 1], w / 2 + 1, OCC_ROAD)
      const sw = SIDEWALK[cls]
      if (sw && !construction) {
        // ruv = (signed metres from the centre line, half road width, metres along)
        const half = w / 2 + sw, w0 = wv
        for (let i = 0; i < m; i++) {
          const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1)
          let tx = X[b] - X[a], tz = Z[b] - Z[a]
          const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl
          let miter = 1
          if (i > 0 && i < m - 1) {
            let sx = X[i + 1] - X[i], sz = Z[i + 1] - Z[i]
            const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl
            miter = 1 / Math.max(0.4, tx * sx + tz * sz)
          }
          const nx = -tz * half * miter, nz = tx * half * miter
          wPos.push(X[i] + nx, baseY - 0.04, Z[i] + nz, X[i] - nx, baseY - 0.04, Z[i] - nz)
          wUv.push(-half, w / 2, A[i], half, w / 2, A[i])
          wv += 2
        }
        for (let i = 0; i < m - 1; i++) { const a = w0 + i * 2; wIdx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
      }
    }

    if (DRIVABLE.has(cls) && !construction) {
      const start = drive.n / 3
      for (let i = 0; i < m; i++) drive.push(X[i], Y[i], Z[i])
      driveIndex.push(start, m, clsId, flagByte)
      if (!bridge && (cls === 'trunk' || cls === 'primary' || cls === 'secondary')) streetEdges.push({ X, Z, A, w })
      if (cls === 'motorway' || cls === 'trunk' || cls === 'primary' || cls === 'secondary') furnitureEdges.push({ X, Y, Z, A, w: w + (SIDEWALK[cls] || 0) * 2, walk: !!SIDEWALK[cls], cls, bridge })
    }
  }
  return {
    pos: pos.out(), uv: uv.out(), info: info.out(), idx: idx.out(), pillars: pillars.out(), drive: drive.out(), driveIndex: driveIndex.out(), decks: decks.out(),
    walk: { pos: wPos.out(), uv: wUv.out(), idx: wIdx.out() }, streetEdges, furnitureEdges,
  }
}

// ─── Street lamps + billboard sites ──────────────────────
function placeStreetFurniture(edges) {
  const lamps = new Grow(Float32Array, 8192) // x, y, z, rotY (arm points at the road)
  const boards = new Grow(Float32Array, 1024) // x, z, rotY (face looks at the road), width
  const sample = (e, s) => {
    let i = 0
    while (i < e.A.length - 2 && e.A[i + 1] < s) i++
    const t = (s - e.A[i]) / Math.max(1e-6, e.A[i + 1] - e.A[i])
    let dx = e.X[i + 1] - e.X[i], dz = e.Z[i + 1] - e.Z[i]
    const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl
    return { x: e.X[i] + (e.X[i + 1] - e.X[i]) * t, y: e.Y[i] + (e.Y[i + 1] - e.Y[i]) * t, z: e.Z[i] + (e.Z[i + 1] - e.Z[i]) * t, dx, dz }
  }
  const free = (x, z) => !(occAt(x, z) & (OCC_BUILDING | OCC_WATER | OCC_POOL))
  let boardSeed = 7
  const placedBoards = []
  for (const e of edges) {
    const L = e.A[e.A.length - 1]
    // lamps: staggered on both sides (on bridges, along the parapet)
    const gap = e.bridge ? 45 : 38
    for (let s = 12, k = 0; s < L - 6; s += gap, k++) {
      const p = sample(e, s)
      const side = k % 2 ? 1 : -1
      const off = e.bridge ? e.w / 2 - 0.4 : e.walk ? e.w / 2 - 0.6 : e.w / 2 + 0.9
      const x = p.x - p.dz * off * side, z = p.z + p.dx * off * side
      // skip spots that fall on another carriageway (dual roads are separate OSM ways)
      if (!e.bridge && (!free(x, z) || occAt(x - p.dz * 2.5 * side, z + p.dx * 2.5 * side) & OCC_ROAD)) continue
      lamps.push(x, e.bridge ? p.y : 0, z, Math.atan2(p.dz * side, -p.dx * side))
    }
    // billboards: on the big roads, set back from the pavement where there is open ground
    if (e.bridge || L < 160) continue
    for (let s = 60; s < L - 60; s += 240) {
      boardSeed = (boardSeed * 16807) % 2147483647
      const side = boardSeed % 2 ? 1 : -1
      const p = sample(e, s)
      const off = e.w / 2 + 5
      const x = p.x - p.dz * off * side, z = p.z + p.dx * off * side
      const fx = p.dx * 5, fz = p.dz * 5
      if (!free(x, z) || !free(x + fx, z + fz) || !free(x - fx, z - fz) || occAt(x, z) & OCC_ROAD) continue
      if (placedBoards.some((b) => (b[0] - x) ** 2 + (b[1] - z) ** 2 < 300 * 300)) continue
      placedBoards.push([x, z])
      // face the road, turned a little towards traffic on the near carriageway
      boards.push(x, z, Math.atan2(p.dz * side, -p.dx * side) + 0.25 * side, 10)
    }
  }
  return { lamps: lamps.out(), boards: boards.out() }
}

// ─── Trees ───────────────────────────────────────────────
function placeTrees(S, classes, decoded, chunks, chunkSize, streetEdges) {
  const perChunk = new Map()
  let seed = 1337
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
  const MAX_PER_CHUNK = 900
  const add = (x, z, type, scale) => {
    const f = occAt(x, z)
    if (f & (OCC_BUILDING | OCC_ROAD | OCC_WATER | OCC_POOL)) return
    if (EXCL.some((e) => (x - e.x) ** 2 + (z - e.z) ** 2 < e.r * e.r)) return
    const k = `${Math.floor(x / chunkSize)},${Math.floor(z / chunkSize)}`
    let c = perChunk.get(k)
    if (!c) { c = []; perChunk.set(k, c) }
    if (c.length >= MAX_PER_CHUNK * 5 * 3) return // over-collect, then shuffle + cap below
    c.push(x, z, scale, rnd() * Math.PI * 2, type)
  }
  // 1. vegetated ground polygons
  for (let t = 0; t < S.gIdx.length; t += 3) {
    const a = S.gIdx[t], b = S.gIdx[t + 1], c = S.gIdx[t + 2]
    const name = classes.ground[S.gCls[a]]
    const dens = TREE_DENSITY[name]
    if (!dens) continue
    const ax = S.gPos[a * 2] / 10, az = S.gPos[a * 2 + 1] / 10, bx = S.gPos[b * 2] / 10, bz = S.gPos[b * 2 + 1] / 10, cx = S.gPos[c * 2] / 10, cz = S.gPos[c * 2 + 1] / 10
    const area = Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2
    let count = area * dens
    count = Math.floor(count) + (rnd() < count % 1 ? 1 : 0)
    const palmBias = name === 'wetland' || name === 'sand' ? 0.75 : name === 'wood' ? 0.25 : 0.4
    for (let i = 0; i < count; i++) {
      let r1 = rnd(), r2 = rnd()
      if (r1 + r2 > 1) { r1 = 1 - r1; r2 = 1 - r2 }
      const x = ax + r1 * (bx - ax) + r2 * (cx - ax), z = az + r1 * (bz - az) + r2 * (cz - az)
      const roll = rnd()
      add(x, z, roll < palmBias ? 0 : roll < 0.92 ? 1 : 2, 0.75 + rnd() * 0.6)
    }
  }
  // 2. palms lining the big roads
  for (const e of streetEdges) {
    const off = e.w / 2 + 3
    for (let s = 10; s < e.A[e.A.length - 1]; s += 26 + rnd() * 8) {
      let i = 0
      while (i < e.A.length - 2 && e.A[i + 1] < s) i++
      const t = (s - e.A[i]) / Math.max(1e-6, e.A[i + 1] - e.A[i])
      const x = e.X[i] + (e.X[i + 1] - e.X[i]) * t, z = e.Z[i] + (e.Z[i + 1] - e.Z[i]) * t
      let dx = e.X[i + 1] - e.X[i], dz = e.Z[i + 1] - e.Z[i]
      const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl
      add(x - dz * off, z + dx * off, 0, 0.9 + rnd() * 0.3)
      add(x + dz * off, z - dx * off, 0, 0.9 + rnd() * 0.3)
    }
  }
  // 3. yard trees beside homes
  for (let ci = 0; ci < chunks.length; ci++) {
    const c = chunks[ci], ox = (c.cx + 0.5) * chunkSize, oz = (c.cz + 0.5) * chunkSize
    for (const b of decoded[ci]) {
      if (b.skip || b.area < 60 || b.area > 700 || b.h > 14 || rnd() > 0.22) continue
      const r = b.rings[0], n = r.length / 2, i = Math.floor(rnd() * n), j = (i + 1) % n
      const mx = (r[i * 2] + r[j * 2]) / 2, mz = (r[i * 2 + 1] + r[j * 2 + 1]) / 2
      let dx = r[j * 2] - r[i * 2], dz = r[j * 2 + 1] - r[i * 2 + 1]
      const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl
      // outer rings are stored as-is (either winding) — try both sides, keep the free one
      for (const sgn of [1, -1]) {
        const x = mx + ox - dz * 4.5 * sgn, z = mz + oz + dx * 4.5 * sgn
        if (!(occAt(x, z) & OCC_BUILDING)) { add(x, z, rnd() < 0.35 ? 0 : 1, 0.7 + rnd() * 0.5); break }
      }
    }
  }
  // pack + cap, shuffled so a prefix is a uniform subsample (used for far LOD)
  const out = new Map()
  for (const [k, arr] of perChunk) {
    const count = arr.length / 5
    const order = Array.from({ length: count }, (_, i) => i)
    for (let i = count - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
    const keep = Math.min(count, MAX_PER_CHUNK)
    const data = new Float32Array(keep * 5)
    for (let i = 0; i < keep; i++) for (let q = 0; q < 5; q++) data[i * 5 + q] = arr[order[i] * 5 + q]
    out.set(k, { data, count: keep })
  }
  return out
}

self.onmessage = (e) => {
  try {
    if (e.data.type === 'build') build(e.data)
  } catch (err) {
    self.postMessage({ type: 'error', message: err?.message || String(err), stack: err?.stack })
  }
}
