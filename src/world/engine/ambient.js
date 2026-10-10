import * as THREE from 'three'
import { planeGeometry, ferryGeometry, canoeGeometry, pedestrianGeometry, modelMaterial } from './models.js'
import { createPedestrianMaterial } from './materials.js'

const SIDE_OFFSET = [0, 0, 6.5 + 1.3, 5 + 1.2, 4 + 1.0, 3 + 0.8] // road half-width + half a pavement, by class
const TOPS = [0xc8312b, 0xf2b630, 0x1d5aa8, 0x0e8c6c, 0x7b3fa0, 0xf4f4f0, 0xe0702a, 0x2a2a2a, 0x1f9aa0, 0xd84a8a]
const BOTTOMS = [0x2a3248, 0x1d1d1d, 0x5a4a3a, 0x2f3a2a, 0x3a3a4a, 0xc9b48e]

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _up = new THREE.Vector3(0, 1, 0)
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0)
const _eu = new THREE.Euler(0, 0, 0, 'YXZ')

/**
 * Background life that makes the city feel inhabited: pedestrians on the pavements,
 * ferries and canoes on the lagoon, airliners overhead. Everything is instanced and
 * kept near the focus point.
 */
export class Ambient {
  constructor(scene, city, { quality = 'high' } = {}) {
    this.city = city
    const low = quality === 'low'

    // ── pedestrians (one draw call, animated on the GPU) ──
    this.pedCount = low ? 50 : 150
    const pg = pedestrianGeometry()
    const walk = new Float32Array(this.pedCount * 2), top = new Float32Array(this.pedCount * 3), bottom = new Float32Array(this.pedCount * 3)
    const c = new THREE.Color()
    for (let i = 0; i < this.pedCount; i++) {
      c.set(TOPS[i % TOPS.length]); top.set([c.r, c.g, c.b], i * 3)
      c.set(BOTTOMS[(i * 7) % BOTTOMS.length]); bottom.set([c.r, c.g, c.b], i * 3)
      walk[i * 2] = Math.random() * 6.28
    }
    this.pedWalk = new THREE.InstancedBufferAttribute(walk, 2)
    pg.setAttribute('iWalk', this.pedWalk)
    pg.setAttribute('iTop', new THREE.InstancedBufferAttribute(top, 3))
    pg.setAttribute('iBottom', new THREE.InstancedBufferAttribute(bottom, 3))
    this.peds = new THREE.InstancedMesh(pg, createPedestrianMaterial(), this.pedCount)
    this.peds.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.peds.frustumCulled = false
    this.peds.castShadow = !low
    this.pedState = Array.from({ length: this.pedCount }, () => ({ active: false }))
    for (let i = 0; i < this.pedCount; i++) this.peds.setMatrixAt(i, HIDE)
    scene.add(this.peds)

    // ── boats ──
    const boatMat = modelMaterial({ roughness: 0.5 })
    this.boatKinds = [
      { mesh: new THREE.InstancedMesh(ferryGeometry(), boatMat, low ? 3 : 6), speed: 9, range: 1400 },
      { mesh: new THREE.InstancedMesh(canoeGeometry(), boatMat, low ? 6 : 14), speed: 4, range: 500 },
    ]
    this.boats = []
    for (const k of this.boatKinds) {
      k.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      k.mesh.frustumCulled = false
      k.mesh.castShadow = true
      for (let i = 0; i < k.mesh.count; i++) { k.mesh.setMatrixAt(i, HIDE); this.boats.push({ kind: k, i, active: false }) }
      scene.add(k.mesh)
    }

    // ── airliners on long straight tracks ──
    this.planes = new THREE.InstancedMesh(planeGeometry(), modelMaterial({ roughness: 0.35, metalness: 0.15 }), 3)
    this.planes.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.planes.frustumCulled = false
    this.planeState = [0, 1, 2].map((i) => ({ t: i * 0.33, active: false }))
    scene.add(this.planes)
    this.enabled = true
  }

  setVisible(v) {
    this.peds.visible = v
    for (const k of this.boatKinds) k.mesh.visible = v
    this.planes.visible = v
  }

  update(dt, focus, altitude) {
    if (!this.enabled) return
    this._updatePeds(dt, focus, altitude)
    this._updateBoats(dt, focus)
    this._updatePlanes(dt, focus)
  }

