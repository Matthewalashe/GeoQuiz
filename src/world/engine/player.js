import * as THREE from 'three'
import { createAvatar, danfoGeometry, droneGeometry, modelMaterial } from './models.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))

/**
 * The player in Explore / Flyover: walking avatar, a danfo to drive, or a drone camera.
 * Heading h faces (sin h, 0, cos h).
 */
export class Player {
  constructor(scene, city) {
    this.city = city
    this.mode = 'walk'
    this.pos = new THREE.Vector3()
    this.vel = new THREE.Vector3()
    this.heading = 0
    this.speed = 0
    this.phase = 0
    this.moving = false

    const avatar = createAvatar()
    this.avatar = avatar.group
    this.body = avatar.body
    this.limbs = avatar.limbs
    scene.add(this.avatar)

    this.danfo = new THREE.Mesh(danfoGeometry(), modelMaterial({ roughness: 0.45 }))
    this.danfo.castShadow = true
    this.danfo.visible = false
    scene.add(this.danfo)

    // drone: body + four spinning rotors, banking with its velocity
    const d = droneGeometry()
    const mat = modelMaterial({ roughness: 0.4 })
    this.drone = new THREE.Group()
    this.droneTilt = new THREE.Group()
    this.droneTilt.scale.setScalar(1.7) // a touch larger than life so it reads on screen
    this.drone.add(this.droneTilt)
    const bodyMesh = new THREE.Mesh(d.body, mat)
    bodyMesh.castShadow = true
    this.droneTilt.add(bodyMesh)
    const rotorMat = new THREE.MeshStandardMaterial({ color: 0x111418, transparent: true, opacity: 0.55, depthWrite: false })
    this.rotors = d.rotors.map(([x, y, z]) => {
      const r = new THREE.Mesh(d.rotor, rotorMat)
      r.position.set(x, y, z)
      this.droneTilt.add(r)
      return r
    })
    this.drone.visible = false
    scene.add(this.drone)
    this.setVisible(false)
  }

  setVisible(v) {
    this.visible = v
    this.avatar.visible = v && this.mode === 'walk'
    this.danfo.visible = v && this.mode === 'drive'
    this.drone.visible = v && this.mode === 'drone'
  }

  setMode(mode) {
    if (mode === this.mode) return
    if (this.mode === 'drive' && mode === 'walk') {
      // step out on the driver's side
      const sx = this.pos.x + Math.cos(this.heading) * 1.8, sz = this.pos.z - Math.sin(this.heading) * 1.8
      const r = this.city.resolveCircle(sx, sz, 0.4)
      if (!this.city.isWater(r.x, r.z)) { this.pos.x = r.x; this.pos.z = r.z }
    }
    if (this.mode === 'drone' && mode !== 'drone') this.pos.y = this.groundAt(this.pos.x, this.pos.z, 0)
    if (mode === 'drone') this.pos.y = Math.max(this.pos.y + 25, 40)
    this.mode = mode
    this.speed = 0
    this.vel.set(0, 0, 0)
    this.setVisible(this.visible)
  }

  teleport(x, z, heading = this.heading, y = null) {
    this.pos.set(x, y ?? this.groundAt(x, z, 0), z)
    this.heading = heading
    this.speed = 0
    this.vel.set(0, 0, 0)
  }

  groundAt(x, z, fromY) {
    const deck = this.city.deckAt(x, z, fromY, this.mode === 'drive' ? 1.2 : 1.0)
    return deck ?? 0
  }

  /** Try to move to (nx, nz); slides along walls, refuses water unless a bridge deck is there. */
  _move(nx, nz, radius) {
    const p = this.pos
    const deck = this.city.deckAt(nx, nz, p.y, 1.2)
    const onBridge = deck !== null && deck > 2.5
    let x = nx, z = nz, hit = false
    if (!onBridge) {
      const r = this.city.resolveCircle(nx, nz, radius)
      x = r.x; z = r.z; hit = r.hit
    }
    const blocked = (tx, tz) => deck === null && this.city.deckAt(tx, tz, p.y, 1.2) === null && this.city.isWater(tx, tz)
    if (blocked(x, z)) {
      if (!blocked(x, p.z)) z = p.z
      else if (!blocked(p.x, z)) x = p.x
      else { x = p.x; z = p.z }
      hit = true
    }
    p.x = x; p.z = z
    const g = this.groundAt(x, z, p.y)
    p.y = g > p.y ? g : Math.max(g, p.y - 9.8 * 0.016 * 3)
    return hit
  }

