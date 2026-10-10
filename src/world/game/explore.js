import * as THREE from 'three'
import { worldStore, toast } from '../store.js'
import { bearingLabel } from '../engine/geo.js'
import { LANDMARKS, DISTRICTS } from './landmarks.js'
import { prepareQuestion, nearestPlaceName, districtOf, shuffle } from './common.js'
import { awardNaira, awardPickup, pickupsLeftToday, stationDoneToday, markStationDone, discoveredSet, markDiscovered, xp, refreshBalance, sfx } from './rewards.js'
import { STORIES } from './stories.js'
import { cardsForQuiz, unlockCards, visitTrailStop, nextTrailStop, activeTrail, featuredLandmarkId } from './album.js'
import { crash, rideState, tickWahala, speedFactor, coolOff, payTow, TOW_FEE } from './driving.js'
import { SERVICE_META } from '../engine/services.js'
import { RIDES } from '../engine/player.js'

const POS_KEY = 'wanda_world_pos'
const STATION_REWARD = 15   // ₦ per correct station answer (once per station per day)
const DISCOVERY_REWARD = 25 // ₦ for the first visit to a landmark

let cultureQuestions = null
async function loadCultureQuestions() {
  if (cultureQuestions) return cultureQuestions
  try {
    const { LAGOS_CULTURE_Q } = await import('../../data/questions-lagos-culture.js')
    cultureQuestions = LAGOS_CULTURE_Q.filter((q) => q.type === 'trivia' && q.options?.length === 4 && q.options.includes(q.correct))
  } catch { cultureQuestions = [] }
  return cultureQuestions
}

/** Free roam: walk, drive a danfo or fly a drone around real Lagos. */
export class ExploreMode {
  businessTaps = true // tapping billboards / business pins opens the listing

  constructor(engine) {
    this.engine = engine
    this.hudTimer = 0
    this.coinTimer = 0
    this.saveTimer = 0
    this.minimapTimer = 0
    this.capWarned = false
    this.crashCd = 0
    this.honkCd = 0
    this.target = null // service the player is being guided to
  }

  start() {
    const e = this.engine
    e.setView('single')
    e.landmarks.setBeaconsVisible(true)
    e.landmarks.setLabelsVisible(true)
    e.coins.setVisible(true)
    e.coins.clear()
    for (const l of LANDMARKS) e.landmarks.setDone(l.id, stationDoneToday(l.id))
    loadCultureQuestions()

    let spawn = null
    try { spawn = JSON.parse(localStorage.getItem(POS_KEY) || 'null') } catch { /* ignore */ }
    const tbs = e.landmarks.byId('tbs')
    if (!spawn || !Number.isFinite(spawn.x) || e.city.isWater(spawn.x, spawn.z)) spawn = { x: tbs.station.x + 4, z: tbs.station.z + 3, h: Math.PI }
    e.player.setMode('walk')
    e.player.setRide(rideState().ride)
    e.services.setVisible(true)
    e.player.teleport(spawn.x, spawn.z, spawn.h ?? 0)
    e.player.setVisible(true)
    this._followCamera(true)
    this.featured = featuredLandmarkId()
    worldStore.set({ travel: 'walk', totalLandmarks: LANDMARKS.length, discovered: discoveredSet().size, quiz: null, mapOpen: false, prompt: null, featured: this.featured, trail: this._trailState(), crash: null, service: null, objective: null, ride: this._rideHud() })
    refreshBalance()
  }

  stop() {
    const e = this.engine
    this._savePos()
    e.player.setVisible(false)
    e.coins.setVisible(false)
    e.coins.clear()
    e.services.setVisible(false)
    e.traffic.setPlayerObstacle(null)
    worldStore.set({ prompt: null, nearestLandmark: null, quiz: null, mapOpen: false, trail: null, chapter: null, bizPrompt: null, crash: null, service: null, objective: null })
  }

  _rideHud() {
    const r = rideState()
    return { id: r.ride, name: RIDES[r.ride]?.name || 'Danfo', health: Math.round(r.health), wahala: Math.round(r.wahala), broken: r.health <= 0 }
  }

