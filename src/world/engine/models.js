import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

/**
 * Stylised model kit. Every model is a single merged BufferGeometry with per-vertex colours
 * (one draw call, instanceable). Rounded parts keep smooth normals, hard parts are faceted,
 * and colours can be gradients — that is what gives the toy-like, hand-made look.
 */

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color(), _c2 = new THREE.Color()
const AXIS = { x: 0, y: 1, z: 2 }

/**
 * A coloured, transformed copy of `geo`.
 * color: hex, or [from, to] for a gradient along `axis` (in the part's own space, before transform).
 * flat: facet the normals (hard-surface look) instead of keeping the geometry's smooth ones.
 */
export function part(geo, color, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], flat = false, axis = 'y' } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone()
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
  if (flat || !g.attributes.normal) {
    if (g.attributes.normal) g.deleteAttribute('normal')
    g.computeVertexNormals() // non-indexed → one normal per face
  }
  const P = g.attributes.position.array, n = g.attributes.position.count, col = new Float32Array(n * 3)
  if (Array.isArray(color)) {
    const ai = AXIS[axis]
    let lo = Infinity, hi = -Infinity
    for (let i = 0; i < n; i++) { const v = P[i * 3 + ai]; if (v < lo) lo = v; if (v > hi) hi = v }
    _c.set(color[0]); _c2.set(color[1])
    for (let i = 0; i < n; i++) {
      const t = (P[i * 3 + ai] - lo) / (hi - lo || 1)
      col[i * 3] = _c.r + (_c2.r - _c.r) * t; col[i * 3 + 1] = _c.g + (_c2.g - _c.g) * t; col[i * 3 + 2] = _c.b + (_c2.b - _c.b) * t
    }
  } else {
    _c.set(color)
    for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  _m.compose(new THREE.Vector3(...pos), _q.setFromEuler(_e.set(...rot)), new THREE.Vector3(...scale))
  g.applyMatrix4(_m)
  return g
}

/** A transformed copy of an already-coloured model (keeps its own colours). */
export function place(geo, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const g = geo.clone()
  _m.compose(new THREE.Vector3(...pos), _q.setFromEuler(_e.set(...rot)), new THREE.Vector3(...scale))
  return g.applyMatrix4(_m)
}

export function merge(parts) {
  const list = parts.flat().filter(Boolean)
  const g = mergeGeometries(list, false)
  g.computeBoundingSphere()
  return g
}

export const modelMaterial = (opts = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.02, ...opts })

// ─── shape helpers ───────────────────────────────────────
const rbox = (w, h, d, r, color, opts, segs = 1) => part(new RoundedBoxGeometry(w, h, d, segs, Math.min(r, w / 2, h / 2, d / 2) * 0.999), color, opts)
const box = (w, h, d, color, pos, rot) => part(new THREE.BoxGeometry(w, h, d), color, { pos, rot })
const cyl = (rt, rb, h, seg, color, opts) => part(new THREE.CylinderGeometry(rt, rb, h, seg), color, opts)
const ball = (r, color, opts, detail = 1) => part(new THREE.IcosahedronGeometry(r, detail), color, opts)

/** 2D polygon with rounded corners (radius per corner or one for all). */
function roundedShape(pts, radius = 0.1) {
  const s = new THREE.Shape()
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n]
    const r = Array.isArray(radius) ? radius[i] : radius
    const da = Math.hypot(a[0] - p[0], a[1] - p[1]), db = Math.hypot(b[0] - p[0], b[1] - p[1])
    const k = Math.min(r, da / 2, db / 2)
    const p0 = [p[0] + (a[0] - p[0]) / da * k, p[1] + (a[1] - p[1]) / da * k]
    const p1 = [p[0] + (b[0] - p[0]) / db * k, p[1] + (b[1] - p[1]) / db * k]
    if (i === 0) s.moveTo(p0[0], p0[1]); else s.lineTo(p0[0], p0[1])
    s.quadraticCurveTo(p[0], p[1], p1[0], p1[1])
  }
  s.closePath()
  return s
}

/**
 * Vehicle body section: a side profile (points as [z, y], forward = +z) extruded across the
 * width with a soft bevel, centred on x = 0.
 */
function profile(pts, width, color, { radius = 0.12, bevel = 0.06, x = 0, flat = true } = {}) {
  const depth = Math.max(0.01, width - bevel * 2)
  const geo = new THREE.ExtrudeGeometry(roundedShape(pts, radius), { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 3 })
  // shape (sx, sy, ez) → world (-ez, sy, sx): rotate -90° about Y, then centre across the width
  return part(geo, color, { rot: [0, -Math.PI / 2, 0], pos: [x + depth / 2, 0, 0], flat })
}

const GLASS = [0x13202a, 0x3e5a6b]
const TYRE = 0x1b1c1e

function wheel(x, z, r = 0.34, w = 0.24, hub = 0xd5d5d0) {
  return [
    part(new THREE.CylinderGeometry(r, r, w, 10, 1), TYRE, { pos: [x, r, z], rot: [0, 0, Math.PI / 2] }),
    part(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 6, 1), hub, { pos: [x, r, z], rot: [0, 0, Math.PI / 2] }),
  ]
}

/** Seated driver silhouette (head + shoulders) — vehicles look empty without one. */
function driver(x, y, z, shirt = 0x2d6a8a) {
  return [
    rbox(0.42, 0.4, 0.26, 0.1, shirt, { pos: [x, y, z] }),
    ball(0.12, 0x5a3a22, { pos: [x, y + 0.34, z] }, 0),
  ]
}

const headlight = (x, y, z, r = 0.11, color = 0xfff6d8) => part(new THREE.CylinderGeometry(r, r, 0.06, 8), color, { pos: [x, y, z], rot: [Math.PI / 2, 0, 0] })

