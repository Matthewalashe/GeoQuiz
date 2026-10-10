import * as THREE from 'three'
import { worldStore } from '../store.js'
import { formatDistance } from '../engine/geo.js'
import { LANDMARKS } from './landmarks.js'
import { RoundMode } from './roundModes.js'
import { flyingCarGeometry, birdGeometry, modelMaterial } from '../engine/models.js'
import { payCoins } from './rewards.js'
import { toast } from '../store.js'
import { placeInfo, PHOTO_LANDMARKS } from './places.js'
import { shuffle } from './common.js'
import { sfx } from './rewards.js'

const ORBIT = { theatre: 190, tbs: 260, stadium: 380, arena: 210, cathedral: 110, mosque: 120, linkbridge: 230, makoko: 280, fountain: 70, canopy: 160 }

// ─── Building Hunter ──────────────────────────────────────
/** The camera circles a landmark (no labels). Name it before the timer runs out. */
export class BuildingHunterMode extends RoundMode {
  hintCost = 150

  constructor(engine) {
    super(engine, { kind: 'hunter', title: 'Building Hunter', rounds: 6, maxPerRound: 1000, pointsPerCoin: 12, gameType: 'wanda-world-hunter' })
  }

  start() {
    this.engine.setView('single')
    // landmarks with a distinctive model and real photos to use as hints
    const photo = new Set(PHOTO_LANDMARKS.map((l) => l.id))
    const pool = LANDMARKS.filter((l) => l.hunter)
    this.pool = shuffle([...pool.filter((l) => photo.has(l.id)), ...shuffle(pool.filter((l) => !photo.has(l.id)))]).slice(0, this.rounds)
    super.start()
  }

  setupRound(i) {
    const e = this.engine
    const lm = this.pool[i]
    this.lm = lm
    const it = e.landmarks.byId(lm.id)
    const center = new THREE.Vector3(it.x, Math.min(25, (lm.height || 20) * 0.35), it.z)
    const radius = ORBIT[lm.model] ?? 260
    const height = radius * 0.5
    // start from an angle where no taller building hides the landmark
    const start = Math.random() * Math.PI * 2
    let yaw = start, bestT = -1
    for (let k = 0; k < 12; k++) {
      const a = start + k * Math.PI / 6
      const cx = center.x + Math.sin(a) * radius, cz = center.z + Math.cos(a) * radius, cy = center.y + height
      const near = 0.25 // stop short of the landmark's own footprint
      const t = e.city.rayWalls(cx, cz, center.x + (cx - center.x) * near, center.z + (cz - center.z) * near, cy, center.y + height * near)
      if (t > bestT) { bestT = t; yaw = a }
      if (t >= 1) break
    }
    e.rig.setMode('orbit', { center, radius, height, speed: 0.12 })
    e.rig.yaw = yaw
    e.rig.flyTo(new THREE.Vector3(center.x + Math.sin(yaw) * radius, center.y + height, center.z + Math.cos(yaw) * radius), center, i === 0 ? 2.0 : 1.6)
    // options: the answer + three others (prefer the same district to keep it fair but tricky)
    const others = shuffle(LANDMARKS.filter((l) => l.id !== lm.id)).sort((a, b) => (b.district === lm.district) - (a.district === lm.district)).slice(0, 3)
    this.options = shuffle([lm, ...others]).map((l) => l.name)
    const hints = this.setHints(lm.id)
    this.publish({ phase: 'guess', prompt: 'Which Lagos landmark is this?', options: this.options, hints, penalty: 0, hintCost: this.hintCost, deadline: Date.now() + 25000 + 1600, duration: 25000 + 1600, chosen: null, result: null })
  }

  update(dt) {
    const r = worldStore.get().round
    if (r?.phase === 'guess' && Date.now() > r.deadline) this.answer(-1)
    this.engine.rig.update(dt, this.engine.input)
  }

  onKey(k) {
    const r = worldStore.get().round
    if (r?.phase === 'guess' && ['1', '2', '3', '4'].includes(k)) this.answer(Number(k) - 1)
    else if (r?.phase === 'reveal' && k === 'Enter') this.next()
  }

