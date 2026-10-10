import * as THREE from 'three'
import { worldStore } from '../store.js'
import { formatDistance, bearingLabel } from '../engine/geo.js'
import { LANDMARKS } from './landmarks.js'
import { shuffle, distanceScore, landmarkWorld, nearestPlaceName, framePoints, districtOf } from './common.js'
import { awardNaira, xp, submitScore, sfx, refreshBalance } from './rewards.js'

const OVERVIEW = { target: new THREE.Vector3(-2800, 0, 300), distance: 11000, pitch: 1.25, yaw: 0 }

/**
 * Shared flow for round-based modes: N rounds → results with e-Naira payout.
 * Subclasses implement `setupRound(i)` and set `this.roundState` via `publish`.
 */
class RoundMode {
  constructor(engine, { kind, title, rounds, maxPerRound, nairaPerPoints, gameType }) {
    this.engine = engine
    Object.assign(this, { kind, title, rounds, maxPerRound, nairaPerPoints, gameType })
    this.index = 0
    this.total = 0
    this.history = []
  }

  start() {
    const e = this.engine
    e.player.setVisible(false)
    e.coins.setVisible(false)
    e.landmarks.setLabelsVisible(false)
    e.landmarks.setBeaconsVisible(false)
    worldStore.set({ results: null })
    refreshBalance()
    this.index = 0; this.total = 0; this.history = []
    this.setupRound(0)
  }

  stop() {
    this.engine.markers.clear()
    this.engine.setView('single')
    worldStore.set({ round: null })
  }

  publish(patch) {
    const prev = worldStore.get().round
    worldStore.set({ round: { kind: this.kind, title: this.title, index: this.index, total: this.rounds, score: this.total, ...(prev?.kind === this.kind && prev.index === this.index ? prev : {}), ...patch } })
  }

  recordPoints(points, line) {
    this.total += points
    this.history.push({ points, line })
  }

  next() {
    if (this.index + 1 < this.rounds) {
      this.index++
      this.engine.markers.clear()
      this.setupRound(this.index)
    } else this.finish()
  }

  finish() {
    const max = this.rounds * this.maxPerRound
    const naira = Math.min(60, Math.floor(this.total / this.nairaPerPoints))
    awardNaira(naira, this.title)
    const ratio = this.total / max
    const x = xp(ratio > 0.5 ? 'GAME_WIN' : 'COMPLETE_GAME')
    if (ratio > 0.9) sfx.celebrate()
    submitScore(this.gameType, this.total, max, this.rounds)
    worldStore.set({ round: null, results: { kind: this.kind, title: this.title, score: this.total, max, naira, xp: x?.xpAdded ?? 0, lines: this.history } })
  }
}

// ─── Street Detective ─────────────────────────────────────
/**
 * You are dropped somewhere on a real Lagos street. Look around (and walk a little),
 * then pin where you think you are on the aerial map.
 */
export class StreetDetectiveMode extends RoundMode {
  constructor(engine) {
    super(engine, { kind: 'detective', title: 'Street Detective', rounds: 5, maxPerRound: 5000, nairaPerPoints: 400, gameType: 'wanda-world-detective' })
    this.eye = new THREE.Vector3()
    this.origin = new THREE.Vector3()
  }

  start() {
    this.engine.setView('split')
    this.engine.setMobileSplit('street')
    worldStore.set({ splitView: 'street' })
    super.start()
  }

  _pickLocation() {
    const city = this.engine.city
    for (let tries = 0; tries < 80; tries++) {
      let p
      if (Math.random() < 0.45) {
        const lm = LANDMARKS[Math.floor(Math.random() * LANDMARKS.length)]
        const c = landmarkWorld(lm)
        p = city.randomRoadPoint(Math.random, { maxCls: 5, near: c, radius: 220 })
      } else {
        p = city.randomRoadPoint(Math.random, { maxCls: 4 })
      }
      if (!p) continue
      const street = city.nearestStreet(p.x, p.z)
      if (!street) continue
      if (this.history.some((h) => h.at && Math.hypot(h.at.x - p.x, h.at.z - p.z) < 1500)) continue
      return { ...p, street }
    }
    return { ...city.randomRoadPoint(), street: null }
  }