  // ── pedestrians ─────────────────────────────────────────
  _spawnPed(st, i, focus) {
    const pt = this.city.randomRoadPoint(Math.random, { maxCls: 5, near: focus, radius: 260, allowBridge: false })
    if (!pt || pt.line.cls < 2) return false
    st.line = pt.line
    st.s = Math.random() * pt.line.len
    st.side = Math.random() < 0.5 ? 1 : -1
    st.dir = Math.random() < 0.5 ? 1 : -1
    st.lane = SIDE_OFFSET[pt.line.cls] + (Math.random() - 0.5) * 0.8
    // a few people just stand around (at bus stops, chatting)
    st.speed = Math.random() < 0.18 ? 0 : 1.1 + Math.random() * 0.5
    st.life = 25 + Math.random() * 40
    st.active = true
    this.pedWalk.setY(i, st.speed / 1.4)
    this.pedWalk.needsUpdate = true
    return true
  }

  _updatePeds(dt, focus, altitude) {
    const show = altitude < 250
    this.peds.visible = show
    if (!show) return
    let spawned = 0
    for (let i = 0; i < this.pedCount; i++) {
      const st = this.pedState[i]
      if (!st.active) {
        if (spawned < 8 && this._spawnPed(st, i, focus)) spawned++
        else continue
      }
      if (st.down > 0) {
        // knocked down by the player: lie on the ground, then get up and walk on
        st.down -= dt
        _p.set(st.x, 0.25, st.z)
        _q.setFromEuler(_eu.set(-Math.PI / 2, st.fallYaw, 0))
        this.peds.setMatrixAt(i, _m.compose(_p, _q, _s))
        if (st.down <= 0) { this.pedWalk.setY(i, st.speed / 1.4); this.pedWalk.needsUpdate = true }
        continue
      }
      st.s += st.speed * st.dir * dt
      st.life -= dt
      if (st.s < 0 || st.s > st.line.len || st.life < 0) { st.active = false; this.peds.setMatrixAt(i, HIDE); continue }
      const p = this.city.pointOnLine(st.line, st.s)
      const hx = Math.sin(p.heading), hz = Math.cos(p.heading)
      const x = p.x + hz * st.lane * st.side, z = p.z - hx * st.lane * st.side
      if ((x - focus.x) ** 2 + (z - focus.z) ** 2 > 340 * 340) { st.active = false; this.peds.setMatrixAt(i, HIDE); continue }
      st.x = x; st.z = z
      _p.set(x, 0.12, z)
      _q.setFromAxisAngle(_up, p.heading + (st.dir < 0 ? Math.PI : 0) + (st.speed ? 0 : i))
      this.peds.setMatrixAt(i, _m.compose(_p, _q, _s))
    }
    this.peds.instanceMatrix.needsUpdate = true
  }

  /** First pedestrian touching the player's vehicle capsule (only those standing), or null. */
  hitPedestrian(x, z, hx, hz, half, radius) {
    for (let i = 0; i < this.pedCount; i++) {
      const st = this.pedState[i]
      if (!st.active || st.down > 0 || st.x === undefined) continue
      const rx = st.x - x, rz = st.z - z
      if (rx * rx + rz * rz > (half + radius + 2) ** 2) continue
      const t = Math.max(-half, Math.min(half, rx * hx + rz * hz))
      if (Math.hypot(rx - hx * t, rz - hz * t) < radius + 0.35) return { index: i, state: st }
    }
    return null
  }

  knockDown(hit, yaw) {
    hit.state.down = 6
    hit.state.fallYaw = yaw
    hit.state.life = Math.max(hit.state.life, 12)
    this.pedWalk.setY(hit.index, 0)
    this.pedWalk.needsUpdate = true
  }

