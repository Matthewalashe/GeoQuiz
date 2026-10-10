import * as THREE from 'three'
import { danfoGeometry, koropeGeometry, carGeometry, kekeGeometry, brtGeometry, vehicleLodGeometry, modelMaterial } from './models.js'

const LOD_DIST = 160 // beyond this, vehicles draw as simple blocks

const ROAD_W = [20, 16, 13, 10, 8, 6]
const ROAD_SPEED = [21, 17, 13, 11, 9, 7]
const CAR_COLORS = [0xf2f2f2, 0x1d1f22, 0x9aa2a8, 0x8b1e24, 0x24467a, 0xc9c9c4, 0x3b5d3a, 0x6b6f75, 0xd8c7a3]
const KEKE_COLORS = [0xf5c518, 0xf5c518, 0x2f8a46, 0xf5c518]
const KOROPE_COLORS = [0xf4f4f2, 0xd8dadc, 0xf5d24a, 0xf4f4f2, 0x9fb4c8]

/**
 * Ambient traffic on the real road network, kept within `radius` of the focus point.
 * Vehicles follow drivable OSM lines, drive on the right, and turn onto connecting roads at junctions.
 */
export class Traffic {
  constructor(scene, city, { counts = { danfo: 65, korope: 30, car: 100, keke: 45, brt: 10 }, radius = 650 } = {}) {
    this.city = city
    this.radius = radius
    const mat = modelMaterial({ roughness: 0.5 })
    this.types = {
      danfo: { geo: danfoGeometry(), lod: vehicleLodGeometry(4.6, 1.86, 2.0, 0xf5c518), half: 1.6, width: 0.95, maxCls: 4, speed: 1.0 },
      korope: { geo: koropeGeometry(), lod: vehicleLodGeometry(5.0, 1.9, 2.05), half: 1.8, width: 0.95, maxCls: 4, speed: 1.0 },
      car: { geo: carGeometry(), lod: vehicleLodGeometry(4.3, 1.76, 1.4), half: 1.4, width: 0.9, maxCls: 5, speed: 1.05 },
      keke: { geo: kekeGeometry(), lod: vehicleLodGeometry(2.6, 1.3, 1.9), half: 0.8, width: 0.65, maxCls: 5, minCls: 3, speed: 0.6 },
      brt: { geo: brtGeometry(), lod: vehicleLodGeometry(12, 2.55, 3.1, 0x1d5aa8), half: 4.8, width: 1.3, maxCls: 2, speed: 0.9 },
    }
    this.meshes = []
    this.vehicles = []
    const c = new THREE.Color()
    for (const [type, n] of Object.entries(counts)) {
      const T = this.types[type]
      const mesh = new THREE.InstancedMesh(T.geo, mat, n)
      const lod = new THREE.InstancedMesh(T.lod, mat, n)
      for (const m of [mesh, lod]) {
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        m.frustumCulled = false
        scene.add(m)
        this.meshes.push(m)
      }
      mesh.castShadow = true
      T.mesh = mesh; T.lodMesh = lod
      for (let i = 0; i < n; i++) {
        c.set(type === 'car' ? CAR_COLORS[i % CAR_COLORS.length] : type === 'keke' ? KEKE_COLORS[i % KEKE_COLORS.length] : type === 'korope' ? KOROPE_COLORS[i % KOROPE_COLORS.length] : 0xffffff)
        mesh.setColorAt(i, c); lod.setColorAt(i, c)
        this.vehicles.push({ type, color: c.clone(), half: T.half, width: T.width, line: null, seg: 0, t: 0, dir: 1, speed: 0, cur: 0, lane: 0, active: false })
      }
      mesh.count = 0; lod.count = 0
    }
    this._buildJunctions()
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(1, 1, 1); this._up = new THREE.Vector3(0, 1, 0)
  }

  _buildJunctions() {
    const key = (x, z) => `${Math.round(x / 3)},${Math.round(z / 3)}`
    const p = this.city.drivePts
    this.ends = new Map()
    for (const line of this.city.driveLines) {
      if (line.cls > 5) continue
      for (const end of [0, 1]) {
        const idx = (line.start + (end ? line.count - 1 : 0)) * 3
        const k = key(p[idx], p[idx + 2])
        if (!this.ends.has(k)) this.ends.set(k, [])
        this.ends.get(k).push({ line, end })
      }
    }
    this._key = key
  }

