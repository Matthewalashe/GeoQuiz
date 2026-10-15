import { worldStore } from '../store.js'
import { awardCoins, payCoins, xp, submitScore, sfx, refreshBalance } from './rewards.js'
import { placePhotos } from './places.js'
import { toast } from '../store.js'

export const HINT_COINS = 50 // coins to open a photo hint without losing points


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

export { RoundMode }
