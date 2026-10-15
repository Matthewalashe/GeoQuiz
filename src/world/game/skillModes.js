import * as THREE from 'three'
import { worldStore } from '../store.js'
import { LANDMARKS } from './landmarks.js'
import { RoundMode } from './roundModes.js'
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
    this.recordPoints(points, `${this.lm.name}: ${correct ? 'correct' : 'missed'}`, info)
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