  setVisible(v) { for (const m of this.meshes) m.visible = v }

  _spawn(v, focus) {
    const T = this.types[v.type]
    const pt = this.city.randomRoadPoint(Math.random, { maxCls: T.maxCls, near: focus, radius: this.radius })
    if (!pt || (T.minCls && pt.line.cls < T.minCls)) return false
    const line = pt.line
    v.line = line
    v.dir = line.oneway ? 1 : Math.random() < 0.5 ? 1 : -1
    // locate the segment containing the sample
    const P = this.city.drivePts
    let best = 0, bd = Infinity
    for (let k = 0; k < line.count - 1; k++) {
      const a = (line.start + k) * 3
      const d = (P[a] - pt.x) ** 2 + (P[a + 2] - pt.z) ** 2
      if (d < bd) { bd = d; best = k }
    }
    v.seg = best; v.t = 0
    v.speed = ROAD_SPEED[line.cls] * T.speed * (0.8 + Math.random() * 0.35)
    const w = ROAD_W[line.cls]
    v.lane = line.oneway ? (Math.random() - 0.5) * w * 0.45 : w * (0.22 + Math.random() * 0.06)
    v.active = true
    return true
  }

  _advanceJunction(v) {
    const P = this.city.drivePts, line = v.line
    const endIdx = (line.start + (v.dir > 0 ? line.count - 1 : 0)) * 3
    const options = (this.ends.get(this._key(P[endIdx], P[endIdx + 2])) || [])
      .filter((o) => o.line !== line && (!o.line.oneway || o.end === 0) && o.line.cls <= this.types[v.type].maxCls)
    if (!options.length) { if (line.oneway) return false; v.dir = -v.dir; return true }
    const o = options[Math.floor(Math.random() * options.length)]
    v.line = o.line
    v.dir = o.end === 0 ? 1 : -1
    v.seg = o.end === 0 ? 0 : o.line.count - 2
    v.t = o.end === 0 ? 0 : 1
    if (!o.line.oneway) v.lane = Math.abs(v.lane) || ROAD_W[o.line.cls] * 0.24
    return true
  }

  /**
   * Advert panels on both sides of every BRT bus, drawn from the storefront atlas
   * (Wanda listings and CMS ads first). Call once the storefronts exist.
   */
  setBusAds(storefronts) {
    const n = (this.types.brt.mesh?.instanceMatrix.count || 0) * 2
    if (!n) return
    const geo = new THREE.PlaneGeometry(3.6, 0.9)
    geo.setAttribute('iCell', new THREE.InstancedBufferAttribute(new Float32Array(n), 1))
    this.busAds = new THREE.InstancedMesh(geo, storefronts.material, n)
    this.busAds.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.busAds.frustumCulled = false
    this.busAds.count = 0
    this.storefronts = storefronts
    this.types.brt.mesh.parent.add(this.busAds)
    this._side = new THREE.Matrix4()
  }

  /**
   * The player as an obstacle AI drivers must respect: { x, z, half } or null.
   * (Set every frame by the game mode.)
   */
  setPlayerObstacle(o) { this.player = o }

  /** Spatial hash of last frame's vehicle positions (25 m cells). */
  _hash() {
    const h = this._cells || (this._cells = new Map())
    for (const l of h.values()) l.length = 0
    for (const v of this.vehicles) {
      if (!v.active || v.x === undefined) continue
      const k = Math.floor(v.x / 25) * 100003 + Math.floor(v.z / 25)
      let l = h.get(k)
      if (!l) { l = []; h.set(k, l) }
      l.push(v)
    }
    return h
  }

