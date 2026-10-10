import * as THREE from 'three'
import { coinGeometry, modelMaterial } from './models.js'

/** Spinning coin pickups scattered on streets around the player. */
export class Coins {
  constructor(scene, city, max = 36) {
    this.city = city
    this.max = max
    this.mesh = new THREE.InstancedMesh(coinGeometry(), modelMaterial({ emissive: 0x8a6400, emissiveIntensity: 0.6, metalness: 0.6, roughness: 0.3 }), max)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    scene.add(this.mesh)
    this.coins = []
    this.time = 0
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(1, 1, 1); this._up = new THREE.Vector3(0, 1, 0)
    this.mesh.count = 0
  }

  setVisible(v) { this.mesh.visible = v }
  clear() { this.coins = []; this.mesh.count = 0 }

  /** Keep the field topped up near `center`; drop coins that drifted far away. Returns nothing. */
  replenish(center, radius = 260) {
    this.coins = this.coins.filter((c) => Math.hypot(c.x - center.x, c.z - center.z) < radius * 1.6)
    let guard = 0
    while (this.coins.length < this.max && guard++ < this.max * 2) {
      const p = this.city.randomRoadPoint(Math.random, { maxCls: 5, near: center, radius, allowBridge: false })
      if (!p || Math.hypot(p.x - center.x, p.z - center.z) < 25) continue
      this.coins.push({ x: p.x, y: p.y + 1.3, z: p.z, phase: Math.random() * 6 })
    }
  }

  /** Returns how many coins were collected this frame. */
  update(dt, player, pickupRadius = 2.4) {
    this.time += dt
    let picked = 0
    this.coins = this.coins.filter((c) => {
      const hit = Math.hypot(c.x - player.x, c.z - player.z) < pickupRadius && Math.abs(c.y - 1.3 - player.y) < 3
      if (hit) picked++
      return !hit
    })
    this.coins.forEach((c, i) => {
      this._p.set(c.x, c.y + Math.sin(this.time * 2.5 + c.phase) * 0.25, c.z)
      this._q.setFromAxisAngle(this._up, this.time * 2.2 + c.phase)
      this.mesh.setMatrixAt(i, this._m.compose(this._p, this._q, this._s))
    })
    this.mesh.count = this.coins.length
    this.mesh.instanceMatrix.needsUpdate = true
    return picked
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose() }
}

/** Render layer for pins/arcs; the street-view camera can opt out of it. */
export const MARKER_LAYER = 1

/** Guess / answer pins and the arc between them. Pins keep a readable size at any zoom. */
export class Markers {
  constructor(scene) {
    this.scene = scene
    this.group = new THREE.Group()
    scene.add(this.group)
    this.pins = []
    const head = new THREE.SphereGeometry(1, 16, 12)
    head.translate(0, 3.2, 0)
    const tip = new THREE.ConeGeometry(0.55, 2.4, 12)
    tip.rotateX(Math.PI)
    tip.translate(0, 1.2, 0)
    this.pinGeos = [head, tip]
    this.arc = null
    this.ring = null
  }

  addPin(pos, color) {
    const g = new THREE.Group()
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, roughness: 0.4 })
    for (const geo of this.pinGeos) g.add(new THREE.Mesh(geo, mat))
    g.traverse((o) => o.layers.set(MARKER_LAYER))
    g.position.copy(pos)
    this.group.add(g)
    this.pins.push(g)
    return g
  }

  setArc(a, b, color = 0xffffff) {
    this.clearArc()
    const dist = a.distanceTo(b)
    const mid = a.clone().add(b).multiplyScalar(0.5)
    mid.y += Math.min(800, dist * 0.2 + 20)
    const curve = new THREE.QuadraticBezierCurve3(a.clone().setY(a.y + 1), mid, b.clone().setY(b.y + 1))
    this.arcCurve = curve
    this.arcRadius = Math.max(1.2, dist * 0.004)
    this.arc = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, this.arcRadius, 6, false), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 }))
    this.arc.layers.set(MARKER_LAYER)
    this.group.add(this.arc)
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, depthWrite: false }))
    this.ring.position.copy(b).setY(b.y + 0.5)
    this.ring.layers.set(MARKER_LAYER)
    this.group.add(this.ring)
    this.ringT = 0
  }

  clearArc() {
    for (const o of [this.arc, this.ring]) if (o) { this.group.remove(o); o.geometry.dispose(); o.material.dispose() }
    this.arc = null; this.ring = null
  }

  clear() {
    this.clearArc()
    for (const p of this.pins) { this.group.remove(p); p.children[0].material.dispose() }
    this.pins = []
  }

  update(dt, camera) {
    for (const p of this.pins) {
      const s = Math.max(1, camera.position.distanceTo(p.position) * 0.012)
      p.scale.setScalar(s)
    }
    if (this.ring) {
      this.ringT = (this.ringT + dt * 0.6) % 1
      const s = 10 + this.ringT * Math.max(60, camera.position.distanceTo(this.ring.position) * 0.06)
      this.ring.scale.setScalar(s)
      this.ring.material.opacity = 1 - this.ringT
    }
  }

  dispose() { this.clear(); this.pinGeos.forEach((g) => g.dispose()); this.scene.remove(this.group) }
}