  update(dt, input, rig) {
    const m = input ? input.move() : { x: 0, y: 0, run: false }
    const { fx, fz, rx, rz } = rig.basis()
    this.moving = false

    if (this.mode === 'walk') {
      const run = m.run
      const target = (run ? 8.5 : 4.4)
      const wx = (fx * m.y + rx * m.x) * target, wz = (fz * m.y + rz * m.x) * target
      this.vel.x += (wx - this.vel.x) * Math.min(1, dt * 10)
      this.vel.z += (wz - this.vel.z) * Math.min(1, dt * 10)
      const sp = Math.hypot(this.vel.x, this.vel.z)
      if (sp > 0.15) {
        this._move(this.pos.x + this.vel.x * dt, this.pos.z + this.vel.z * dt, 0.4)
        this.heading += wrapAngle(Math.atan2(this.vel.x, this.vel.z) - this.heading) * Math.min(1, dt * 12)
        this.moving = true
      }
      this.phase += dt * sp * 1.75
      this.idle = (this.idle || 0) + dt
      this._animateWalk(sp)
      this.avatar.position.set(this.pos.x, this.pos.y, this.pos.z)
      this.avatar.rotation.y = this.heading
    } else if (this.mode === 'drive') {
      const throttle = m.y, steer = m.x
      const accel = throttle * this.speed < 0 ? 18 : 9
      this.speed += throttle * accel * dt
      if (!throttle) this.speed *= Math.exp(-0.7 * dt)
      this.speed = clamp(this.speed, -7, m.run ? 34 : 25)
      const grip = clamp(Math.abs(this.speed) / 7, 0, 1) * Math.sign(this.speed)
      this.heading -= steer * 1.5 * grip * dt
      const nx = this.pos.x + Math.sin(this.heading) * this.speed * dt, nz = this.pos.z + Math.cos(this.heading) * this.speed * dt
      if (Math.abs(this.speed) > 0.05 && this._move(nx, nz, 1.3)) this.speed *= 0.45
      this.moving = Math.abs(this.speed) > 1
      this.danfo.position.copy(this.pos)
      this.danfo.rotation.set(0, this.heading, 0)
      // pitch on bridge ramps
      const front = this.groundAt(this.pos.x + Math.sin(this.heading) * 2, this.pos.z + Math.cos(this.heading) * 2, this.pos.y)
      const back = this.groundAt(this.pos.x - Math.sin(this.heading) * 2, this.pos.z - Math.cos(this.heading) * 2, this.pos.y)
      this.danfo.rotation.x = -Math.atan2(front - back, 4)
    } else if (this.mode === 'drone') {
      const boost = m.run ? 3 : 1
      const base = (22 + this.pos.y * 0.25) * boost
      const vy = input ? input.vertical() : 0
      const wx = (fx * m.y + rx * m.x) * base, wz = (fz * m.y + rz * m.x) * base
      this.vel.x += (wx - this.vel.x) * Math.min(1, dt * 4)
      this.vel.z += (wz - this.vel.z) * Math.min(1, dt * 4)
      this.vel.y += (vy * base * 0.7 - this.vel.y) * Math.min(1, dt * 4)
      this.pos.addScaledVector(this.vel, dt)
      const b = this.city.bounds
      this.pos.x = clamp(this.pos.x, b.minX, b.maxX)
      this.pos.z = clamp(this.pos.z, b.minZ, b.maxZ)
      this.pos.y = clamp(this.pos.y, 4, 2500)
      this.heading = rig.yaw + Math.PI
      this.moving = this.vel.lengthSq() > 1
      // bank into the turn and nose down into forward flight
      const fwd = this.vel.x * Math.sin(this.heading) + this.vel.z * Math.cos(this.heading)
      const side = this.vel.x * Math.cos(this.heading) - this.vel.z * Math.sin(this.heading)
      const k = 1 - Math.exp(-6 * dt)
      this.droneTilt.rotation.x += (clamp(fwd / base, -1, 1) * 0.28 - this.droneTilt.rotation.x) * k
      this.droneTilt.rotation.z += (-clamp(side / base, -1, 1) * 0.3 - this.droneTilt.rotation.z) * k
      this.drone.position.set(this.pos.x, this.pos.y - 1.2, this.pos.z)
      this.drone.rotation.y = this.heading
      for (const r of this.rotors) r.rotation.y += dt * 55
    }
  }

  /** Two-bone walk / run cycle: knees bend on the swing, arms counter-swing, body bobs and leans. */
  _animateWalk(sp) {
    const L = this.limbs, ph = this.phase
    const k = Math.min(1, sp / 4.4), run = clamp((sp - 5) / 3.5, 0, 1)
    const A = (0.45 + run * 0.35) * k
    const s = Math.sin(ph), c = Math.cos(ph)
    L.thighL.rotation.x = -s * A
    L.thighR.rotation.x = s * A
    L.shinL.rotation.x = (Math.max(0, c) * (0.7 + run * 0.6) + 0.04) * k
    L.shinR.rotation.x = (Math.max(0, -c) * (0.7 + run * 0.6) + 0.04) * k
    L.armL.rotation.x = s * A * 0.9
    L.armR.rotation.x = -s * A * 0.9
    L.foreL.rotation.x = -0.15 - (Math.max(0, -s) * 0.5 + run * 0.6) * k
    L.foreR.rotation.x = -0.15 - (Math.max(0, s) * 0.5 + run * 0.6) * k
    const breathe = Math.sin(this.idle * 2.2) * 0.012 * (1 - k)
    this.body.position.y = (Math.abs(c) - 0.6) * 0.05 * k + breathe
    this.body.rotation.x = (0.04 + run * 0.14) * k
    this.body.rotation.y = s * 0.08 * k
    L.head.rotation.y = -s * 0.06 * k
    L.armL.rotation.z = -0.08 - (1 - k) * Math.sin(this.idle * 1.1) * 0.02
    L.armR.rotation.z = 0.08 + (1 - k) * Math.sin(this.idle * 1.1) * 0.02
  }

  /** Eye position for first-person drone view. */
  eye() { return this.pos }

  dispose() {
    this.avatar.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose() } })
    this.danfo.geometry.dispose(); this.danfo.material.dispose()
    this.drone.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose() } })
  }
}
