import * as THREE from 'three'
import { worldStore } from '../store.js'
import { formatDistance } from '../engine/geo.js'
import { LANDMARKS } from './landmarks.js'
import { RoundMode } from './roundModes.js'
import { shuffle } from './common.js'
import { sfx } from './rewards.js'

const ORBIT = { theatre: 190, tbs: 260, stadium: 380, arena: 210, cathedral: 110, mosque: 120, linkbridge: 230, makoko: 280, fountain: 70, canopy: 160 }

// ─── Building Hunter ──────────────────────────────────────
/** The camera circles a landmark (no labels). Name it before the timer runs out. */
export class BuildingHunterMode extends RoundMode {
  constructor(engine) {
    super(engine, { kind: 'hunter', title: 'Building Hunter', rounds: 6, maxPerRound: 1000, nairaPerPoints: 120, gameType: 'wanda-world-hunter' })
  }

  start() {
    this.engine.setView('single')
    this.pool = shuffle(LANDMARKS.filter((l) => l.hunter)).slice(0, this.rounds)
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
    this.publish({ phase: 'guess', prompt: 'Which Lagos landmark is this?', options: this.options, deadline: Date.now() + 20000 + 1600, duration: 20000 + 1600, chosen: null, result: null })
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
    const points = correct ? Math.round(500 + Math.min(20, secondsLeft) * 25) : 0
    this.recordPoints(points, `${this.lm.name} — ${correct ? 'correct' : 'missed'}`)
    correct ? sfx.correct() : sfx.wrong()
    const it = this.engine.landmarks.byId(this.lm.id)
    it.label.visible = true
    this.publish({ phase: 'reveal', chosen: i, answer: this.options.indexOf(this.lm.name), score: this.total, result: { points, where: this.lm.name, note: this.lm.blurb, correct } })
  }

  next() {
    const it = this.engine.landmarks.byId(this.lm.id)
    if (it) it.label.visible = false
    super.next()
  }
}

// ─── Flyover Challenge ────────────────────────────────────
const LEGS = 3
const ARRIVE_RADIUS = 140
const HINT_AFTER = 12

/** Pilot a drone across Lagos to three named landmarks as fast as you can. */
export class FlyoverMode extends RoundMode {
  constructor(engine) {
    super(engine, { kind: 'flyover', title: 'Flyover Challenge', rounds: LEGS, maxPerRound: 1500, nairaPerPoints: 110, gameType: 'wanda-world-flyover' })
  }

  start() {
    const e = this.engine
    e.setView('single')
    this.legs = shuffle(LANDMARKS.filter((l) => l.district !== 'Lagoon')).slice(0, LEGS)
    // launch from a random spot at least 2.5 km from the first target
    const first = e.landmarks.byId(this.legs[0].id)
    let sx = first.x + 3000, sz = first.z
    for (let t = 0; t < 30; t++) {
      const p = e.city.randomRoadPoint()
      if (p && Math.hypot(p.x - first.x, p.z - first.z) > 2500) { sx = p.x; sz = p.z; break }
    }
    e.player.setMode('walk')
    e.player.teleport(sx, sz, 0)
    e.player.setMode('drone')
    e.player.pos.y = 140
    e.player.setVisible(false)
    e.rig.setMode('fly', { getEye: () => e.player.pos, pitch: -0.2, chase: 10 })
    e.rig.yaw = Math.atan2(-(first.x - sx), -(first.z - sz)) + (Math.random() - 0.5) * 2
    super.start()
  }

  stop() {
    const e = this.engine
    e.player.setMode('walk')
    e.landmarks.setBeaconsVisible(false)
    super.stop()
  }

  setupRound(i) {
    this.target = this.engine.landmarks.byId(this.legs[i].id)
    this.legStart = performance.now()
    this.legFrom = this.engine.player.pos.clone()
    this.engine.landmarks.setBeaconsVisible(false)
    this.hinted = false
    this.publish({ phase: 'guess', prompt: `Fly to ${this.target.lm.name}`, hint: this.target.lm.blurb, startedAt: Date.now(), compass: null, result: null })
  }

  update(dt) {
    const e = this.engine, r = worldStore.get().round
    const flying = r?.phase === 'guess'
    e.player.update(dt, flying ? e.input : null, e.rig)
    e.rig.update(dt, e.input)
    if (!flying || !this.target) return
    const p = e.player.pos, t = this.target
    const d = Math.hypot(t.x - p.x, t.z - p.z)
    const elapsed = (performance.now() - this.legStart) / 1000
    if (elapsed > HINT_AFTER) {
      if (!this.hinted) {
        this.hinted = true
        t.beacon.visible = true
        t.label.visible = true
      }
      // compass: angle of target relative to camera forward (0 = straight ahead), updated ~5x/s
      this._cTimer = (this._cTimer ?? 0) - dt
      if (this._cTimer <= 0) {
        this._cTimer = 0.2
        const toT = Math.atan2(-(t.x - p.x), -(t.z - p.z))
        const rel = Math.atan2(Math.sin(toT - e.rig.yaw), Math.cos(toT - e.rig.yaw))
        this.publish({ compass: { angle: Math.round(-rel * 180 / Math.PI), dist: formatDistance(d) } })
      }
    }
    if (d < ARRIVE_RADIUS && p.y < 350) this.arrive(elapsed)
  }

  arrive(elapsed) {
    const t = this.target
    const straight = Math.hypot(t.x - this.legFrom.x, t.z - this.legFrom.z)
    const ideal = straight / 45 // seconds at a brisk drone speed
    const points = Math.round(Math.min(1500, 1500 * Math.min(1, (ideal + 8) / Math.max(1, elapsed))))
    this.recordPoints(points, `${t.lm.name} — ${elapsed.toFixed(0)} s`)
    sfx.correct()
    t.label.visible = false
    this.publish({ phase: 'reveal', compass: null, score: this.total, result: { points, where: t.lm.name, note: `Reached in ${elapsed.toFixed(1)} s`, correct: true } })
  }
}