  setupRound() {
    const e = this.engine
    const loc = this._pickLocation()
    this.truth = new THREE.Vector3(loc.x, loc.y, loc.z)
    this.street = loc.street
    this.guessPoint = null
    this.origin.set(loc.x, loc.y + 1.7, loc.z)
    this.eye.copy(this.origin)
    e.rig.setMode('street', { getEye: () => this.eye, yaw: loc.heading + Math.PI + (Math.random() - 0.5) * 1.5, pitch: 0.05 })
    e.mapRig.setMode('map', { ...OVERVIEW, target: OVERVIEW.target.clone(), minDist: 300, maxDist: 16000 })
    e.mapCamera.position.copy(e.mapRig.mapPose(OVERVIEW.target, OVERVIEW.distance, OVERVIEW.pitch, OVERVIEW.yaw).pos)
    if (worldStore.get().splitView === 'map') { worldStore.set({ splitView: 'street' }); e.setMobileSplit('street') }
    this.publish({ phase: 'guess', prompt: 'Where in Lagos are you? Look around, then pin it on the map.', canGuess: false, deadline: Date.now() + 120000, duration: 120000, result: null })
  }

  update(dt) {
    const e = this.engine, r = worldStore.get().round
    // short walks are allowed (within 150 m of the start), like stepping down the street
    if (r?.phase === 'guess') {
      const m = e.input.move()
      if (m.x || m.y) {
        const { fx, fz, rx, rz } = e.rig.basis()
        const sp = (m.run ? 9 : 4.5) * dt
        let nx = this.eye.x + (fx * m.y + rx * m.x) * sp, nz = this.eye.z + (fz * m.y + rz * m.x) * sp
        const res = e.city.resolveCircle(nx, nz, 0.5)
        nx = res.x; nz = res.z
        if (!e.city.isWater(nx, nz) && Math.hypot(nx - this.origin.x, nz - this.origin.z) < 150) { this.eye.x = nx; this.eye.z = nz }
      }
      if (r.deadline && Date.now() > r.deadline) this.guess(true)
    }
    e.rig.update(dt, e.input)
    e.mapRig.update(dt, e.input)
  }

  onTap(ev) {
    const r = worldStore.get().round
    if (r?.phase !== 'guess') return
    const pick = this.engine.pickGround(ev.x, ev.y)
    if (!pick || pick.view !== 'map') return
    this.engine.markers.clear()
    this.engine.markers.addPin(pick.point, 0xef4444)
    this.guessPoint = pick.point.clone()
    sfx.tick()
    this.publish({ canGuess: true })
  }

  onKey(k) {
    const r = worldStore.get().round
    if (k === 'Enter' || k === ' ') { if (r?.phase === 'guess' && r.canGuess) this.guess(); else if (r?.phase === 'reveal') this.next() }
  }

  guess(timeout = false) {
    const e = this.engine
    const d = this.guessPoint ? Math.hypot(this.guessPoint.x - this.truth.x, this.guessPoint.z - this.truth.z) : Infinity
    const points = Number.isFinite(d) ? distanceScore(d, 900) : 0
    const place = nearestPlaceName(e.city, this.truth.x, this.truth.z) || districtOf(this.truth.x, this.truth.z)
    const where = this.street ? `${this.street}, ${place}` : place
    this.recordPoints(points, `${where} — ${Number.isFinite(d) ? formatDistance(d) + ' off' : 'no guess'}`)
    this.history[this.history.length - 1].at = this.truth.clone()
    e.markers.addPin(this.truth, 0x22c55e)
    if (this.guessPoint) e.markers.setArc(this.guessPoint, this.truth)
    const frame = this.guessPoint ? framePoints(this.guessPoint, this.truth) : { target: this.truth.clone(), distance: 900 }
    const pose = e.mapRig.mapPose(frame.target, frame.distance, 1.1, 0)
    e.mapRig.setMode('map', { target: frame.target, distance: frame.distance, pitch: 1.1, yaw: 0, minDist: 300, maxDist: 16000 })
    e.mapRig.flyTo(pose.pos, frame.target, 1.4)
    if (points > 3500) sfx.correct(); else if (points < 800) sfx.wrong()
    worldStore.set({ splitView: 'map' }); e.setMobileSplit('map')
    this.publish({ phase: 'reveal', canGuess: false, deadline: null, score: this.total, result: { points, distance: Number.isFinite(d) ? formatDistance(d) : null, where, timeout } })
  }
}

// ─── Pin Drop 3D ──────────────────────────────────────────
const POI_LABEL = { stadium: 'Stadium', hospital: 'Hospital', college: 'Campus', museum: 'Museum', theatre: 'Theatre', cinema: 'Cinema', grocery: 'Market', place_of_worship: 'Place of worship', lodging: 'Hotel', shop: 'Mall', ferry_terminal: 'Jetty', railway: 'Rail station', bus: 'Bus terminal', park: 'Park', golf: 'Golf club', toll_booth: 'Toll gate' }