  answer(i) {
    const r = worldStore.get().round
    if (r?.phase !== 'guess') return
    const correct = i >= 0 && this.options[i] === this.lm.name
    const secondsLeft = Math.max(0, (r.deadline - Date.now()) / 1000)
    const points = correct ? Math.max(0, Math.round(500 + Math.min(20, secondsLeft) * 25) - this.penalty) : 0
    const info = placeInfo(this.engine, this.lm.id)
    this.recordPoints(points, `${this.lm.name} — ${correct ? 'correct' : 'missed'}`, info)
    correct ? sfx.correct() : sfx.wrong()
    const it = this.engine.landmarks.byId(this.lm.id)
    it.label.visible = true
    this.publish({ phase: 'reveal', chosen: i, answer: this.options.indexOf(this.lm.name), score: this.total, hints: this.hints.map((x) => ({ ...x, unlocked: true })), result: { points, penalty: this.penalty, where: this.lm.name, note: this.lm.blurb, correct, info } })
  }

  next() {
    const it = this.engine.landmarks.byId(this.lm.id)
    if (it) it.label.visible = false
    super.next()
  }
}

// ─── Flying car ───────────────────────────────────────────
const LEGS = 3
const CEILING = 250     // m — above this is restricted airspace (fines)
const PAD_RADIUS = 9    // m — touch down this close to the pad centre to complete a leg
const CRUISE = 26, BOOST = 40

/**
 * Pilot a flying car across Lagos: take off from a road, cruise high enough to clear towers
 * and telecom masts, dodge birds, land on the destination pad and step out. Battery and fuel
 * run down; collisions cost coins and damage the car — too much damage wrecks it.
 */
export class FlyoverMode extends RoundMode {
  constructor(engine) {
    super(engine, { kind: 'flyover', title: 'Flying Car', rounds: LEGS, maxPerRound: 2000, pointsPerCoin: 14, gameType: 'wanda-world-flyover' })
    this.pos = new THREE.Vector3()
    this.vel = new THREE.Vector3()
    this.eye = new THREE.Vector3()
  }

  start() {
    const e = this.engine
    e.setView('single')
    this.legs = shuffle(LANDMARKS.filter((l) => l.district !== 'Lagoon')).slice(0, LEGS)
    this.battery = 100; this.fuel = 100; this.damage = 0
    this._buildCar()
    this._buildBirds()
    // start on a road at least 2.5 km from the first destination
    const first = e.landmarks.byId(this.legs[0].id)
    let start = null
    for (let t = 0; t < 40 && !start; t++) {
      const p = e.city.randomRoadPoint(Math.random, { maxCls: 4, allowBridge: false })
      if (p && Math.hypot(p.x - first.x, p.z - first.z) > 2500) start = p
    }
    start = start || e.city.randomRoadPoint()
    this.pos.set(start.x, start.y || 0, start.z)
    e.player.setMode('walk')
    e.player.setVisible(false)
    e.rig.setMode('fly', { getEye: () => this.eye, pitch: -0.2, chase: 15 })
    e.rig.yaw = Math.atan2(-(first.x - start.x), -(first.z - start.z))
    super.start()
  }

  stop() {
    const e = this.engine
    for (const o of [this.car, this.pad, this.birds]) o?.removeFromParent()
    e.player.setMode('walk')
    e.player.setVisible(false)
    super.stop()
  }

  _buildCar() {
    if (this.car) { this.engine.scene.add(this.car); return }
    const g = flyingCarGeometry()
    const mat = modelMaterial({ roughness: 0.35, metalness: 0.2 })
    this.car = new THREE.Group()
    const body = new THREE.Mesh(g.body, mat)
    body.castShadow = true
    this.car.add(body)
    this.fans = g.fans.map(([x, y, z]) => { const m = new THREE.Mesh(g.fan, mat); m.position.set(x, y, z); this.car.add(m); return m })
    this.engine.scene.add(this.car)
    // landing pad: gold ring + soft column so it can be found from the air
    this.pad = new THREE.Group()
    const ring = new THREE.Mesh(new THREE.RingGeometry(PAD_RADIUS - 1.2, PAD_RADIUS, 40), new THREE.MeshBasicMaterial({ color: 0xf5c518, side: THREE.DoubleSide }))
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.3
    const disc = new THREE.Mesh(new THREE.CircleGeometry(PAD_RADIUS - 1.2, 40), new THREE.MeshBasicMaterial({ color: 0x0f1419, transparent: true, opacity: 0.55 }))
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.28
    const colGeo = new THREE.CylinderGeometry(2, 4, 160, 16, 1, true); colGeo.translate(0, 80, 0)
    const col = new THREE.Mesh(colGeo, new THREE.MeshBasicMaterial({ color: 0xf5c518, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }))
    this.pad.add(ring, disc, col)
    this.padCol = col
    this.engine.scene.add(this.pad)
  }