  // ─── driving consequences ─────────────────────────────
  /** Collisions with traffic, pedestrians and buildings while driving. */
  _driveRisk(dt) {
    const e = this.engine, p = e.player, R = p.ride
    this.crashCd -= dt
    const hx = Math.sin(p.heading), hz = Math.cos(p.heading)
    let report = null
    const hit = e.traffic.hitTest(p.pos.x, p.pos.z, hx, hz, R.half, R.radius, p.vel.x, p.vel.z)
    if (hit) {
      // push apart so vehicles never sit inside each other
      p.pos.x += hit.nx * hit.depth; p.pos.z += hit.nz * hit.depth
      if (hit.closing > 2.5 && this.crashCd <= 0) {
        e.traffic.stun(hit.vehicle, 5)
        p.speed *= -0.25
        report = crash('vehicle', hit.closing)
      }
    }
    if (!report && Math.abs(p.speed) > 2) {
      const ped = e.ambient.hitPedestrian(p.pos.x, p.pos.z, hx, hz, R.half, R.radius)
      if (ped && this.crashCd <= 0) {
        e.ambient.knockDown(ped, p.heading)
        p.speed *= 0.3
        report = crash('pedestrian', Math.abs(p.speed))
      }
    }
    if (!report && p.wallImpact > 6 && this.crashCd <= 0) report = crash('property', p.wallImpact)
    p.wallImpact = 0
    if (report) {
      this.crashCd = 2.5
      worldStore.set({ crash: report, ride: this._rideHud() })
    }
    const st = rideState()
    p.topFactor = speedFactor(st.health)
    p.brokenDown = st.health <= 0
  }

  /** Guide the player to the nearest service of a kind (mechanic, food/lounge, showroom). */
  goTo(kind) {
    const e = this.engine, p = e.player.pos
    const kinds = kind === 'cool' ? ['food', 'lounge'] : [kind]
    const t = e.services.nearest(kinds, p.x, p.z)
    worldStore.set({ crash: null })
    if (!t) { toast('None nearby — try another area', 'info'); return }
    this.target = { ...t, purpose: kind }
    this._updateObjective()
  }

  cancelTarget() { this.target = null; worldStore.set({ objective: null }) }

  _updateObjective() {
    const t = this.target
    if (!t) return
    const p = this.engine.player.pos
    const dist = Math.hypot(t.x - p.x, t.z - p.z)
    const meta = SERVICE_META[t.kind]
    worldStore.setIfChanged({ objective: { name: t.name, icon: meta.icon, color: meta.color, dist: Math.round(dist / 10) * 10, dir: bearingLabel(p.x, p.z, t.x, t.z), kind: t.kind } })
    if (dist < (this.engine.player.mode === 'drive' ? 26 : 16)) {
      const purpose = t.purpose
      this.target = null
      worldStore.set({ objective: null })
      if (purpose === 'cool') {
        const was = coolOff()
        xp('CHECK_IN')
        sfx.celebrate()
        worldStore.set({ service: { kind: 'cool', name: t.name, was: Math.round(was) }, ride: this._rideHud() })
      } else worldStore.set({ service: { kind: purpose, name: t.name } })
    }
  }

  /** Broken down: pay a tow truck to drag you to the nearest mechanic. */
  tow() {
    const e = this.engine, p = e.player
    if (!payTow()) { toast(`A tow costs ₦${TOW_FEE} — you can also walk to a mechanic`, 'info'); return }
    const m = e.services.nearest('mechanic', p.pos.x, p.pos.z)
    if (m) {
      const r = e.city.nearestRoadPoint(m.x, m.z, 5, 200)
      p.teleport(r ? r.x : m.x, r ? r.z : m.z, r ? r.heading : p.heading, r ? r.y : null)
      this._followCamera(true)
      worldStore.set({ crash: null, service: { kind: 'mechanic', name: m.name } })
    }
  }

  refreshRide() {
    const st = rideState()
    this.engine.player.setRide(st.ride)
    worldStore.set({ ride: this._rideHud() })
  }

  /** HUD state for the active story trail: next stop, distance and direction. */
  _trailState() {
    const t = activeTrail()
    if (!t) return null
    const id = nextTrailStop()
    const it = id && this.engine.landmarks.byId(id)
    if (!it) return null
    const p = this.engine.player.pos
    return { id: t.id, name: t.name, step: t.stops.indexOf(id) + 1, total: t.stops.length, stop: it.lm.name, stopId: id,
      dist: Math.round(Math.hypot(it.x - p.x, it.z - p.z) / 10) * 10, dir: bearingLabel(p.x, p.z, it.x, it.z), color: it.color }
  }