// ─── Vegetation ──────────────────────────────────────────
function frondGeometry(len = 4.6, width = 0.8, droop = 2.0, segs = 4) {
  const pos = []
  const edge = (t, side) => {
    const w = Math.sin(Math.PI * Math.min(1, t * 1.1)) * width * (1 - t * 0.3)
    return [t * len, -t * t * droop + t * 0.7, side * w]
  }
  const mid = (t) => [t * len, -t * t * droop + t * 0.7 + 0.16, 0]
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs
    const a = edge(t0, -1), b = edge(t0, 1), c = edge(t1, -1), d = edge(t1, 1), m0 = mid(t0), m1 = mid(t1)
    pos.push(...a, ...m0, ...c, ...c, ...m0, ...m1, ...m0, ...b, ...m1, ...m1, ...b, ...d)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  return g
}

export function palmGeometry() {
  const parts = []
  const H = 9.5, segs = 6
  let x = 0, y = 0
  for (let i = 0; i < segs; i++) {
    const h = H / segs, lean = 0.1 * (i + 1)
    parts.push(cyl(0.19 - i * 0.012, 0.25 - i * 0.012, h * 1.02, 7, [0x6e5238, 0x9c7c58], { pos: [x + lean * 0.5, y + h / 2, 0], rot: [0, 0, -0.05 * (i + 1)] }))
    parts.push(cyl(0.27 - i * 0.012, 0.27 - i * 0.012, 0.08, 7, 0x5c442e, { pos: [x + lean, y + h, 0] })) // trunk rings
    x += lean; y += h
  }
  const frond = frondGeometry()
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + (i % 2) * 0.2
    parts.push(part(frond, i % 3 ? [0x3f7a2c, 0x8cc04e] : [0x356b26, 0x7ab447], { pos: [x, y, 0], rot: [0, a, i % 2 ? 0.3 : -0.02], axis: 'x' }))
  }
  for (let i = 0; i < 4; i++) parts.push(ball(0.2, 0x6b4a22, { pos: [x + Math.cos(i * 1.6) * 0.3, y - 0.35, Math.sin(i * 1.6) * 0.3] }, 0))
  return merge(parts)
}

export function broadleafGeometry() {
  const parts = [cyl(0.2, 0.34, 3.4, 7, [0x5a4030, 0x7a5a40], { pos: [0, 1.7, 0] })]
  parts.push(cyl(0.1, 0.16, 1.6, 5, 0x6a4c36, { pos: [0.55, 3.4, 0.2], rot: [0.2, 0, -0.6] }))
  const blobs = [[0, 4.8, 0, 2.6], [1.5, 4.2, 0.5, 1.8], [-1.3, 4.3, -0.6, 1.9], [0.2, 5.8, -0.2, 1.7]]
  blobs.forEach(([x, y, z, r], i) => parts.push(ball(r, i % 2 ? [0x2f6a28, 0x7bb64a] : [0x3a7530, 0x8cc455], { pos: [x, y, z], scale: [1, 0.82, 1] }, i ? 0 : 1)))
  return merge(parts)
}

export function bushGeometry() {
  return merge([
    ball(1.15, [0x2f6a28, 0x76b048], { pos: [0, 0.8, 0], scale: [1.2, 0.8, 1] }),
    ball(0.85, [0x3a7530, 0x88c052], { pos: [0.85, 0.6, 0.3] }, 0),
    ball(0.7, [0x3a7530, 0x88c052], { pos: [-0.7, 0.55, -0.35] }, 0),
  ])
}

/** Distant LOD: one soft blob on a stick. */
export function farTreeGeometry() {
  return merge([
    cyl(0.25, 0.3, 4, 4, 0x6b5038, { pos: [0, 2, 0] }),
    ball(2.6, [0x3a7530, 0x7bb64a], { pos: [0, 5.5, 0], scale: [1, 0.75, 1] }, 0),
  ])
}

// ─── Vehicles (forward = +Z, origin at ground centre) ────

/** The iconic yellow Lagos danfo (VW T3 bus): black stripes, roof rack, open sliding door. */
export function danfoGeometry() {
  const W = 1.86, Y = 0xf5c518
  return merge([
    profile([[-2.3, 0.34], [2.3, 0.34], [2.33, 1.18], [-2.3, 1.18]], W, Y, { radius: 0.16 }),
    profile([[-2.2, 1.16], [2.24, 1.16], [2.12, 1.74], [-2.2, 1.74]], W - 0.08, GLASS, { radius: 0.05, bevel: 0.03 }),
    profile([[-2.28, 1.72], [2.14, 1.72], [2.06, 1.95], [-2.24, 1.95]], W, Y, { radius: 0.1 }),
    // window pillars
    ...[2.1, 0.95, -0.35, -2.15].map((z) => box(W - 0.02, 0.58, 0.12, Y, [0, 1.45, z])),
    // the two black stripes
    box(W + 0.02, 0.08, 4.3, 0x141414, [0, 0.98, 0]),
    box(W + 0.02, 0.08, 4.3, 0x141414, [0, 0.82, 0]),
    // open sliding door on the kerb (right) side
    box(0.04, 1.05, 1.0, 0x1a1d20, [-(W / 2 + 0.01), 1.05, 0.45]),
    // bumpers, grille, lights
    rbox(W + 0.06, 0.16, 0.2, 0.06, 0x202020, { pos: [0, 0.44, 2.33] }),
    rbox(W + 0.06, 0.16, 0.2, 0.06, 0x202020, { pos: [0, 0.44, -2.33] }),
    box(1.0, 0.1, 0.03, 0x202020, [0, 0.95, 2.34]),
    headlight(0.62, 0.72, 2.35), headlight(-0.62, 0.72, 2.35),
    box(0.16, 0.24, 0.04, 0xc0302a, [0.75, 0.8, -2.34]), box(0.16, 0.24, 0.04, 0xc0302a, [-0.75, 0.8, -2.34]),
    box(0.06, 0.14, 0.2, 0x202020, [W / 2 + 0.08, 1.3, 2.0]), box(0.06, 0.14, 0.2, 0x202020, [-W / 2 - 0.08, 1.3, 2.0]),
    // roof rack with luggage
    box(0.05, 0.06, 2.8, 0x2e2e2e, [0.75, 2.02, -0.3]), box(0.05, 0.06, 2.8, 0x2e2e2e, [-0.75, 2.02, -0.3]),
    ...[-1.5, -0.3, 0.9].map((z) => box(1.55, 0.05, 0.05, 0x2e2e2e, [0, 2.02, z])),
    rbox(0.8, 0.35, 0.6, 0.12, 0x2d5fa8, { pos: [0.3, 2.2, -1.0] }),
    rbox(0.55, 0.3, 0.5, 0.1, 0xa8402d, { pos: [-0.4, 2.18, -0.2] }),
    rbox(0.6, 0.25, 0.45, 0.1, 0x7a5a2e, { pos: [0.25, 2.16, 0.6] }),
    driver(0.45, 1.1, 1.6, 0x3a6a3a),
    ...wheel(0.82, 1.45), ...wheel(-0.82, 1.45), ...wheel(0.82, -1.45), ...wheel(-0.82, -1.45),
  ])
}