  _buildBirds() {
    if (this.birds) { this.engine.scene.add(this.birds); return }
    this.birds = new THREE.InstancedMesh(birdGeometry(), modelMaterial({ roughness: 0.9 }), 24)
    this.birds.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.birds.frustumCulled = false
    this.birdPos = Array.from({ length: 24 }, () => new THREE.Vector3())
    this.engine.scene.add(this.birds)
  }

  setupRound(i) {
    const e = this.engine
    this.target = e.landmarks.byId(this.legs[i].id)
    const st = this.target.station
    this.padPos = new THREE.Vector3(st.x, st.y || 0, st.z)
    this.pad.position.copy(this.padPos)
    this.legStart = performance.now()
    this.legFrom = this.pos.clone()
    this.grounded = true
    this.vel.set(0, 0, 0)
    this.crashCd = 0
    this.airspace = 0
    this.wrecked = false
    // flocks circle over the middle of the route
    const mid = this.legFrom.clone().lerp(this.padPos, 0.5)
    this.flocks = [0, 1, 2].map((k) => ({ cx: mid.x + (k - 1) * 600 + (Math.random() - 0.5) * 300, cz: mid.z + (Math.random() - 0.5) * 600, y: 45 + Math.random() * 60, r: 30 + Math.random() * 30, a: Math.random() * 6.28, sp: 0.25 + Math.random() * 0.2 }))
    this.publish({ phase: 'guess', prompt: `Fly to ${this.target.lm.name}`, hint: this.target.lm.blurb, flight: this._telemetry(), result: null })
    toast('Hold climb to take off — cruise between 60 m and 250 m', 'info')
  }

  _ground(x, z, y) {
    const deck = this.engine.city.deckAt(x, z, y, 600)
    return Math.max(0, deck ?? 0)
  }

  _telemetry(warning = null) {
    const p = this.pos, t = this.padPos || p
    const d = Math.hypot(t.x - p.x, t.z - p.z)
    const toT = Math.atan2(-(t.x - p.x), -(t.z - p.z))
    const rel = Math.atan2(Math.sin(toT - this.engine.rig.yaw), Math.cos(toT - this.engine.rig.yaw))
    return {
      alt: Math.round(p.y - this._ground(p.x, p.z, p.y)), speed: Math.round(Math.hypot(this.vel.x, this.vel.z) * 3.6),
      battery: Math.max(0, Math.round(this.battery)), fuel: Math.max(0, Math.round(this.fuel)), damage: Math.round(this.damage),
      dist: formatDistance(d), angle: Math.round(-rel * 180 / Math.PI), onCourse: Math.abs(rel) < 0.6 || d < 120,
      grounded: this.grounded, onPad: this.grounded && d < PAD_RADIUS, warning,
    }
  }

  update(dt) {
    const e = this.engine, r = worldStore.get().round
    const flying = r?.phase === 'guess'
    const inp = flying && !e.rig.flying ? e.input.flight() : { fwd: 0, side: 0, climb: 0, yaw: 0, boost: false }
    e.rig.yaw -= inp.yaw * 1.3 * dt
    if (flying) this._fly(dt, inp)
    // car + camera
    this.car.position.copy(this.pos)
    this.car.rotation.set(Math.max(-0.25, Math.min(0.25, -inp.fwd * 0.18)), e.rig.yaw + Math.PI, -inp.side * 0.2)
    const spin = this.grounded ? 8 : 60
    for (const fn of this.fans) fn.rotation.y += spin * dt
    this.eye.set(this.pos.x, this.pos.y + 1.6, this.pos.z)
    // the pad's light column guides you in from afar, then fades so it doesn't block the landing
    if (this.padPos) {
      const pd = Math.hypot(this.padPos.x - this.pos.x, this.padPos.z - this.pos.z)
      this.padCol.material.opacity = 0.2 * Math.min(1, Math.max(0, (pd - 25) / 120))
    }
    e.rig.update(dt, e.input)
    this._updateBirds(dt)
  }