  /** Called from the HUD when the player picks a trail. */
  refreshTrail() { worldStore.set({ trail: this._trailState() }) }

  _followCamera(intro = false) {
    const e = this.engine, p = e.player
    if (p.mode === 'drone') {
      e.rig.setMode('fly', { getEye: () => p.pos, pitch: -0.25, chase: 10 })
      return
    }
    const driving = p.mode === 'drive'
    e.rig.setMode('follow', {
      getTarget: () => p.pos, getHeading: () => p.heading, autoAlign: driving,
      height: driving ? 2.2 : 1.5, minDist: driving ? 6 : 2.5, maxDist: driving ? 45 : 30,
      distance: driving ? 13 : 7, pitch: driving ? 0.28 : 0.32,
      collide: (x0, z0, x1, z1) => (p.pos.y < 3 ? e.city.rayWalls(x0, z0, x1, z1) : 1),
    })
    if (intro) {
      e.rig.yaw = p.heading + Math.PI
      const target = p.pos.clone()
      const pos = new THREE.Vector3(target.x + Math.sin(e.rig.yaw) * 6, target.y + 4, target.z + Math.cos(e.rig.yaw) * 6)
      e.rig.flyTo(pos, target.clone().setY(target.y + 1.5), 2.2)
    }
  }

  get busy() { const s = worldStore.get(); return !!s.quiz || s.mapOpen || !!s.chapter || !!s.overlay || !!s.crash || !!s.service }

  update(dt) {
    const e = this.engine, p = e.player
    const input = this.busy || e.rig.flying ? null : e.input
    p.update(dt, input, e.rig)
    e.rig.update(dt, input, { moving: p.moving, groundY: p.pos.y })

    // traffic treats the player as an obstacle (and honks when you block it)
    e.traffic.setPlayerObstacle(p.mode === 'drone' ? null : { x: p.pos.x, z: p.pos.z, half: p.mode === 'drive' ? p.ride.half : 0.4 })
    if (p.mode === 'drive') this._driveRisk(dt)
    this.honkCd -= dt
    const honker = e.traffic.honk
    if (honker && this.honkCd <= 0 && Math.hypot(honker.x - p.pos.x, honker.z - p.pos.z) < 40) { this.honkCd = 2.2; this.horn(0.06) }
    // go-slow stress: pressing on but going nowhere
    const pressing = p.mode === 'drive' && input && input.move().y > 0.3
    tickWahala(dt, { stuck: pressing && Math.abs(p.speed) < 1.5 })

    // ₦ pickups
    this.coinTimer -= dt
    const pickupsOpen = pickupsLeftToday() > 0
    e.coins.setVisible(pickupsOpen && p.mode !== 'drone')
    if (pickupsOpen && this.coinTimer <= 0) { this.coinTimer = 1.2; e.coins.replenish(p.pos) }
    if (pickupsOpen && p.mode !== 'drone') {
      const n = e.coins.update(dt, p.pos, p.mode === 'drive' ? 4.5 : 2.4)
      let paid = 0
      for (let i = 0; i < n; i++) paid += awardPickup()
      if (paid) toast(`+₦${paid}`, 'coin')
    } else if (!pickupsOpen && !this.capWarned) {
      this.capWarned = true
      toast('Daily street-pickup limit reached — try station quizzes!', 'info')
    }

    this.hudTimer -= dt
    if (this.hudTimer <= 0) { this.hudTimer = 0.3; this._updateHud() }
    this.minimapTimer -= dt
    if (this.minimapTimer <= 0 && e.minimapCanvas) {
      this.minimapTimer = 1 / 15
      const ctx = e.minimapCanvas.getContext('2d')
      e.minimap.drawLocal(ctx, e.minimapCanvas.width, p.pos, e.rig.yaw, e.landmarks.items, p.mode === 'walk' ? 700 : 1600)
    }
    this.saveTimer -= dt
    if (this.saveTimer <= 0) { this.saveTimer = 5; this._savePos() }
  }

  _savePos() {
    const p = this.engine.player.pos
    try { localStorage.setItem(POS_KEY, JSON.stringify({ x: Math.round(p.x), z: Math.round(p.z), h: this.engine.player.heading })) } catch { /* ignore */ }
  }

