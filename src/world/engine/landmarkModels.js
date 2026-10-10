import * as THREE from 'three'
import { part, merge } from './models.js'

/**
 * Stylised low-poly models of iconic Lagos landmarks. Each builder returns
 * { geometry, colliders: [{x, z, r}] } in local metres (origin = landmark position).
 */

const box = (w, h, d, c, pos, rot) => part(new THREE.BoxGeometry(w, h, d), c, { pos, rot })
const cyl = (rt, rb, h, c, pos, seg = 16, rot) => part(new THREE.CylinderGeometry(rt, rb, h, seg), c, { pos, rot })

function theatre() {
  const parts = [
    cyl(64, 66, 3, 0xd6d0c4, [0, 1.5, 0], 24),
    cyl(54, 56, 16, 0xe9e4d8, [0, 11, 0], 24),
    cyl(54.4, 54.4, 3.2, 0x39424c, [0, 12, 0], 24),
  ]
  // the "military cap": a folded brim with eight peaks rising to a crown
  const profile = [new THREE.Vector2(0, 33), new THREE.Vector2(16, 32.5), new THREE.Vector2(30, 29), new THREE.Vector2(46, 24), new THREE.Vector2(61, 20.5), new THREE.Vector2(62, 19)]
  const cap = new THREE.LatheGeometry(profile, 48)
  const p = cap.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const r = Math.hypot(x, z), a = Math.atan2(z, x)
    const k = Math.min(1, r / 60)
    const wave = Math.cos(a * 8)
    // eight deep folds in the brim, like the peak of a general's cap
    p.setXYZ(i, x * (1 + 0.1 * wave * k), y + 6.5 * wave * k * k, z * (1 + 0.1 * wave * k))
  }
  parts.push(part(cap, 0xcac4b8))
  parts.push(cyl(12, 14, 4, 0xb8b2a6, [0, 34, 0], 16))
  // entrance canopies
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4
    parts.push(box(16, 1.2, 12, 0xd9d3c6, [Math.cos(a) * 60, 6, Math.sin(a) * 60], [0, -a, 0]))
  }
  return { geometry: merge(parts), colliders: [{ x: 0, z: 0, r: 57 }] }
}

function cathedral() {
  const stone = 0xd8c9a6, roof = 0x6f747a, dark = 0x3a3f46
  const parts = [
    box(17, 14, 46, stone, [0, 7, 4]),
    part(new THREE.CylinderGeometry(0.01, 10.5, 7, 4, 1), roof, { pos: [0, 17.5, 4], rot: [0, Math.PI / 4, 0], scale: [1, 1, 3.1] }),
    box(11, 34, 11, stone, [0, 17, -23]),
    part(new THREE.ConeGeometry(6.6, 22, 4), roof, { pos: [0, 45, -23], rot: [0, Math.PI / 4, 0] }),
    box(4, 9, 0.5, dark, [0, 6, -28.6]),
    box(3, 5, 0.5, dark, [0, 26, -28.6]),
  ]
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) parts.push(box(0.5, 7, 2.4, dark, [s * 8.6, 7, -12 + i * 7.5]))
  for (const s of [-1, 1]) parts.push(box(10, 10, 9, stone, [s * 12, 5, 14]))
  return { geometry: merge(parts), colliders: [{ x: 0, z: -28, bx: 0, bz: 27, r: 9.5 }, { x: -12, z: 14, bx: 12, bz: 14, r: 5.5 }] }
}

function mosque() {
  const white = 0xf1ede4, gold = 0xd4a93a, green = 0x2f8a5c
  const dome = (r, c, pos) => part(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), c, { pos })
  const parts = [
    box(40, 14, 40, white, [0, 7, 0]),
    box(42, 1.2, 42, 0xd8d2c4, [0, 14.4, 0]),
    cyl(10, 10, 4, white, [0, 17, 0], 16),
    dome(10.5, gold, [0, 19, 0]),
    cyl(0.3, 0.3, 4, gold, [0, 31, 0], 6),
  ]
  for (const [x, z] of [[-14, -14], [14, -14], [-14, 14], [14, 14]]) {
    if (Math.abs(x) && Math.abs(z)) parts.push(dome(4, green, [x * 0.55, 15, z * 0.55]))
  }
  for (const [x, z] of [[-22, -22], [22, -22], [-22, 22], [22, 22]]) {
    parts.push(cyl(1.6, 2, 44, white, [x, 22, z], 10))
    parts.push(cyl(2.8, 2.8, 1.2, 0xd8d2c4, [x, 34, z], 10))
    parts.push(cyl(2.2, 2.2, 1, 0xd8d2c4, [x, 41, z], 10))
    parts.push(part(new THREE.ConeGeometry(1.9, 5, 10), green, { pos: [x, 46.5, z] }))
  }
  for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) {
    parts.push(box(3, 6, 0.4, 0x2d3b44, [i * 7, 7, s * 20.1]))
    parts.push(box(0.4, 6, 3, 0x2d3b44, [s * 20.1, 7, i * 7]))
  }
  return { geometry: merge(parts), colliders: [{ x: 0, z: 0, r: 23 }] }
}