export class PinDropMode extends RoundMode {
  constructor(engine) {
    super(engine, { kind: 'pindrop', title: 'Pin Drop 3D', rounds: 5, maxPerRound: 5000, nairaPerPoints: 450, gameType: 'wanda-world-pindrop' })
  }

  start() {
    // only notable, unambiguous places: skip chains/acronyms, clinics and names used more than once
    const all = this.engine.city.meta.pois
    const count = new Map()
    for (const p of all) count.set(p.name, (count.get(p.name) || 0) + 1)
    const NOTABLE = new Set(['stadium', 'museum', 'theatre', 'cinema', 'grocery', 'shop', 'ferry_terminal', 'railway', 'bus', 'golf', 'college', 'park', 'toll_booth'])
    const pois = all.filter((p) => NOTABLE.has(p.cls) && count.get(p.name) === 1 && p.name.length >= 6 && p.name.length < 40 &&
      !/^[A-Z0-9 .&-]+$/.test(p.name) && !/health|clinic|phc|school|nursery|church|mosque|boutique|checkpoint|^sports complex$/i.test(p.name))
    const lms = shuffle(LANDMARKS).slice(0, 3).map((l) => ({ name: l.name, hint: l.blurb, pos: landmarkWorld(l) }))
    const extra = shuffle(pois).slice(0, 2).map((p) => {
      const w = landmarkWorld(p)
      return { name: p.name, hint: POI_LABEL[p.cls], pos: w }
    })
    this.targets = shuffle([...lms, ...extra])
    this.engine.setView('single')
    super.start()
  }

  setupRound(i) {
    const e = this.engine
    this.target = this.targets[i]
    this.guessPoint = null
    const pose = e.rig.mapPose(OVERVIEW.target, 9000, 1.15, 0)
    e.rig.setMode('map', { target: OVERVIEW.target.clone(), distance: 9000, pitch: 1.15, yaw: 0, minDist: 250, maxDist: 16000, keyboard: true })
    e.rig.flyTo(pose.pos, OVERVIEW.target, i === 0 ? 1.8 : 1.2)
    e.input.dragMode = 'pan'
    this.publish({ phase: 'guess', prompt: `Where is ${this.target.name}?`, hint: this.target.hint, canGuess: false, deadline: Date.now() + 60000, duration: 60000, result: null })
  }

  stop() { this.engine.input.dragMode = 'look'; super.stop() }

  update(dt) {
    const r = worldStore.get().round
    if (r?.phase === 'guess' && r.deadline && Date.now() > r.deadline) this.guess(true)
    this.engine.rig.update(dt, this.engine.input)
  }

  onTap(ev) {
    const r = worldStore.get().round
    if (r?.phase !== 'guess') return
    const pick = this.engine.pickGround(ev.x, ev.y)
    if (!pick) return
    this.engine.markers.clear()
    this.engine.markers.addPin(pick.point, 0xef4444)
    this.guessPoint = pick.point.clone()
    sfx.tick()
    this.publish({ canGuess: true })
  }

  onKey(k) {
    const r = worldStore.get().round
    if (k === 'Enter') { if (r?.phase === 'guess' && r.canGuess) this.guess(); else if (r?.phase === 'reveal') this.next() }
  }

  guess(timeout = false) {
    const e = this.engine, t = this.target.pos
    const d = this.guessPoint ? Math.hypot(this.guessPoint.x - t.x, this.guessPoint.z - t.z) : Infinity
    const points = Number.isFinite(d) ? distanceScore(d, 700) : 0
    this.recordPoints(points, `${this.target.name} — ${Number.isFinite(d) ? formatDistance(d) + ' off' : 'no guess'}`)
    e.markers.addPin(t, 0x22c55e)
    if (this.guessPoint) e.markers.setArc(this.guessPoint, t)
    const frame = this.guessPoint ? framePoints(this.guessPoint, t) : { target: t.clone(), distance: 900 }
    const pose = e.rig.mapPose(frame.target, frame.distance, 0.95, e.rig.yaw)
    e.rig.flyTo(pose.pos, frame.target, 1.5)
    if (points > 3500) sfx.correct(); else if (points < 800) sfx.wrong()
    const dir = this.guessPoint && Number.isFinite(d) && d > 200 ? `It's ${bearingLabel(this.guessPoint.x, this.guessPoint.z, t.x, t.z)} of your pin.` : ''
    this.publish({ phase: 'reveal', canGuess: false, deadline: null, score: this.total, result: { points, distance: Number.isFinite(d) ? formatDistance(d) : null, where: this.target.name, note: dir, timeout } })
  }
}

export { RoundMode }