  _updateHud() {
    const e = this.engine, p = e.player.pos
    const rh = this._rideHud(), prev = worldStore.get().ride
    if (!prev || prev.health !== rh.health || prev.wahala !== rh.wahala || prev.id !== rh.id) worldStore.set({ ride: rh })
    this._updateObjective()
    const district = districtOf(p.x, p.z)
    const onWater = e.city.isWater(p.x, p.z) && p.y > 2
    const place = nearestPlaceName(e.city, p.x, p.z) || district
    worldStore.setIfChanged({
      district: onWater ? 'Lagos Lagoon' : place,
      districtColor: DISTRICTS[onWater ? 'Lagoon' : district]?.color ?? '#fff',
    })

    // nearest landmark + station proximity + discovery
    let nearest = null, nd = Infinity, station = null
    const reach = e.player.mode === 'drive' ? 16 : 10
    for (const it of e.landmarks.items) {
      const d = Math.hypot(it.x - p.x, it.z - p.z)
      if (d < nd) { nd = d; nearest = it }
      const sd = Math.hypot(it.station.x - p.x, it.station.z - p.z)
      if (sd < reach && Math.abs(it.station.y - p.y) < 6 && e.player.mode !== 'drone') station = it
      if (d < Math.max(60, it.lm.clear || 0) && markDiscovered(it.lm.id)) {
        awardNaira(DISCOVERY_REWARD, `discovered ${it.lm.name}`)
        xp('CHECK_IN')
        sfx.celebrate()
        toast(`Discovered ${it.lm.name}!  +₦${DISCOVERY_REWARD}`, 'success')
        worldStore.set({ discovered: discoveredSet().size })
      }
    }
    if (nearest) {
      const dist = Math.round(nd / 10) * 10
      const prev = worldStore.get().nearestLandmark
      if (!prev || prev.name !== nearest.lm.name || prev.dist !== dist) {
        worldStore.set({ nearestLandmark: { name: nearest.lm.name, dist, dir: bearingLabel(p.x, p.z, nearest.x, nearest.z), color: nearest.color } })
      }
    }
    // story trail: arriving at the next stop opens its chapter
    const tr = this._trailState()
    const prevTr = worldStore.get().trail
    if (JSON.stringify(tr) !== JSON.stringify(prevTr)) worldStore.set({ trail: tr })
    if (tr && e.player.mode !== 'drone') {
      const it = e.landmarks.byId(tr.stopId)
      if (Math.hypot(it.station.x - p.x, it.station.z - p.z) < 40) {
        const res = visitTrailStop(tr.stopId)
        if (res) {
          sfx.celebrate()
          worldStore.set({ chapter: { ...res, landmark: tr.stopId, name: it.lm.name, color: it.color }, trail: this._trailState() })
        }
      }
    }
    // nearby Wanda business pin
    const biz = e.bizPins.nearest(p.x, p.z, e.player.mode === 'drive' ? 30 : 18)
    const bizPrompt = biz ? { id: biz.biz.id, name: biz.biz.name } : null
    if ((worldStore.get().bizPrompt?.id ?? null) !== (bizPrompt?.id ?? null)) worldStore.set({ bizPrompt })
    this.nearBiz = biz?.biz || null

    const prompt = station ? (stationDoneToday(station.lm.id) ? `${station.lm.name} — quiz done today (practice for XP)` : `Quiz station: ${station.lm.name}${station.lm.id === this.featured ? ' · Postcard of the day ×2' : ''}`) : null
    this.station = station
    if ((worldStore.get().prompt?.text ?? null) !== prompt) worldStore.set({ prompt: prompt ? { text: prompt, id: station.lm.id } : null })
  }

  // ─── actions (keyboard + HUD buttons) ─────────────────
  onKey(k) {
    if (worldStore.get().quiz) return
    if (k === 'e') { if (this.station) this.startQuiz(); else if (this.nearBiz) this.engine.onBusiness?.(this.nearBiz) }
    else if (k === 'f') this.toggleTravel('drive')
    else if (k === 'g') this.toggleTravel('drone')
    else if (k === 'm') this.toggleMap()
    else if (k === 'h') this.horn()
    else if (k === 'Escape') worldStore.set({ mapOpen: false })
  }