  _fly(dt, inp) {
    const e = this.engine
    const yaw = e.rig.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw)
    const cruise = this.fuel <= 0 ? 8 : inp.boost ? BOOST : CRUISE
    let climb = inp.climb * 9
    if (this.battery <= 0) climb = Math.min(climb, -3) // flat battery: you're coming down
    if (this.pos.y > CEILING + 40) climb = Math.min(climb, 0)
    // landing assist: close to the ground the descent eases off (unless the battery is flat)
    const agl = this.pos.y - this._ground(this.pos.x, this.pos.z, this.pos.y)
    if (agl < 8 && this.battery > 0) climb = Math.max(climb, -3)
    const tvx = this.grounded && inp.climb <= 0 ? 0 : (fx * inp.fwd + rx * inp.side) * cruise
    const tvz = this.grounded && inp.climb <= 0 ? 0 : (fz * inp.fwd + rz * inp.side) * cruise
    const k = 1 - Math.exp(-1.6 * dt)
    this.vel.x += (tvx - this.vel.x) * k
    this.vel.z += (tvz - this.vel.z) * k
    this.vel.y += (climb - this.vel.y) * (1 - Math.exp(-3 * dt))
    const prev = this.pos.clone()
    const next = this.pos.clone().addScaledVector(this.vel, dt)
    const ground = this._ground(next.x, next.z, this.pos.y)
    this.crashCd -= dt
    let warning = null

    // touch-down / ground contact
    if (next.y <= ground + 0.05) {
      if (!this.grounded && this.vel.y < -6) this._crash('hard landing', -this.vel.y)
      next.y = ground
      this.grounded = true
      this.vel.y = Math.max(0, this.vel.y)
      this.vel.x *= 0.85; this.vel.z *= 0.85
    } else if (next.y > ground + 0.6) this.grounded = false

    // obstacles
    if (!this.grounded) {
      const wall = e.city.rayWalls(prev.x, prev.z, next.x, next.z, prev.y, next.y)
      if (wall < 1) { this._crash('building', Math.hypot(this.vel.x, this.vel.z)); next.copy(prev) }
      else if (e.masts.hit(next.x, next.y, next.z)) { this._crash('mast', Math.hypot(this.vel.x, this.vel.z)); next.copy(prev) }
      // birds
      for (let i = 0; i < this.birdPos.length; i++) {
        if (this.birdPos[i].distanceToSquared(next) < 6 && this.crashCd <= 0) { this._crash('bird', 6); break }
      }
    }
    if (next.y - ground < 2.5 && Math.hypot(this.vel.x, this.vel.z) + Math.abs(this.vel.y) > 1.5) {
      const hx = Math.sin(yaw + Math.PI), hz = Math.cos(yaw + Math.PI)
      const ped = e.ambient.hitPedestrian(next.x, next.z, hx, hz, 2, 1.6)
      if (ped && this.crashCd <= 0) { e.ambient.knockDown(ped, yaw); this._crash('pedestrian', 4) }
    }
    this.pos.copy(next)

    // energy
    const speedFrac = Math.hypot(this.vel.x, this.vel.z) / CRUISE
    if (!this.grounded) this.battery -= dt * (0.22 + 0.5 * Math.max(0, inp.climb))
    this.fuel -= dt * 0.5 * Math.min(1.6, speedFrac)

    // warnings, most urgent first
    const sp = Math.hypot(this.vel.x, this.vel.z)
    if (!this.grounded && sp > 3) {
      const dx = this.vel.x / sp, dz = this.vel.z / sp
      if (e.city.rayWalls(this.pos.x, this.pos.z, this.pos.x + dx * 50, this.pos.z + dz * 50, this.pos.y, this.pos.y) < 1) warning = 'Building ahead — climb!'
      else if (e.masts.ahead(this.pos.x, this.pos.y, this.pos.z, dx, dz)) warning = 'Mast ahead — climb or turn!'
    }
    if (!warning && this.pos.y > CEILING) {
      warning = 'Restricted airspace — descend below 250 m'
      this.airspace += dt
      if (this.airspace > 6) { this.airspace = 0; if (payCoins(100, 'restricted airspace fine')) toast('Fined 100 coins for restricted airspace', 'info') }
    } else this.airspace = Math.max(0, this.airspace - dt)
    if (!warning && this.battery < 20) warning = 'Low battery — land soon'
    if (!warning && this.fuel < 15) warning = 'Low fuel'