  // ── boats: wander between open-water points with a clear straight course ──
  _clearCourse(x0, z0, x1, z1) {
    const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 15)
    for (let k = 0; k <= n; k++) {
      const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n
      // keep a margin from the shore on both sides
      if (!this.city.isWater(x, z) || !this.city.isWater(x + 12, z) || !this.city.isWater(x - 12, z) || !this.city.isWater(x, z + 12) || !this.city.isWater(x, z - 12)) return false
    }
    return true
  }

  _pickWater(near, range) {
    for (let t = 0; t < 30; t++) {
      const a = Math.random() * Math.PI * 2, r = range * (0.3 + Math.random() * 0.7)
      const x = near.x + Math.cos(a) * r, z = near.z + Math.sin(a) * r
      if (this.city.isWater(x, z) && z < this.city.bounds.maxZ - 50) return { x, z }
    }
    return null
  }

  _updateBoats(dt, focus) {
    let spawned = 0
    for (const b of this.boats) {
      const k = b.kind
      if (!b.active) {
        if (spawned > 1) continue
        const start = this._pickWater(focus, 1600)
        if (!start) continue
        b.x = start.x; b.z = start.z; b.heading = Math.random() * 6.28; b.target = null; b.active = true; b.wait = 0
        spawned++
      }
      if (!b.target || Math.hypot(b.target.x - b.x, b.target.z - b.z) < 20) {
        b.target = null
        for (let t = 0; t < 6 && !b.target; t++) {
          const cand = this._pickWater(b, k.range)
          if (cand && this._clearCourse(b.x, b.z, cand.x, cand.z)) b.target = cand
        }
        if (!b.target) { b.active = false; k.mesh.setMatrixAt(b.i, HIDE); continue }
      }
      const want = Math.atan2(b.target.x - b.x, b.target.z - b.z)
      let dh = want - b.heading
      dh = Math.atan2(Math.sin(dh), Math.cos(dh))
      b.heading += dh * Math.min(1, dt * 0.8)
      const sp = k.speed * (Math.abs(dh) > 1 ? 0.4 : 1)
      b.x += Math.sin(b.heading) * sp * dt
      b.z += Math.cos(b.heading) * sp * dt
      if ((b.x - focus.x) ** 2 + (b.z - focus.z) ** 2 > 2600 * 2600) { b.active = false; k.mesh.setMatrixAt(b.i, HIDE); continue }
      const bob = Math.sin(performance.now() * 0.0015 + b.i) * 0.08
      _p.set(b.x, -0.25 + bob, b.z)
      _q.setFromEuler(_eu.set(Math.sin(performance.now() * 0.0011 + b.i) * 0.02, b.heading, Math.sin(performance.now() * 0.0013 + b.i * 2) * 0.03))
      k.mesh.setMatrixAt(b.i, _m.compose(_p, _q, _s))
    }
    for (const kd of this.boatKinds) kd.mesh.instanceMatrix.needsUpdate = true
  }

  // ── planes: cross the sky along long tracks towards Murtala Muhammed airport (north-west) ──
  _updatePlanes(dt, focus) {
    for (let i = 0; i < this.planeState.length; i++) {
      const st = this.planeState[i]
      if (!st.active) {
        // enter 9 km south-east of the focus, fly a track that passes near it heading north-west
        const ang = -2.3 + (Math.random() - 0.5) * 0.6
        const off = (Math.random() - 0.5) * 3000
        st.dir = { x: Math.sin(ang), z: Math.cos(ang) }
        st.x = focus.x - st.dir.x * 9000 + st.dir.z * off
        st.z = focus.z - st.dir.z * 9000 - st.dir.x * off
        st.y = 380 + Math.random() * 500
        st.dist = 0
        st.delay = i * 25 + Math.random() * 30
        st.active = true
      }
      if (st.delay > 0) { st.delay -= dt; this.planes.setMatrixAt(i, HIDE); continue }
      const sp = 75
      st.x += st.dir.x * sp * dt; st.z += st.dir.z * sp * dt; st.dist += sp * dt
      st.y -= 4 * dt // descending on approach
      if (st.dist > 18000) { st.active = false; continue }
      _p.set(st.x, st.y, st.z)
      _q.setFromEuler(_eu.set(0.05, Math.atan2(st.dir.x, st.dir.z), 0))
      this.planes.setMatrixAt(i, _m.compose(_p, _q, _s))
    }
    this.planes.instanceMatrix.needsUpdate = true
  }

  dispose() {
    for (const m of [this.peds, this.planes, ...this.boatKinds.map((k) => k.mesh)]) { m.geometry.dispose(); m.material.dispose?.(); m.dispose() }
  }
}