function horse(pos, rotY) {
  const c = 0xf4f1ea
  const g = merge([
    box(2.6, 1.1, 0.8, c, [0, 2.0, 0]),
    box(0.6, 1.3, 0.55, c, [1.25, 2.7, 0], [0, 0, -0.5]),
    box(1.0, 0.45, 0.45, c, [1.75, 3.25, 0], [0, 0, -0.3]),
    ...[[-1, -0.25], [-1, 0.25], [1, -0.25], [1, 0.25]].map(([x, z]) => box(0.22, 1.5, 0.22, c, [x, 0.95, z])),
    box(0.9, 0.2, 0.2, c, [-1.5, 2.1, 0], [0, 0, 0.6]),
  ])
  g.rotateY(rotY)
  g.translate(...pos)
  return g
}

/** TBS: OSM already has the real grandstand and arcade; add the white horses and a row of flags. */
function tbs() {
  const parts = [
    box(12, 1.6, 12, 0xd9d3c6, [0, 0.8, 0]),
    box(9, 0.6, 9, 0xe6e1d6, [0, 1.9, 0]),
    horse([-2.2, 2.2, -2], 0.4), horse([2.2, 2.2, -2], -0.4 + Math.PI), horse([-2.2, 2.2, 2.5], -0.4), horse([2.2, 2.2, 2.5], 0.4 + Math.PI),
  ]
  for (let i = 0; i < 7; i++) {
    parts.push(cyl(0.12, 0.15, 14, 0xdddddd, [-30 + i * 10, 7, 24], 6))
    parts.push(box(2.4, 1.4, 0.05, i % 2 ? 0x008751 : 0xffffff, [-28.8 + i * 10, 13, 24]))
  }
  return { geometry: merge(parts), colliders: [{ x: 0, z: 0, r: 7 }] }
}

function bowl({ rx, rz, inner, height, color, roof }) {
  const parts = []
  const profile = [new THREE.Vector2(inner, 0.5), new THREE.Vector2(inner, 2), new THREE.Vector2(inner + height * 1.6, height), new THREE.Vector2(inner + height * 1.6 + 3, height), new THREE.Vector2(inner + height * 1.6 + 3, 0)]
  const g = new THREE.LatheGeometry(profile, 48)
  g.scale(rx, 1, rz)
  parts.push(part(g, color))
  // track + pitch
  parts.push(part(new THREE.CylinderGeometry(inner, inner, 0.5, 48), 0xb5523b, { pos: [0, 0.25, 0], scale: [rx, 1, rz] }))
  parts.push(part(new THREE.CylinderGeometry(inner * 0.78, inner * 0.78, 0.6, 48), 0x5f9e47, { pos: [0, 0.3, 0], scale: [rx * 0.9, 1, rz * 0.75] }))
  if (roof) parts.push(part(new THREE.CylinderGeometry(inner + height * 1.6 + 3, inner + height * 1.6 + 3, 1.2, 48, 1, true, -0.7, 1.4), 0xe4e4e4, { pos: [0, height + 6, 0], scale: [rx, 1, rz] }))
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const r = inner + height * 1.6 + 6
    parts.push(cyl(0.6, 0.9, height + 22, 0x9aa0a6, [sx * r * rx * 0.72, (height + 22) / 2, sz * r * rz * 0.72], 6))
    parts.push(box(5, 3, 1, 0xf8f4d8, [sx * r * rx * 0.72, height + 22, sz * r * rz * 0.72]))
  }
  return merge(parts)
}

function stadium() {
  return { geometry: bowl({ rx: 1.25, rz: 1, inner: 68, height: 26, color: 0xd2ccc0, roof: true }), colliders: [] }
}
function arena() {
  return { geometry: bowl({ rx: 1.3, rz: 1, inner: 40, height: 12, color: 0xe2ddd2, roof: true }), colliders: [] }
}

/** Cable-stayed pylon. `angle` aligns the cable plane with the deck; `deckY` is the deck height. */
function linkbridge({ angle = 0, deckY = 12 } = {}) {
  const white = 0xf0f0ee
  const parts = [
    box(5, 92, 7, white, [0, 46, 0]),
    box(3.2, 6, 4.4, 0xd8d8d6, [0, 94, 0]),
    box(18, 2.5, 6, 0xdedede, [0, deckY - 2, 0]),
  ]
  // fan of stay cables to both sides of the pylon
  const top = new THREE.Vector3(0, 88, 0)
  for (const s of [-1, 1]) for (let i = 1; i <= 9; i++) {
    const end = new THREE.Vector3(0, deckY + 0.5, s * i * 14)
    const mid = top.clone().add(end).multiplyScalar(0.5)
    const len = top.distanceTo(end)
    const g = new THREE.CylinderGeometry(0.12, 0.12, len, 4)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(top).normalize())
    g.applyQuaternion(q)
    parts.push(part(g, 0xe8e8e8, { pos: [mid.x, mid.y, mid.z] }))
  }
  const geometry = merge(parts)
  geometry.rotateY(angle)
  return { geometry, colliders: [{ x: 0, z: 0, r: 4 }] }
}

