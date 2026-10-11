import { addCoins, getBalance, spendCoins } from '../../engine/coinEconomy.js'
import { addXP } from '../../engine/xp.js'
import { recordScore } from '../../engine/gameRewards.js'
import { playCorrect, playWrong, playTick, playCelebration } from '../../engine/audio.js'
import { worldStore } from '../store.js'

/**
 * Bridges Wanda World to Wanda Coins (the game currency), XP and the leaderboard.
 * Repeatable sources (street pickups, station quizzes) are capped per day so the economy
 * can't be farmed by walking in circles.
 */
const DAILY_KEY = 'wanda_world_daily'
const DISCOVERED_KEY = 'wanda_world_discovered'
export const PICKUP_DAILY_CAP = 1500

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

export function awardCoins(amount, reason) {
  if (amount <= 0) return 0
  addCoins(amount, `Wanda World: ${reason}`)
  refreshBalance()
  return amount
}

/** Pay coins for something in Wanda World. Returns false if the balance is short. */
export function payCoins(amount, reason) {
  if (amount <= 0) return true
  const r = spendCoins(amount, `Wanda World: ${reason}`)
  refreshBalance()
  return !!r.success
}

/** Street pickups: coins per pickup, until the daily cap. Returns coins actually paid. */
export function awardPickup(perCoin = 20) {
  const d = readDaily()
  const pay = Math.max(0, Math.min(perCoin, PICKUP_DAILY_CAP - d.pickups))
  if (!pay) return 0
  d.pickups += pay
  writeDaily(d)
  playTick()
  return awardCoins(pay, 'street pickup')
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

/** A finished city round goes on the shared leaderboard as Wanda World. */
export function submitScore(gameType, score, maxScore, questionCount) {
  recordScore({ game: 'world', score, maxScore, total: questionCount })
}

export const sfx = { correct: playCorrect, wrong: playWrong, tick: playTick, celebrate: playCelebration }