  /** Distance to the nearest thing in this vehicle's lane ahead (Infinity when clear). */
  _gapAhead(v, cells) {
    let gap = Infinity, byPlayer = false
    const look = 10 + v.speed * 1.6
    const cx = Math.floor(v.x / 25), cz = Math.floor(v.z / 25)
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gz = cz - 1; gz <= cz + 1; gz++) {
      const l = cells.get(gx * 100003 + gz)
      if (!l) continue
      for (const o of l) {
        if (o === v) continue
        const rx = o.x - v.x, rz = o.z - v.z
        const along = rx * v.hx + rz * v.hz
        if (along <= 0 || along > look) continue
        const lat = Math.abs(rx * v.hz - rz * v.hx)
        if (lat > 1.9) continue
        // vehicles crossing a junction count too; oncoming traffic in the other lane does not
        if (o.hx * v.hx + o.hz * v.hz < -0.5) continue
        const g = along - v.half - o.half
        if (g < gap) gap = g
      }
    }
    const p = this.player
    if (p) {
      const rx = p.x - v.x, rz = p.z - v.z
      const along = rx * v.hx + rz * v.hz
      if (along > 0 && along < look && Math.abs(rx * v.hz - rz * v.hx) < 2.4) {
        const g = along - v.half - p.half
        if (g < gap) { gap = g; byPlayer = true }
      }
    }
    return { gap, byPlayer }
  }

  update(dt, focus, eye = focus) {
    const P = this.city.drivePts
    const r2 = (this.radius + 200) ** 2
    let spawned = 0
    const cells = this._hash()
    this.honk = null
    let busAdN = 0
    // visible vehicles are packed into the front of each instanced mesh; only those are drawn
    for (const T of Object.values(this.types)) { T.k = 0; T.j = 0 }
    for (const v of this.vehicles) {
      if (!v.active) {
        if (spawned < 6 && this._spawn(v, focus)) { spawned++; v.cur = v.speed * 0.6; v.wait = 0; v.stun = 0; v.ghost = 0 } else continue
      }
      // car-following: brake for whatever is ahead, queue up in go-slows, honk at a blocking player
      let target = v.speed
      if (v.stun > 0) { v.stun -= dt; target = 0 }
      else if (v.x !== undefined && v.ghost <= 0) {
        const { gap, byPlayer } = this._gapAhead(v, cells)
        if (gap < Infinity) target = Math.min(target, Math.max(0, (gap - 2) * 1.2))
        if (target < 0.5) {
          v.wait += dt
          if (byPlayer && v.wait > 2.5 && !this.honk) { this.honk = v; v.wait = 0.5 }
          // nobody waits forever at a tangled junction (but they never drive through the player)
          if (v.wait > 9 && !byPlayer) { v.ghost = 2.5; v.wait = 0 }
        } else v.wait = 0
      }
      if (v.ghost > 0) v.ghost -= dt
      v.cur += Math.max(-9 * dt, Math.min(3.5 * dt, target - v.cur))
      // move along current segment
      let remaining = v.cur * dt
      let guard = 0
      while (remaining > 0 && guard++ < 8) {
        const a = (v.line.start + v.seg) * 3, b = a + 3
        const segLen = Math.hypot(P[b] - P[a], P[b + 2] - P[a + 2]) || 0.01
        const dtT = remaining / segLen
        if (v.dir > 0) {
          if (v.t + dtT <= 1) { v.t += dtT; remaining = 0 }
          else {
            remaining -= (1 - v.t) * segLen
            if (v.seg < v.line.count - 2) { v.seg++; v.t = 0 } else if (!this._advanceJunction(v)) { v.active = false; break }
          }
        } else {
          if (v.t - dtT >= 0) { v.t -= dtT; remaining = 0 }
          else {
            remaining -= v.t * segLen
            if (v.seg > 0) { v.seg--; v.t = 1 } else if (!this._advanceJunction(v)) { v.active = false; break }
          }
        }
      }
      if (!v.active) { v.x = undefined; continue }
      const a = (v.line.start + v.seg) * 3, b = a + 3
      let hx = P[b] - P[a], hz = P[b + 2] - P[a + 2]
      const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl
      if (v.dir < 0) { hx = -hx; hz = -hz }
      const x = P[a] + (P[b] - P[a]) * v.t + (-hz) * v.lane
      const z = P[a + 2] + (P[b + 2] - P[a + 2]) * v.t + hx * v.lane
      const y = P[a + 1] + (P[b + 1] - P[a + 1]) * v.t
      if ((x - focus.x) ** 2 + (z - focus.z) ** 2 > r2) { v.active = false; v.x = undefined; continue }
      v.x = x; v.y = y; v.z = z; v.hx = hx; v.hz = hz
      this._p.set(x, y, z)
      this._q.setFromAxisAngle(this._up, Math.atan2(hx, hz))
      this._m.compose(this._p, this._q, this._s)
      const T = this.types[v.type]
      const nearEye = (x - eye.x) ** 2 + (z - eye.z) ** 2 < LOD_DIST * LOD_DIST
      if (nearEye && v.type === 'brt' && this.busAds) {
        // two side panels, a stable ad per bus
        const sf = this.storefronts, cells = sf.wandaCells || 64
        const cell = (this.vehicles.indexOf(v) * 7) % cells
        for (const side of [1, -1]) {
          this._side.makeRotationY(side * Math.PI / 2).setPosition(side * 1.29, 0.86, 0)
          this.busAds.setMatrixAt(busAdN, this._m.clone().multiply(this._side))
          this.busAds.geometry.attributes.iCell.setX(busAdN++, cell)
        }
      }
      if (nearEye) { T.mesh.setMatrixAt(T.k, this._m); T.mesh.setColorAt(T.k++, v.color) }
      else { T.lodMesh.setMatrixAt(T.j, this._m); T.lodMesh.setColorAt(T.j++, v.color) }
    }
    if (this.busAds) {
      this.busAds.count = busAdN
      this.busAds.instanceMatrix.needsUpdate = true
      this.busAds.geometry.attributes.iCell.needsUpdate = true
    }
    for (const T of Object.values(this.types)) {
      if (!T.mesh) continue
      T.mesh.count = T.k; T.lodMesh.count = T.j
      for (const m of [T.mesh, T.lodMesh]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true }
    }
  }

  /**
   * Collision between the player's vehicle (a capsule along its heading) and traffic.
   * Returns { vehicle, nx, nz, depth, closing } for the deepest overlap, or null.
   * (nx, nz) points from the other vehicle towards the player; closing = impact speed in m/s.
   */
  hitTest(x, z, hx, hz, half, radius, vx = 0, vz = 0) {
    let best = null
    const cells = this._cells
    if (!cells) return null
    const cx = Math.floor(x / 25), cz = Math.floor(z / 25)
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gz = cz - 1; gz <= cz + 1; gz++) {
      for (const o of cells.get(gx * 100003 + gz) || []) {
        if (!o.active || o.x === undefined) continue
        const d = segSegDist(x - hx * half, z - hz * half, x + hx * half, z + hz * half,
          o.x - o.hx * o.half, o.z - o.hz * o.half, o.x + o.hx * o.half, o.z + o.hz * o.half)
        const pen = radius + o.width - d.dist
        if (pen <= 0 || (best && pen < best.depth)) continue
        const nl = Math.hypot(d.nx, d.nz) || 1
        const nx = d.nx / nl, nz = d.nz / nl
        const closing = -((vx - o.hx * o.cur) * nx + (vz - o.hz * o.cur) * nz)
        best = { vehicle: o, nx, nz, depth: pen, closing }
      }
    }
    return best
  }

  /** Knock a vehicle out of traffic for a few seconds (after a crash). */
  stun(v, seconds = 4) { v.stun = seconds; v.cur = 0 }

  dispose() {
    for (const m of this.meshes) { m.geometry.dispose(); m.dispose() }
  }
}

/** Closest distance between segments AB and CD (2D); (nx, nz) runs from CD's closest point to AB's. */
function segSegDist(ax, az, bx, bz, cx, cz, dx, dz) {
  const ux = bx - ax, uz = bz - az, vx = dx - cx, vz = dz - cz, wx = ax - cx, wz = az - cz
  const a = ux * ux + uz * uz, b = ux * vx + uz * vz, c = vx * vx + vz * vz, d = ux * wx + uz * wz, e = vx * wx + vz * wz
  const D = a * c - b * b
  let s = D > 1e-9 ? Math.max(0, Math.min(1, (b * e - c * d) / D)) : 0
  let t = c > 1e-9 ? (b * s + e) / c : 0
  if (t < 0) { t = 0; s = a > 1e-9 ? Math.max(0, Math.min(1, -d / a)) : 0 } else if (t > 1) { t = 1; s = a > 1e-9 ? Math.max(0, Math.min(1, (b - d) / a)) : 0 }
  const px = ax + ux * s, pz = az + uz * s, qx = cx + vx * t, qz = cz + vz * t
  return { dist: Math.hypot(px - qx, pz - qz), nx: px - qx, nz: pz - qz }
}