/** Korope (Toyota Hiace minibus): sloped nose, long glasshouse. Body is white so instanceColor tints it. */
export function koropeGeometry() {
  const W = 1.9, B = 0xffffff
  return merge([
    profile([[-2.5, 0.36], [2.45, 0.36], [2.52, 0.95], [2.0, 1.24], [-2.5, 1.24]], W, B, { radius: [0.15, 0.2, 0.25, 0.2, 0.15] }),
    profile([[-2.42, 1.2], [1.98, 1.2], [1.55, 1.86], [-2.42, 1.86]], W - 0.08, GLASS, { radius: 0.05, bevel: 0.03 }),
    profile([[-2.48, 1.83], [1.58, 1.83], [1.48, 2.06], [-2.45, 2.06]], W, B, { radius: 0.1 }),
    ...[1.75, 0.6, -0.6, -1.7, -2.38].map((z) => box(W - 0.02, 0.62, 0.11, B, [0, 1.53, z])),
    box(W + 0.02, 0.07, 4.6, 0x2a2f36, [0, 0.62, -0.1]),
    rbox(W + 0.04, 0.16, 0.2, 0.06, 0x2a2a2a, { pos: [0, 0.45, 2.5] }),
    rbox(W + 0.04, 0.16, 0.2, 0.06, 0x2a2a2a, { pos: [0, 0.45, -2.5] }),
    box(0.9, 0.12, 0.03, 0x2a2a2a, [0, 0.82, 2.53]),
    headlight(0.66, 0.8, 2.5, 0.1), headlight(-0.66, 0.8, 2.5, 0.1),
    box(0.14, 0.3, 0.04, 0xc0302a, [0.8, 0.85, -2.52]), box(0.14, 0.3, 0.04, 0xc0302a, [-0.8, 0.85, -2.52]),
    driver(0.45, 1.15, 1.3, 0x7a3a3a),
    ...wheel(0.84, 1.65, 0.33), ...wheel(-0.84, 1.65, 0.33), ...wheel(0.84, -1.6, 0.33), ...wheel(-0.84, -1.6, 0.33),
  ])
}

/** Distant traffic LOD: a coloured block with a dark glasshouse (~40 triangles). */
export function vehicleLodGeometry(length, width, height, color = 0xffffff) {
  return merge([
    box(width, height * 0.55, length, color, [0, height * 0.42, 0]),
    box(width * 0.94, height * 0.4, length * 0.72, 0x22303a, [0, height * 0.82, -length * 0.06]),
  ])
}

/** Saloon car; body is white so instanceColor tints it, glass and tyres stay dark. */
export function carGeometry() {
  const W = 1.76, B = 0xffffff
  return merge([
    profile([[-2.15, 0.32], [2.12, 0.32], [2.18, 0.7], [1.15, 0.84], [-1.6, 0.86], [-2.15, 0.8]], W, B, { radius: [0.15, 0.15, 0.2, 0.15, 0.15, 0.15] }),
    profile([[-1.55, 0.82], [1.12, 0.82], [0.5, 1.33], [-1.08, 1.34]], W - 0.14, GLASS, { radius: 0.08, bevel: 0.03 }),
    profile([[-1.1, 1.3], [0.52, 1.3], [0.46, 1.4], [-1.02, 1.42]], W - 0.1, B, { radius: 0.05, bevel: 0.04 }),
    box(W - 0.12, 0.5, 0.1, B, [0, 1.07, -0.25]),
    headlight(0.6, 0.66, 2.15, 0.09), headlight(-0.6, 0.66, 2.15, 0.09),
    box(0.36, 0.12, 0.05, 0xc0302a, [0.6, 0.74, -2.15]), box(0.36, 0.12, 0.05, 0xc0302a, [-0.6, 0.74, -2.15]),
    rbox(W + 0.02, 0.14, 0.14, 0.05, 0x2a2a2a, { pos: [0, 0.42, 2.12] }),
    rbox(W + 0.02, 0.14, 0.14, 0.05, 0x2a2a2a, { pos: [0, 0.42, -2.12] }),
    driver(0.4, 0.82, 0.1, 0x2d4a6a),
    ...wheel(0.8, 1.32, 0.32, 0.22), ...wheel(-0.8, 1.32, 0.32, 0.22), ...wheel(0.8, -1.32, 0.32, 0.22), ...wheel(-0.8, -1.32, 0.32, 0.22),
  ])
}

/** Keke NAPEP tricycle: rounded nose cowl, canvas roof on four poles. Body tinted by instanceColor. */
export function kekeGeometry() {
  const B = 0xffffff
  return merge([
    rbox(1.2, 0.5, 1.7, 0.16, B, { pos: [0, 0.62, -0.3] }),
    profile([[0.5, 0.36], [1.32, 0.36], [1.28, 0.95], [0.72, 1.5], [0.5, 1.5]], 0.95, B, { radius: [0.05, 0.2, 0.25, 0.1, 0.05] }),
    box(0.9, 0.5, 0.04, GLASS[0], [0, 1.6, 0.68], [-0.25, 0, 0]),
    rbox(1.32, 0.08, 2.05, 0.04, 0x163a26, { pos: [0, 1.85, -0.2] }),
    ...[[0.6, 0.6], [-0.6, 0.6], [0.6, -1.15], [-0.6, -1.15]].map(([x, z]) => cyl(0.03, 0.03, 1.2, 5, 0x1d1d1d, { pos: [x, 1.25, z] })),
    rbox(1.22, 0.95, 0.08, 0.04, B, { pos: [0, 1.32, -1.2] }),
    box(0.8, 0.35, 0.03, GLASS[0], [0, 1.45, -1.25]),
    rbox(1.05, 0.25, 0.55, 0.08, 0x2a2622, { pos: [0, 0.98, -0.75] }),
    headlight(0, 1.05, 1.32, 0.09),
    driver(0, 1.0, 0.35, 0x6a5a2a),
    ...wheel(0, 1.05, 0.27, 0.16), ...wheel(0.6, -0.85, 0.27, 0.16), ...wheel(-0.6, -0.85, 0.27, 0.16),
  ])
}