    // arrived?
    const d = Math.hypot(this.padPos.x - this.pos.x, this.padPos.z - this.pos.z)
    this._tTimer = (this._tTimer ?? 0) - dt
    if (this._tTimer <= 0 || warning !== this._lastWarn) {
      this._tTimer = 0.2
      this._lastWarn = warning
      this.publish({ flight: this._telemetry(warning) })
    }
    if (this.grounded && d < PAD_RADIUS && sp < 2 && !this.landedAt) {
      this.landedAt = performance.now()
      sfx.correct()
      this.publish({ flight: this._telemetry(), landed: true })
    }
    if (d > PAD_RADIUS) this.landedAt = null
  }

  _crash(kind, speed) {
    if (this.crashCd > 0) return
    this.crashCd = 1.2
    const dmg = kind === 'bird' ? 8 : kind === 'pedestrian' ? 10 : Math.min(60, 12 + speed * 2)
    const fine = kind === 'bird' ? 0 : kind === 'pedestrian' ? 600 : Math.round(Math.min(350, 80 + speed * 10))
    this.damage = Math.min(100, this.damage + dmg)
    this.vel.multiplyScalar(-0.3)
    sfx.wrong()
    // you pay what you can (the balance never goes negative)
    const pay = Math.min(fine, Math.max(0, worldStore.get().balance))
    if (pay) payCoins(pay, `flying car — ${kind}`)
    const what = { building: 'You hit a building!', mast: 'You clipped a telecom mast!', bird: 'Bird strike!', pedestrian: 'You hit someone while landing!', 'hard landing': 'Hard landing!' }[kind]
    toast(`${what}${pay ? ` −${pay} coins` : ''}`, 'info')
    if (this.damage >= 100) this._wreck()
  }

  _wreck() {
    if (this.wrecked) return
    this.wrecked = true
    const t = this.target
    this.recordPoints(0, `${t.lm.name} — wrecked`, placeInfo(this.engine, t.lm.id))
    // the car is towed and patched up for the next leg
    const road = this.engine.city.nearestRoadPoint(this.pos.x, this.pos.z, 5, 800)
    if (road) this.pos.set(road.x, road.y || 0, road.z)
    this.damage = 40
    this.publish({ phase: 'reveal', score: this.total, result: { points: 0, where: t.lm.name, note: 'The car was wrecked — towed and patched up for the next leg', correct: false, info: placeInfo(this.engine, t.lm.id) } })
  }

  /** Step out on the pad: completes the leg. */
  getOut() {
    const r = worldStore.get().round
    if (r?.phase !== 'guess' || !this.landedAt) return
    const t = this.target, e = this.engine
    const elapsed = (this.landedAt - this.legStart) / 1000
    const straight = Math.hypot(t.x - this.legFrom.x, t.z - this.legFrom.z)
    const ideal = straight / 30 + 25
    const d = Math.hypot(this.padPos.x - this.pos.x, this.padPos.z - this.pos.z)
    const points = Math.max(0, Math.round(1300 * Math.min(1, ideal / Math.max(1, elapsed)) + 400 * (1 - d / PAD_RADIUS) + this.battery * 3 - this.damage * 6))
    const info = placeInfo(e, t.lm.id)
    this.recordPoints(points, `${t.lm.name} — landed in ${elapsed.toFixed(0)} s`, info)
    // the pilot climbs out next to the car
    e.player.setMode('walk')
    e.player.teleport(this.pos.x + Math.cos(e.rig.yaw) * 2.6, this.pos.z - Math.sin(e.rig.yaw) * 2.6, e.rig.yaw + Math.PI, this.pos.y)
    e.player.setVisible(true)
    this.battery = Math.min(100, this.battery + 35); this.fuel = Math.min(100, this.fuel + 40)
    sfx.celebrate()
    this.publish({ phase: 'reveal', landed: false, score: this.total, result: { points, where: t.lm.name, note: `Landed in ${elapsed.toFixed(1)} s · ${Math.round(d)} m from the pad centre · refuelled`, correct: true, info } })
  }

  next() {
    this.engine.player.setVisible(false)
    this.landedAt = null
    super.next()
  }

  _updateBirds(dt) {
    if (!this.flocks) return
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0)
    const now = performance.now() / 1000
    let i = 0
    for (const fl of this.flocks) {
      fl.a += fl.sp * dt
      for (let k = 0; k < 8; k++, i++) {
        const a = fl.a + k * 0.18, rr = fl.r + (k % 3) * 4
        const p = this.birdPos[i].set(fl.cx + Math.cos(a) * rr, fl.y + Math.sin(now * 2 + k) * 2 + (k % 2) * 3, fl.cz + Math.sin(a) * rr)
        q.setFromAxisAngle(up, -a)
        s.set(1.6, 1.6 * (0.6 + 0.4 * Math.abs(Math.sin(now * 9 + k))), 1.6)
        this.birds.setMatrixAt(i, m.compose(p, q, s))
      }
    }
    this.birds.instanceMatrix.needsUpdate = true
  }
}