function fountain() {
  const parts = [
    cyl(22, 22, 0.25, 0xd4ccbc, [0, 0.125, 0], 32),
    cyl(8, 8.4, 0.9, 0xd8d2c4, [0, 0.45, 0], 24),
    cyl(7.3, 7.3, 0.92, 0x4aa7c9, [0, 0.47, 0], 24),
    cyl(1.4, 1.8, 3.6, 0xd8d2c4, [0, 1.8, 0], 10),
    cyl(3, 1.4, 0.6, 0xd8d2c4, [0, 3.8, 0], 12),
    part(new THREE.IcosahedronGeometry(0.9, 0), 0x9fd6ec, { pos: [0, 4.6, 0], scale: [1, 1.8, 1] }),
  ]
  return { geometry: merge(parts), colliders: [{ x: 0, z: 0, r: 8 }] }
}

/** Canopy walkway weaving through the forest at LCC. */
function canopy() {
  const parts = []
  let x = -60, z = -40, a = 0.4
  for (let i = 0; i < 9; i++) {
    const len = 26 + (i % 3) * 6
    const nx = x + Math.cos(a) * len, nz = z + Math.sin(a) * len
    const mx = (x + nx) / 2, mz = (z + nz) / 2
    parts.push(box(1.6, 0.3, len, 0x8a6a48, [mx, 13, mz], [0, -a + Math.PI / 2, 0]))
    parts.push(box(0.15, 1.1, len, 0x5c4a36, [mx + Math.sin(a) * 0.8, 13.6, mz - Math.cos(a) * 0.8], [0, -a + Math.PI / 2, 0]))
    parts.push(box(0.15, 1.1, len, 0x5c4a36, [mx - Math.sin(a) * 0.8, 13.6, mz + Math.cos(a) * 0.8], [0, -a + Math.PI / 2, 0]))
    parts.push(cyl(0.6, 0.8, 13, 0x6b5038, [nx, 6.5, nz], 6))
    parts.push(cyl(3, 3, 0.4, 0x8a6a48, [nx, 13, nz], 8))
    x = nx; z = nz; a += i % 2 ? 0.9 : -0.7
  }
  return { geometry: merge(parts), colliders: [] }
}

/** Makoko stilt village; `isWater(x, z)` (local) decides where houses may stand. */
function makoko({ isWater }) {
  const parts = []
  let seed = 7
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
  const placed = []
  for (let tries = 0; tries < 1500 && placed.length < 160; tries++) {
    const x = (rnd() - 0.5) * 520, z = (rnd() - 0.5) * 520
    if (!isWater(x, z)) continue
    if (placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < 9)) continue
    placed.push([x, z])
    const w = 5 + rnd() * 3, d = 4 + rnd() * 3, rot = Math.floor(rnd() * 4) * Math.PI / 2 + (rnd() - 0.5) * 0.3
    const wood = [0x7a5a3c, 0x8a6a48, 0x6b4f35, 0x94775a][Math.floor(rnd() * 4)]
    const roof = [0x8a5a44, 0x7d6656, 0x9a9890, 0xa0624a][Math.floor(rnd() * 4)]
    const house = merge([
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => box(0.25, 2.4, 0.25, 0x4a3a2a, [sx * (w / 2 - 0.3), 0.4, sz * (d / 2 - 0.3)])),
      box(w + 1.2, 0.25, d + 1.2, 0x6b5038, [0, 1.6, 0]),
      box(w, 2.6, d, wood, [0, 3.0, 0]),
      part(new THREE.CylinderGeometry(0.01, Math.max(w, d) * 0.75, 1.6, 4), roof, { pos: [0, 5.1, 0], rot: [0, Math.PI / 4, 0], scale: [w / Math.max(w, d), 1, d / Math.max(w, d)] }),
      box(1.1, 1.8, 0.1, 0x2b241c, [0, 2.6, d / 2 + 0.01]),
    ])
    house.rotateY(rot)
    house.translate(x, 0, z)
    parts.push(house)
    if (rnd() < 0.35) {
      const canoe = merge([box(0.9, 0.35, 5.5, 0x3f3026, [0, 0.15, 0])])
      canoe.rotateY(rnd() * Math.PI)
      canoe.translate(x + 5 + rnd() * 2, 0, z + rnd() * 3)
      parts.push(canoe)
    }
  }
  if (!parts.length) return { geometry: null, colliders: [] }
  return { geometry: merge(parts), colliders: placed.map(([x, z]) => ({ x, z, r: 3.5 })) }
}

const BUILDERS = { theatre, cathedral, mosque, tbs, stadium, arena, linkbridge, fountain, canopy, makoko }

export function buildLandmarkModel(model, params) {
  const fn = BUILDERS[model]
  return fn ? fn(params) : { geometry: null, colliders: [] }
}