/** Lagos BRT bus: blue body, red band, white roof, LED destination board. */
export function brtGeometry() {
  const W = 2.55
  return merge([
    profile([[-6, 0.42], [5.98, 0.42], [6.05, 1.3], [-6, 1.3]], W, 0x1d5aa8, { radius: 0.25 }),
    profile([[-5.95, 1.28], [5.98, 1.28], [6.02, 2.62], [-5.95, 2.62]], W - 0.06, GLASS, { radius: 0.08, bevel: 0.04 }),
    profile([[-6, 2.58], [6.0, 2.58], [5.85, 3.1], [-5.98, 3.1]], W, 0xf2f2f2, { radius: 0.22 }),
    ...[4.4, 2.6, 0.8, -1.0, -2.8, -4.6].map((z) => box(W - 0.02, 1.3, 0.14, 0x1d5aa8, [0, 1.95, z])),
    box(W + 0.02, 0.2, 11.9, 0xc8312b, [0, 1.2, 0]),
    box(1.6, 0.26, 0.05, 0xff9a1a, [0, 2.84, 6.0]),
    box(0.04, 2.0, 1.2, 0x15202a, [-(W / 2 + 0.01), 1.45, 3.6]), box(0.04, 2.0, 1.2, 0x15202a, [-(W / 2 + 0.01), 1.45, -1.2]),
    headlight(0.9, 0.75, 6.04, 0.13), headlight(-0.9, 0.75, 6.04, 0.13),
    box(0.25, 0.4, 0.05, 0xc0302a, [1.0, 0.9, -6.02]), box(0.25, 0.4, 0.05, 0xc0302a, [-1.0, 0.9, -6.02]),
    driver(0.7, 1.35, 5.1, 0x1d3a6a),
    ...wheel(1.12, 3.9, 0.5, 0.32), ...wheel(-1.12, 3.9, 0.5, 0.32), ...wheel(1.12, -3.7, 0.5, 0.32), ...wheel(-1.12, -3.7, 0.5, 0.32),
  ])
}

/** Airliner in a green-and-white livery (no brand). Forward = +Z. ~36 m long. */
export function planeGeometry() {
  const pts = []
  // fuselage radius along its length (y here becomes z after rotation)
  const prof = [[0, -18], [0.9, -17.6], [1.5, -16], [1.9, -12], [2.0, -6], [2.0, 10], [1.85, 14], [1.3, 16.6], [0.5, 17.8], [0, 18]]
  for (const [r, y] of prof) pts.push(new THREE.Vector2(r, y))
  const body = part(new THREE.LatheGeometry(pts, 20), [0xe6ecf0, 0xffffff], { rot: [Math.PI / 2, 0, 0], axis: 'z' })
  // planforms in (span, chord); chord +y = forward. Extruded thin, then laid flat (y → z).
  const slab = (pts2, depth, side = 1) => {
    const shape = new THREE.Shape(pts2.map(([x, y]) => new THREE.Vector2(x * side, y)))
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  }
  const WING = [[0, 3], [16, -4], [16, -6.5], [0, -4]], TAIL = [[0, 0], [6, -3], [6, -4.6], [0, -3.4]]
  // fin: shape x → up, shape y → forward, extrusion → across
  const finGeo = slab([[0, 0], [6.5, -3.6], [6.5, -5.6], [0, -6.2]], 0.35)
  finGeo.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)))
  const parts = [
    body,
    part(slab(WING, 0.45), 0xdfe5ea, { rot: [Math.PI / 2, 0, 0], pos: [1.2, -0.5, 0], flat: true }),
    part(slab(WING, 0.45, -1), 0xdfe5ea, { rot: [Math.PI / 2, 0, 0], pos: [-1.2, -0.5, 0], flat: true }),
    part(slab(TAIL, 0.3), 0xdfe5ea, { rot: [Math.PI / 2, 0, 0], pos: [0.8, 0.9, -13], flat: true }),
    part(slab(TAIL, 0.3, -1), 0xdfe5ea, { rot: [Math.PI / 2, 0, 0], pos: [-0.8, 0.9, -13], flat: true }),
    part(finGeo, [0x0a8a4a, 0x16b060], { pos: [-0.17, 1.5, -11.2], flat: true }),
    box(0.06, 0.32, 24, 0x2a3a48, [2.0, 0.6, 1.5]), box(0.06, 0.32, 24, 0x2a3a48, [-2.0, 0.6, 1.5]),
    box(4.05, 0.35, 28, 0x0a8a4a, [0, -0.2, 0]),
    part(new THREE.CylinderGeometry(0.95, 0.85, 3.6, 14), [0xc9d1d8, 0xffffff], { pos: [5.6, -1.6, 1.5], rot: [Math.PI / 2, 0, 0] }),
    part(new THREE.CylinderGeometry(0.95, 0.85, 3.6, 14), [0xc9d1d8, 0xffffff], { pos: [-5.6, -1.6, 1.5], rot: [Math.PI / 2, 0, 0] }),
    part(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 14), 0x1b1c1e, { pos: [5.6, -1.6, 3.32], rot: [Math.PI / 2, 0, 0] }),
    part(new THREE.CylinderGeometry(0.7, 0.7, 0.1, 14), 0x1b1c1e, { pos: [-5.6, -1.6, 3.32], rot: [Math.PI / 2, 0, 0] }),
    box(1.5, 0.6, 0.2, GLASS[0], [0, 0.7, 16.5], [-0.5, 0, 0]),
  ]
  return merge(parts)
}

