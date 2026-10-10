import * as THREE from 'three'
import { worldStore } from '../store.js'
import { formatDistance, bearingLabel } from '../engine/geo.js'
import { LANDMARKS } from './landmarks.js'
import { shuffle, distanceScore, landmarkWorld, nearestPlaceName, framePoints, districtOf } from './common.js'
import { awardCoins, payCoins, xp, submitScore, sfx, refreshBalance } from './rewards.js'
import { placeInfo, placePhotos, PHOTO_LANDMARKS } from './places.js'
import { toast } from '../store.js'

export const HINT_COINS = 50 // coins to open a photo hint without losing points

const OVERVIEW = { target: new THREE.Vector3(-2800, 0, 300), distance: 11000, pitch: 1.25, yaw: 0 }

/**
 * Shared flow for round-based modes: N rounds → results with a coin payout.
 * Subclasses implement `setupRound(i)` and set `this.roundState` via `publish`.
 */
class RoundMode {
  constructor(engine, { kind, title, rounds, maxPerRound, pointsPerCoin, gameType }) {
    this.engine = engine
    Object.assign(this, { kind, title, rounds, maxPerRound, pointsPerCoin, gameType })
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

  recordPoints(points, line, info = null) {
    this.total += points
    this.history.push({ points, line, info })
  }

  // ── photo hints (shared by Pin Drop and Building Hunter) ──
  setHints(landmarkId) {
    this.hints = placePhotos(landmarkId).map((p) => ({ ...p, unlocked: false }))
    this.penalty = 0
    return this.hints
  }

  /** Open photo hint k, paid with points (default) or coins. */
  revealHint(k, method = 'points') {
    const h = this.hints?.[k]
    const r = worldStore.get().round
    if (!h || h.unlocked || r?.phase !== 'guess') return
    if (method === 'coins') {
      if (!payCoins(HINT_COINS, `${this.title} photo hint`)) { toast(`You need ${HINT_COINS} coins for that`, 'info'); return }
    } else this.penalty += this.hintCost
    h.unlocked = true
    sfx.tick()
    this.publish({ hints: this.hints.map((x) => ({ ...x })), penalty: this.penalty })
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
    const coins = Math.min(600, Math.floor(this.total / this.pointsPerCoin))
    awardCoins(coins, this.title)
    const ratio = this.total / max
    const x = xp(ratio > 0.5 ? 'GAME_WIN' : 'COMPLETE_GAME')
    if (ratio > 0.9) sfx.celebrate()
    submitScore(this.gameType, this.total, max, this.rounds)
    worldStore.set({ round: null, results: { kind: this.kind, title: this.title, score: this.total, max, coins, xp: x?.xpAdded ?? 0, lines: this.history } })
    this.engine.landmarks.setMapLabels(false)
    this.engine.placeLabels.setVisible(false)
  }
}

// ─── Street Detective ─────────────────────────────────────
/**
 * You are dropped somewhere on a real Lagos street. Look around (and walk a little),
 * then pin where you think you are on the aerial map.
 */
export class StreetDetectiveMode extends RoundMode {
  constructor(engine) {
    super(engine, { kind: 'detective', title: 'Street Detective', rounds: 5, maxPerRound: 5000, pointsPerCoin: 40, gameType: 'wanda-world-detective' })
    this.eye = new THREE.Vector3()
    this.origin = new THREE.Vector3()
  }

  start() {
    this.engine.setView('split')
    this.engine.setMobileSplit('street')
    worldStore.set({ splitView: 'street' })
    super.start()
    this.engine.placeLabels.setVisible(true, 'map')
  }

  stop() { this.engine.placeLabels.setVisible(false); super.stop() }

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
/**
 * Find a named Lagos landmark on a labelled 3D map. Real photos can be opened as hints
 * (costing points or coins); after each pin the place's story and nearby Wanda businesses are shown.
 */
export class PinDropMode extends RoundMode {
  hintCost = 600

  constructor(engine) {
    super(engine, { kind: 'pindrop', title: 'Pin Drop 3D', rounds: 5, maxPerRound: 5000, pointsPerCoin: 45, gameType: 'wanda-world-pindrop' })
  }

  start() {
    this.targets = shuffle(PHOTO_LANDMARKS).slice(0, this.rounds).map((l) => ({ id: l.id, name: l.name, hint: l.blurb, pos: landmarkWorld(l) }))
    this.engine.setView('single')
    super.start()
    this.engine.placeLabels.setVisible(true)
  }

  setupRound(i) {
    const e = this.engine
    this.target = this.targets[i]
    this.guessPoint = null
    // a labelled map: every landmark except the answer, plus neighbourhood names
    e.landmarks.setMapLabels(true, { hideId: this.target.id })
    const pose = e.rig.mapPose(OVERVIEW.target, 9000, 1.15, 0)
    e.rig.setMode('map', { target: OVERVIEW.target.clone(), distance: 9000, pitch: 1.15, yaw: 0, minDist: 250, maxDist: 16000, keyboard: true })
    e.rig.flyTo(pose.pos, OVERVIEW.target, i === 0 ? 1.8 : 1.2)
    e.input.dragMode = 'pan'
    const hints = this.setHints(this.target.id)
    this.publish({ phase: 'guess', prompt: `Where is ${this.target.name}?`, hint: this.target.hint, hints, penalty: 0, hintCost: this.hintCost, canGuess: false, deadline: Date.now() + 75000, duration: 75000, result: null })
  }

  stop() {
    this.engine.input.dragMode = 'look'
    this.engine.landmarks.setMapLabels(false)
    this.engine.placeLabels.setVisible(false)
    super.stop()
  }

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
    const base = Number.isFinite(d) ? distanceScore(d, 700) : 0
    const points = Math.max(0, base - this.penalty)
    const info = placeInfo(e, this.target.id)
    this.recordPoints(points, `${this.target.name} — ${Number.isFinite(d) ? formatDistance(d) + ' off' : 'no guess'}`, info)
    e.markers.addPin(t, 0x22c55e)
    if (this.guessPoint) e.markers.setArc(this.guessPoint, t)
    e.landmarks.setMapLabels(true) // now the answer can be named too
    // swoop down so the place itself (and the ads around it) are visible
    const pose = e.rig.mapPose(t, 520, 0.55, e.rig.yaw)
    e.rig.setMode('map', { target: t.clone(), distance: 520, pitch: 0.55, yaw: e.rig.yaw, minDist: 120, maxDist: 16000, keyboard: true })
    e.rig.flyTo(pose.pos, t.clone(), 1.8)
    if (points > 3500) sfx.correct(); else if (points < 800) sfx.wrong()
    const dir = this.guessPoint && Number.isFinite(d) && d > 200 ? `It's ${bearingLabel(this.guessPoint.x, this.guessPoint.z, t.x, t.z)} of your pin.` : ''
    this.publish({ phase: 'reveal', canGuess: false, deadline: null, score: this.total, hints: this.hints.map((h) => ({ ...h, unlocked: true })), result: { points, penalty: this.penalty, distance: Number.isFinite(d) ? formatDistance(d) : null, where: this.target.name, note: dir, timeout, info } })
  }
}

export { RoundMode }