  toggleTravel(kind) {
    const p = this.engine.player
    const next = p.mode === kind ? 'walk' : kind
    if (next === 'drive' && p.mode === 'drone') p.setMode('walk')
    p.setMode(next)
    this._followCamera()
    worldStore.set({ travel: next })
    toast(next === 'drive' ? 'Danfo time! W/S to drive, A/D to steer, H to honk' : next === 'drone' ? 'Drone up! Space/E to climb, C/Q to descend' : 'On foot', 'info')
  }

  toggleMap() { worldStore.set({ mapOpen: !worldStore.get().mapOpen }) }

  horn(volume = 0.12) {
    try {
      const ctx = this._audio || (this._audio = new (window.AudioContext || window.webkitAudioContext)())
      const t = ctx.currentTime
      for (const [f, d] of [[392, 0], [494, 0.18]]) {
        const o = ctx.createOscillator(), g = ctx.createGain()
        o.type = 'square'; o.frequency.value = f
        g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(volume, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.16)
        o.connect(g).connect(ctx.destination); o.start(t + d); o.stop(t + d + 0.18)
      }
    } catch { /* audio unavailable */ }
  }

  /** Opens the station quiz where the player stands, or (from a trail chapter) at a nearby landmark. */
  async startQuiz(id) {
    const p = this.engine.player.pos
    const near = id && this.engine.landmarks.byId(id)
    const it = near && Math.hypot(near.station.x - p.x, near.station.z - p.z) < 80 ? near : this.station
    if (!it || worldStore.get().quiz) return
    const ownCount = it.lm.q.length + (STORIES[it.lm.id]?.more?.length || 0)
    const extra = shuffle(await loadCultureQuestions()).slice(0, 3 - Math.min(2, ownCount))
      .map((q) => ({ q: q.question, o: q.options, a: q.options.indexOf(q.correct), fact: q.funFact }))
    // two questions about this place (from the landmark + its story), one about Lagos life
    const own = [...it.lm.q, ...(STORIES[it.lm.id]?.more || [])]
    const questions = [...shuffle(own).slice(0, 2), ...extra].slice(0, 3).map(prepareQuestion)
    const paid = !stationDoneToday(it.lm.id)
    const per = paid ? STATION_REWARD * (it.lm.id === this.featured ? 2 : 1) : 0
    worldStore.set({ quiz: { id: it.lm.id, name: it.lm.name, blurb: it.lm.blurb, color: it.color, questions, rewardPer: per, featured: it.lm.id === this.featured } })
  }

  answerQuiz(correct) {
    const q = worldStore.get().quiz
    if (!q) return
    if (correct) { sfx.correct(); xp('CORRECT_ANSWER'); if (q.rewardPer) awardNaira(q.rewardPer, `${q.name} quiz`) }
    else sfx.wrong()
  }

  /** Called when the last answer is in: pays bonuses and returns the postcards earned. */
  completeQuiz(correctCount) {
    const q = worldStore.get().quiz
    if (!q || q.completed) return q?.completed || []
    if (q.rewardPer) {
      markStationDone(q.id)
      this.engine.landmarks.setDone(q.id, true)
      if (correctCount === q.questions.length) { awardNaira(10, 'perfect station'); toast('Perfect! Bonus +₦10', 'success') }
    }
    const cards = unlockCards(cardsForQuiz(q.id, correctCount, q.questions.length))
    q.completed = cards
    return cards
  }

  finishQuiz(correctCount) {
    this.completeQuiz(correctCount)
    worldStore.set({ quiz: null })
  }

  /** Fast travel from the full map. */
  travelTo(id) {
    const e = this.engine, it = e.landmarks.byId(id)
    if (!it) return
    if (e.player.mode !== 'walk') { e.player.setMode('walk'); worldStore.set({ travel: 'walk' }) }
    e.player.teleport(it.station.x + 4, it.station.z + 4, e.player.heading, it.station.y)
    worldStore.set({ mapOpen: false })
    this._followCamera(true)
    toast(`Welcome to ${it.lm.name}`, 'info')
  }

  /** Map overlay helper: the landmark list for drawing. */
  mapData() { return { player: this.engine.player.pos, landmarks: this.engine.landmarks.items } }
}