/** Quadcopter. Returns { body, rotor, rotors: [[x, y, z]] } — rotors spin separately. */
export function droneGeometry() {
  const arms = [[1, 1], [-1, 1], [1, -1], [-1, -1]]
  const body = merge([
    rbox(0.62, 0.2, 0.8, 0.09, [0xe8ecef, 0xffffff], { pos: [0, 0.1, 0] }),
    rbox(0.38, 0.1, 0.5, 0.05, 0x1f2a33, { pos: [0, 0.23, -0.05] }),
    ...arms.map(([sx, sz]) => box(0.07, 0.05, 0.75, 0x2a2f36, [sx * 0.32, 0.1, sz * 0.32], [0, Math.atan2(sx, sz), 0])),
    ...arms.map(([sx, sz]) => cyl(0.07, 0.08, 0.14, 10, 0x2a2f36, { pos: [sx * 0.58, 0.14, sz * 0.58] })),
    ...arms.map(([sx, sz]) => cyl(0.025, 0.025, 0.24, 5, 0x9a9fa5, { pos: [sx * 0.58, -0.05, sz * 0.58] })),
    ball(0.09, 0x111111, { pos: [0, -0.04, 0.36] }),
    ball(0.035, 0x18e04a, { pos: [0.29, 0.1, 0.4] }, 0), ball(0.035, 0xe0181a, { pos: [-0.29, 0.1, 0.4] }, 0),
  ])
  const rotor = merge([
    box(0.62, 0.012, 0.07, 0x111418, [0, 0, 0]),
    box(0.07, 0.012, 0.62, 0x111418, [0, 0, 0]),
  ])
  return { body, rotor, rotors: arms.map(([sx, sz]) => [sx * 0.58, 0.22, sz * 0.58]) }
}

/**
 * Flying car: a rounded two-seater body with four ducted fans on outriggers.
 * Returns { body, fan, fans: [[x, y, z]] } — fans spin separately. Forward = +Z.
 */
export function flyingCarGeometry() {
  const W = 1.9, Y = 0xf5c518
  const ducts = [[1.75, 1.6], [-1.75, 1.6], [1.75, -1.6], [-1.75, -1.6]]
  const body = merge([
    profile([[-2.1, 0.45], [2.0, 0.45], [2.3, 0.85], [1.4, 1.15], [-1.9, 1.2], [-2.2, 0.95]], W, [0x0f1419, 0x26313b], { radius: [0.25, 0.3, 0.35, 0.2, 0.2, 0.2] }),
    profile([[-1.5, 1.12], [1.35, 1.12], [0.55, 1.75], [-1.05, 1.78]], W - 0.3, GLASS, { radius: 0.18, bevel: 0.05 }),
    box(W + 0.04, 0.12, 4.0, Y, [0, 0.82, 0]),
    ...ducts.map(([x, z]) => box(Math.abs(x) - 0.5, 0.14, 0.3, 0x2a2f36, [Math.sign(x) * (Math.abs(x) / 2 + 0.2), 0.95, z])),
    ...ducts.map(([x, z]) => part(new THREE.TorusGeometry(0.62, 0.11, 6, 18), Y, { pos: [x, 1.0, z], rot: [Math.PI / 2, 0, 0] })),
    ...ducts.map(([x, z]) => cyl(0.1, 0.12, 0.3, 8, 0x2a2f36, { pos: [x, 0.95, z] })),
    ...[[0.7, 1.2], [-0.7, 1.2], [0.7, -1.2], [-0.7, -1.2]].map(([x, z]) => cyl(0.05, 0.05, 0.45, 5, 0x2a2f36, { pos: [x, 0.22, z] })), // landing struts
    box(0.5, 0.06, 2.8, 0x2a2f36, [0.75, 0.02, 0]), box(0.5, 0.06, 2.8, 0x2a2f36, [-0.75, 0.02, 0]),
    headlight(0.6, 0.75, 2.28, 0.1), headlight(-0.6, 0.75, 2.28, 0.1),
    ball(0.06, 0x18e04a, { pos: [W / 2 + 0.05, 0.9, -1.9] }, 0), ball(0.06, 0xe0181a, { pos: [-W / 2 - 0.05, 0.9, -1.9] }, 0),
    driver(0.38, 1.0, 0.1, 0x0e8c6c),
  ])
  const fan = merge([
    box(1.1, 0.03, 0.12, 0x111418, [0, 0, 0]),
    box(0.12, 0.03, 1.1, 0x111418, [0, 0, 0]),
  ])
  return { body, fan, fans: ducts.map(([x, z]) => [x, 1.02, z]) }
}

/** Telecom mast: a tapering lattice tower (unit height, scaled per instance) with dishes. */
export function mastGeometry() {
  const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]]
  const parts = legs.map(([sx, sz]) => part(new THREE.CylinderGeometry(0.06, 0.1, 1, 4), 0xb8bec6, { pos: [sx * 0.7, 0.5, sz * 0.7], rot: [sz * 0.04, 0, -sx * 0.04] }))
  for (let i = 1; i < 10; i++) {
    const y = i / 10, w = 1.5 - y * 0.8
    parts.push(box(w, 0.012, 0.04, i % 2 ? 0xc8312b : 0xf2f2f2, [0, y, 0.7 - y * 0.4]), box(0.04, 0.012, w, i % 2 ? 0xc8312b : 0xf2f2f2, [0.7 - y * 0.4, y, 0]))
  }
  parts.push(box(0.35, 0.03, 0.35, 0xdddddd, [0, 0.97, 0]))
  return merge(parts)
}

/** A bird: two flapping-ready wings as one tiny mesh. */
export function birdGeometry() {
  return merge([
    ball(0.12, 0x2a2f36, { pos: [0, 0, 0], scale: [1, 0.8, 1.6] }, 0),
    box(0.9, 0.02, 0.22, 0x3a3f46, [0.45, 0.05, 0], [0, 0, 0.3]),
    box(0.9, 0.02, 0.22, 0x3a3f46, [-0.45, 0.05, 0], [0, 0, -0.3]),
  ])
}

