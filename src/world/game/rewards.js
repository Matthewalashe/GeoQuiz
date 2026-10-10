import { addCoins, getBalance, spendCoins } from '../../engine/coinEconomy.js'
import { addXP } from '../../engine/xp.js'
import { autoSubmitScore } from '../../engine/leaderboard.js'
import { playCorrect, playWrong, playTick, playCelebration } from '../../engine/audio.js'
import { worldStore } from '../store.js'

/**
 * Bridges Wanda World to the app's wallet (shown in Naira), XP and leaderboard.
 * Repeatable sources (street pickups, station quizzes) are capped per day so the economy
 * can't be farmed by walking in circles.
 */
const DAILY_KEY = 'wanda_world_daily'
const DISCOVERED_KEY = 'wanda_world_discovered'
export const PICKUP_DAILY_CAP = 150

const today = () => new Date().toISOString().slice(0, 10)

function readDaily() {
  try {
    const d = JSON.parse(localStorage.getItem(DAILY_KEY) || 'null')
    if (d && d.date === today()) return d
  } catch { /* corrupted → reset */ }
  return { date: today(), pickups: 0, stations: {} }
}
const writeDaily = (d) => { try { localStorage.setItem(DAILY_KEY, JSON.stringify(d)) } catch { /* storage full/blocked */ } }

export function refreshBalance() {
  worldStore.set({ balance: getBalance() })
}

export function awardNaira(amount, reason) {
  if (amount <= 0) return 0
  addCoins(amount, `Wanda World — ${reason}`)
  refreshBalance()
  return amount
}

/** Pay ₦ from the wallet for something in Wanda World. Returns false if the balance is short. */
export function spendNaira(amount, reason) {
  if (amount <= 0) return true
  const r = spendCoins(amount, `Wanda World — ${reason}`)
  refreshBalance()
  return !!r.success
}

/** Street pickups: ₦ per coin, until the daily cap. Returns ₦ actually paid. */
export function awardPickup(perCoin = 2) {
  const d = readDaily()
  const pay = Math.max(0, Math.min(perCoin, PICKUP_DAILY_CAP - d.pickups))
  if (!pay) return 0
  d.pickups += pay
  writeDaily(d)
  playTick()
  return awardNaira(pay, 'street pickup')
}

export const pickupsLeftToday = () => Math.max(0, PICKUP_DAILY_CAP - readDaily().pickups)

export const stationDoneToday = (id) => !!readDaily().stations[id]
export function markStationDone(id) {
  const d = readDaily()
  d.stations[id] = true
  writeDaily(d)
}

export function discoveredSet() {
  try { return new Set(JSON.parse(localStorage.getItem(DISCOVERED_KEY) || '[]')) } catch { return new Set() }
}
export function markDiscovered(id) {
  const s = discoveredSet()
  if (s.has(id)) return false
  s.add(id)
  try { localStorage.setItem(DISCOVERED_KEY, JSON.stringify([...s])) } catch { /* ignore */ }
  return true
}

export const xp = (type, mult = 1) => addXP(type, mult)

export function submitScore(gameType, score, maxScore, questionCount) {
  autoSubmitScore({ gameType, score, maxScore, questionCount }).catch?.(() => {})
}

export const sfx = { correct: playCorrect, wrong: playWrong, tick: playTick, celebrate: playCelebration }