/** Lagos water-bus ferry (white hull, blue band, open cabin). Forward = +Z. */
export function ferryGeometry() {
  return merge([
    profile([[-6, 0], [4.6, 0], [6.4, 1.2], [6.6, 1.5], [-6, 1.5]], 3.2, [0xf4f6f8, 0xffffff], { radius: [0.3, 0.6, 0.3, 0.1, 0.2] }),
    box(3.24, 0.35, 11.5, 0x1f63b4, [0, 0.9, 0]),
    rbox(2.8, 1.5, 8.2, 0.25, 0xf4f4f0, { pos: [0, 2.2, -0.8] }),
    box(2.84, 0.7, 7.6, GLASS[0], [0, 2.4, -0.8]),
    rbox(3.0, 0.16, 8.8, 0.08, 0x1f63b4, { pos: [0, 3.02, -0.8] }),
    box(0.9, 0.6, 0.1, 0xff7a1a, [0, 1.8, -6.02]),
  ])
}

/** Long wooden canoe with an outboard and a canopy, as seen at Makoko and on the lagoon. */
export function canoeGeometry() {
  return merge([
    profile([[-4.2, 0.1], [3.6, 0.1], [4.4, 0.75], [-4.4, 0.75]], 1.25, [0x4a2e1c, 0x7a5236], { radius: [0.3, 0.4, 0.1, 0.1] }),
    box(1.1, 0.06, 7.6, 0x2a1a10, [0, 0.66, 0]),
    rbox(1.2, 0.06, 2.6, 0.03, 0x2d6fb0, { pos: [0, 1.65, -0.6] }),
    ...[[0.5, 0.6], [-0.5, 0.6], [0.5, -1.8], [-0.5, -1.8]].map(([x, z]) => cyl(0.03, 0.03, 1.0, 4, 0x3a2a1a, { pos: [x, 1.15, z] })),
    rbox(0.35, 0.6, 0.4, 0.06, 0x1a1a1a, { pos: [0, 0.8, -4.3] }),
    driver(0, 0.8, -3.4, 0xb04a2a),
  ])
}

// ─── Street furniture & rooftops ─────────────────────────
/** Street-lamp pole with a curved arm reaching along +Z. The glowing head is separate. */
export function lampPoleGeometry() {
  return merge([
    cyl(0.1, 0.16, 8, 8, [0x5a6068, 0x8a9098], { pos: [0, 4, 0] }),
    cyl(0.22, 0.26, 0.6, 8, 0x4a5058, { pos: [0, 0.3, 0] }),
    cyl(0.06, 0.06, 1.0, 6, 0x6a7078, { pos: [0, 8.2, 0.35], rot: [0.9, 0, 0] }),
    cyl(0.06, 0.06, 1.0, 6, 0x6a7078, { pos: [0, 8.45, 1.2], rot: [Math.PI / 2 + 0.15, 0, 0] }),
  ])
}
export function lampHeadGeometry() {
  return merge([box(0.34, 0.14, 0.7, 0xffffff, [0, 8.36, 1.85])])
}

/** Unipole billboard (Lagos style). The printed face is a separate plane; face points +Z. */
export function billboardGeometry() {
  return merge([
    cyl(0.32, 0.42, 9.6, 12, [0x5a6068, 0x8a9098], { pos: [0, 4.8, 0] }),
    cyl(0.7, 0.8, 0.5, 12, 0x6a6a64, { pos: [0, 0.25, 0] }),
    box(10.6, 5.6, 0.35, 0x2b3036, [0, 12.2, -0.1]),
    box(10.8, 0.12, 1.2, 0x3a4048, [0, 9.35, 0.4]),
    ...[-3, 0, 3].map((x) => box(0.08, 0.5, 0.08, 0x3a4048, [x, 9.6, 0.95])),
    ...[-4, 0, 4].map((x) => box(0.12, 0.35, 0.5, 0x2b3036, [x, 15.1, 0.3])),
  ])
}

/**
 * Roadside mechanic workshop: open shed with a rusty zinc roof, a car up on blocks, a tyre stack
 * and an oil drum. The painted sign is a separate plane (faces +Z, centre at y = 4.3).
 */
export function workshopGeometry() {
  const posts = [[-4, -3], [4, -3], [-4, 3], [4, 3]].map(([x, z]) => cyl(0.1, 0.12, 3.6, 6, 0x5a4a3a, { pos: [x, 1.8, z] }))
  const tyres = [0, 1, 2, 3].map((i) => part(new THREE.TorusGeometry(0.32, 0.13, 6, 12), 0x1b1c1e, { pos: [5.2, 0.15 + i * 0.27, 1.6], rot: [Math.PI / 2, 0, 0] }))
  return merge([
    box(9, 0.12, 7, 0x6b6a66, [0, 0.06, 0]),                                // oil-stained slab
    ...posts,
    box(9.4, 0.12, 7.6, [0x8a5a44, 0xa8724f], [0, 3.75, 0], [0.12, 0, 0]),  // rusty zinc roof, sloped
    box(9, 1.6, 0.12, 0xc9b49a, [0, 0.8, -3.4]),                           // low back wall
    box(5.2, 1.0, 0.25, 0x0f1419, [0, 4.3, 3.2]),                          // sign board frame
    ...tyres,
    cyl(0.32, 0.32, 0.9, 10, 0x1d5aa8, { pos: [-4.6, 0.45, 2.2] }),          // oil drum
    box(1.6, 0.8, 0.6, 0x3a3d42, [-3, 0.4, -2.6]),                         // tool bench
    ...[[-0.9, 1.1], [0.9, 1.1], [-0.9, -1.1], [0.9, -1.1]].map(([x, z]) => box(0.35, 0.4, 0.35, 0x8a8f96, [x, 0.2, z])), // blocks
    place(carGeometry(), { pos: [0, 0.35, 0], rot: [0, 0.3, 0] }),
  ])
}

/** Car showroom: a glass box with a forecourt; two cars on display. Sign plane faces +Z at y = 6.2. */
export function showroomGeometry() {
  return merge([
    box(18, 0.2, 14, 0x9c9a96, [0, 0.1, 0]),
    box(16, 5, 10, [0x2f4a5c, 0x6f9fb8], [0, 2.6, -1.5]),
    box(16.4, 0.5, 10.4, 0xf2f2f2, [0, 5.3, -1.5]),
    box(6, 1.3, 0.3, 0x0f1419, [0, 6.2, 3.6]),
    place(carGeometry(), { pos: [-3.5, 0.2, 5], rot: [0, 0.6, 0] }),
    place(koropeGeometry(), { pos: [3.5, 0.2, 4.6], rot: [0, -0.6, 0] }),
    ...[-7, -3.5, 0, 3.5, 7].map((x) => cyl(0.05, 0.05, 6, 4, 0xdddddd, { pos: [x, 3, 6.6] })),
  ])
}

/** Rooftop clutter. type 0 polytank on a stand, 1 AC / generator, 2 satellite dish, 3 solar panel. */
export function roofPropGeometries() {
  const tank = merge([
    cyl(0.72, 0.72, 1.45, 10, [0x3a3d42, 0x55595f], { pos: [0, 2.0, 0] }),
    cyl(0.3, 0.3, 0.14, 10, 0x2a2c30, { pos: [0, 2.78, 0] }),
    box(1.7, 0.08, 1.7, 0x8a8f96, [0, 1.25, 0]),
    ...[[0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]].map(([x, z]) => box(0.07, 1.25, 0.07, 0x8a8f96, [x, 0.62, z])),
  ])
  const ac = merge([
    rbox(1.0, 0.75, 0.7, 0.08, [0xd8d6cf, 0xf0eee8], { pos: [0, 0.38, 0] }),
    cyl(0.26, 0.26, 0.04, 14, 0x3a3d42, { pos: [0, 0.4, 0.36], rot: [Math.PI / 2, 0, 0] }),
  ])
  const dish = merge([
    cyl(0.04, 0.04, 0.9, 5, 0x9a9a9a, { pos: [0, 0.45, 0] }),
    part(new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, 0.9), 0xf0f0f0, { pos: [0, 1.15, 0], rot: [-1.0, 0, 0] }),
  ])
  const solar = merge([
    box(1.7, 0.06, 1.0, 0x1a2c4e, [0, 0.75, 0], [0.45, 0, 0]),
    box(0.06, 0.7, 0.06, 0x8a8f96, [0.7, 0.35, -0.2]), box(0.06, 0.7, 0.06, 0x8a8f96, [-0.7, 0.35, -0.2]),
  ])
  return [tank, ac, dish, solar]
}

// ─── Misc props ──────────────────────────────────────────
export function coinGeometry() {
  return merge([
    part(new THREE.CylinderGeometry(0.7, 0.7, 0.14, 20), [0xe0a823, 0xffd65a], { rot: [Math.PI / 2, 0, 0] }),
    part(new THREE.TorusGeometry(0.62, 0.06, 6, 20), 0xfff1b0, {}),
    box(0.12, 0.62, 0.18, 0xfff1b0, [-0.17, 0, 0]),
    box(0.12, 0.62, 0.18, 0xfff1b0, [0.17, 0, 0]),
    box(0.1, 0.7, 0.18, 0xfff1b0, [0, 0, 0], [0, 0, 0.55]),
    box(0.62, 0.07, 0.18, 0xfff1b0, [0, 0.07, 0]),
    box(0.62, 0.07, 0.18, 0xfff1b0, [0, -0.09, 0]),
  ])
}

/** Bridge column (unit height; scaled per instance) — the hammerhead cap is separate. */
export function pillarGeometry() {
  return merge([cyl(0.9, 1.05, 1, 12, [0x9a958c, 0xc4bfb5], { pos: [0, 0.5, 0] })])
}
export function pillarCapGeometry() {
  return merge([rbox(1, 1, 1, 0.12, [0xa8a39a, 0xc9c4ba], {})])
}

// ─── Characters ──────────────────────────────────────────
/** Small tileable ankara-style print, painted once on a canvas. */
let _ankara = null
export function ankaraTexture() {
  if (_ankara) return _ankara
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64)
  g.fillStyle = '#f2b630'
  for (const [x, y] of [[16, 16], [48, 48], [48, 16], [16, 48]]) { g.beginPath(); g.arc(x, y, 11, 0, Math.PI * 2); g.fill() }
  g.fillStyle = '#1d5aa8'
  for (const [x, y] of [[16, 16], [48, 48], [48, 16], [16, 48]]) { g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill() }
  g.fillStyle = '#c8312b'
  for (const [x, y] of [[32, 0], [0, 32], [32, 32], [32, 64], [64, 32]]) { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.fill() }
  _ankara = new THREE.CanvasTexture(c)
  _ankara.wrapS = _ankara.wrapT = THREE.RepeatWrapping
  _ankara.colorSpace = THREE.SRGBColorSpace
  return _ankara
}

/**
 * Player avatar with two-bone limbs so knees and elbows bend.
 * Returns { group, body, limbs: { thighL, shinL, thighR, shinR, armL, foreL, armR, foreR, head } }.
 */
export function createAvatar({ shirt = 0x0e8c6c, trousers = 0x2a3248, skin = 0x7a4a2c, cap = 0xc8312b } = {}) {
  const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra })
  const shirtMat = std(shirt, { map: ankaraTexture() })
  shirtMat.map.repeat.set(2, 2)
  const skinMat = std(skin, { roughness: 0.6 }), pantsMat = std(trousers), shoeMat = std(0x1b1b1b), capMat = std(cap), eyeMat = std(0x111111, { roughness: 0.3 })
  const mesh = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scale)
    m.castShadow = true
    return m
  }
  const group = new THREE.Group()
  const body = new THREE.Group() // bobs and leans as a unit
  group.add(body)
  // torso: soft tapered capsule in an ankara top
  body.add(mesh(new THREE.CapsuleGeometry(0.2, 0.36, 6, 14), shirtMat, [0, 1.3, 0], [0, 0, 0], [1.25, 1, 0.78]))
  body.add(mesh(new THREE.CapsuleGeometry(0.19, 0.1, 4, 12), pantsMat, [0, 0.98, 0], [0, 0, 0], [1.2, 1, 0.8]))
  body.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.12, 10), skinMat, [0, 1.62, 0]))
  const head = new THREE.Group()
  head.position.set(0, 1.8, 0)
  head.add(mesh(new THREE.SphereGeometry(0.17, 18, 14), skinMat, [0, 0, 0], [0, 0, 0], [1, 1.08, 1]))
  head.add(mesh(new THREE.SphereGeometry(0.026, 8, 6), eyeMat, [0.06, 0.03, 0.15]))
  head.add(mesh(new THREE.SphereGeometry(0.026, 8, 6), eyeMat, [-0.06, 0.03, 0.15]))
  head.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), skinMat, [0, -0.02, 0.17]))
  // fila (Yoruba cap), worn tilted
  head.add(mesh(new THREE.CylinderGeometry(0.15, 0.175, 0.16, 16), capMat, [0.02, 0.15, -0.01], [0.05, 0, -0.22]))
  head.add(mesh(new THREE.SphereGeometry(0.15, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), capMat, [0.04, 0.22, -0.01], [0.05, 0, -0.22], [1, 0.5, 1]))
  body.add(head)
  const limb = (x, y, upperLen, lowerLen, upperR, lowerR, upperMat, lowerMat, end) => {
    const upper = new THREE.Group()
    upper.position.set(x, y, 0)
    upper.add(mesh(new THREE.CapsuleGeometry(upperR, upperLen - upperR * 2, 4, 10), upperMat, [0, -upperLen / 2, 0]))
    const lower = new THREE.Group()
    lower.position.y = -upperLen
    lower.add(mesh(new THREE.CapsuleGeometry(lowerR, lowerLen - lowerR * 2, 4, 10), lowerMat, [0, -lowerLen / 2, 0]))
    if (end) lower.add(end)
    upper.add(lower)
    return [upper, lower]
  }
  const shoe = () => mesh(new RoundedBoxGeometry(0.15, 0.1, 0.27, 2, 0.045), shoeMat, [0, -0.4, 0.04])
  const hand = () => mesh(new THREE.SphereGeometry(0.055, 10, 8), skinMat, [0, -0.29, 0])
  const [thighL, shinL] = limb(-0.11, 0.92, 0.44, 0.42, 0.085, 0.072, pantsMat, pantsMat, shoe())
  const [thighR, shinR] = limb(0.11, 0.92, 0.44, 0.42, 0.085, 0.072, pantsMat, pantsMat, shoe())
  const [armL, foreL] = limb(-0.29, 1.52, 0.3, 0.3, 0.068, 0.056, shirtMat, skinMat, hand())
  const [armR, foreR] = limb(0.29, 1.52, 0.3, 0.3, 0.068, 0.056, shirtMat, skinMat, hand())
  armL.rotation.z = -0.08; armR.rotation.z = 0.08
  group.add(thighL, thighR)
  body.add(armL, armR)
  return { group, body, limbs: { thighL, shinL, thighR, shinR, armL, foreL, armR, foreR, head }, materials: { shirt: shirtMat, cap: capMat } }
}

/**
 * Pedestrian for GPU-animated crowds: one merged geometry where every vertex carries
 *   limb  (float): 0 body · 1 left leg · 2 right leg · 3 left arm · 4 right arm
 *   paint (float): 0 fixed colour · 1 top (instance colour) · 2 bottoms (instance colour 2)
 * The material swings each limb around its hip/shoulder pivot in the vertex shader.
 */
export function pedestrianGeometry() {
  const tag = (g, limb, paint) => {
    const n = g.attributes.position.count
    g.setAttribute('limb', new THREE.BufferAttribute(new Float32Array(n).fill(limb), 1))
    g.setAttribute('paint', new THREE.BufferAttribute(new Float32Array(n).fill(paint), 1))
    return g
  }
  const W = 0xffffff, SKIN = 0x6e4428
  const parts = [
    tag(part(new THREE.CapsuleGeometry(0.2, 0.34, 2, 6), W, { pos: [0, 1.3, 0], scale: [1.2, 1, 0.75] }), 0, 1),
    tag(part(new THREE.CapsuleGeometry(0.18, 0.08, 2, 6), W, { pos: [0, 0.98, 0], scale: [1.2, 1, 0.8] }), 0, 2),
    tag(part(new THREE.SphereGeometry(0.16, 10, 8), SKIN, { pos: [0, 1.78, 0], scale: [1, 1.08, 1] }), 0, 0),
    tag(part(new THREE.SphereGeometry(0.165, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), 0x1a1410, { pos: [0, 1.82, -0.01] }), 0, 0),
    tag(part(new THREE.CapsuleGeometry(0.08, 0.66, 2, 5), W, { pos: [-0.11, 0.5, 0] }), 1, 2),
    tag(part(new THREE.CapsuleGeometry(0.08, 0.66, 2, 5), W, { pos: [0.11, 0.5, 0] }), 2, 2),
    tag(part(new RoundedBoxGeometry(0.14, 0.09, 0.25, 1, 0.04), 0x1b1b1b, { pos: [-0.11, 0.05, 0.04] }), 1, 0),
    tag(part(new RoundedBoxGeometry(0.14, 0.09, 0.25, 1, 0.04), 0x1b1b1b, { pos: [0.11, 0.05, 0.04] }), 2, 0),
    tag(part(new THREE.CapsuleGeometry(0.06, 0.48, 2, 5), W, { pos: [-0.29, 1.24, 0] }), 3, 1),
    tag(part(new THREE.CapsuleGeometry(0.06, 0.48, 2, 5), W, { pos: [0.29, 1.24, 0] }), 4, 1),
    tag(part(new THREE.SphereGeometry(0.05, 6, 4), SKIN, { pos: [-0.29, 0.94, 0] }), 3, 0),
    tag(part(new THREE.SphereGeometry(0.05, 6, 4), SKIN, { pos: [0.29, 0.94, 0] }), 4, 0),
  ]
  return merge(parts)
}
