import { getBalance, spendCoins } from '../../engine/coinEconomy.js'
import { refreshBalance, sfx } from './rewards.js'
import { RIDES } from '../engine/player.js'

/**
 * Driving consequences — the "wahala" loop.
 *  - Crashes damage your ride and cost coins (settling with the other driver, the injured
 *    pedestrian's hospital bill, or the property owner).
 *  - Wahala (stress) rises with every crash and in go-slows; cool off at a food spot or lounge.
 *  - A damaged ride loses top speed and finally breaks down: visit a mechanic (or pay for a tow).
 *  - Showrooms sell better rides.
 * Persisted per device.
 */
const KEY = 'wanda_world_ride'

export const CRASH = {
  vehicle: { title: 'Wahala! You hit another vehicle', who: 'The other driver wants settlement', base: 80, perMs: 14, cap: 450, wahala: 15, damage: 2.2 },
  pedestrian: { title: 'You knocked down a pedestrian!', who: 'You paid their hospital bill', base: 600, perMs: 0, cap: 600, wahala: 35, damage: 0.5 },
  property: { title: 'You crashed into a building', who: 'The owner wants their wall fixed', base: 120, perMs: 10, cap: 350, wahala: 10, damage: 1.8 },
}

function read() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null')
    if (s && typeof s.health === 'number') return { owned: ['danfo'], ride: 'danfo', wahala: 0, crashes: 0, ...s }
  } catch { /* corrupted */ }
  return { owned: ['danfo'], ride: 'danfo', health: 100, wahala: 0, crashes: 0 }
}
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage blocked */ } }

export const rideState = () => read()

/**
 * Apply a crash. impact = closing speed in m/s. Returns the report shown to the player:
 * { kind, title, who, fine, paid, damage, health, wahala, broken }.
 */
export function crash(kind, impact = 0) {
  const c = CRASH[kind]
  const s = read()
  const tough = RIDES[s.ride]?.toughness ?? 1
  const fine = Math.round(Math.min(c.cap, c.base + impact * c.perMs))
  const paid = Math.min(fine, Math.max(0, getBalance()))
  if (paid > 0) spendCoins(paid, `Wanda World — ${kind === 'pedestrian' ? 'hospital bill' : kind === 'property' ? 'property damage' : 'accident settlement'}`)
  refreshBalance()
  const damage = Math.round(Math.max(3, impact * c.damage * tough))
  s.health = Math.max(0, s.health - damage)
  s.wahala = Math.min(100, s.wahala + c.wahala)
  s.crashes++
  write(s)
  sfx.wrong()
  return { kind, title: c.title, who: c.who, fine, paid, damage, health: s.health, wahala: s.wahala, broken: s.health <= 0 }
}

/** Go-slow frustration and slow recovery over time. */
export function tickWahala(dt, { stuck = false } = {}) {
  const s = read()
  const before = s.wahala
  s.wahala = Math.max(0, Math.min(100, s.wahala + (stuck ? dt * 0.8 : -dt * 0.05)))
  if (Math.abs(s.wahala - before) > 0.01) write(s)
  return s.wahala
}

/** Calm down a little (a cold drink, a haircut...). */
export function easeWahala(n) {
  const s = read()
  s.wahala = Math.min(100, Math.max(0, s.wahala - n))
  write(s)
  return s.wahala
}

export function coolOff() {
  const s = read()
  const was = s.wahala
  s.wahala = 0
  write(s)
  return was
}

/** Repair quote: coins per point of damage. A quick patch fixes half for less. */
export const repairQuote = (health) => ({ full: Math.ceil((100 - health) * 6), patch: Math.ceil((100 - health) * 2.5) })

export function repair(kind) {
  const s = read()
  const q = repairQuote(s.health)
  const cost = kind === 'full' ? q.full : q.patch
  if (getBalance() < cost) return { ok: false, cost }
  if (cost > 0) spendCoins(cost, `Wanda World — ${kind === 'full' ? 'full repair' : 'quick patch'}`)
  s.health = kind === 'full' ? 100 : Math.min(100, s.health + Math.ceil((100 - s.health) / 2))
  write(s)
  refreshBalance()
  return { ok: true, cost, health: s.health }
}

export const TOW_FEE = 300

/** Buy (or switch to) a ride. */
export function buyRide(id) {
  const s = read()
  const r = RIDES[id]
  if (!r) return { ok: false }
  if (!s.owned.includes(id)) {
    if (getBalance() < r.price) return { ok: false, short: r.price - getBalance() }
    if (r.price) spendCoins(r.price, `Wanda World — bought a ${r.name}`)
    s.owned.push(id)
    s.health = 100 // a new ride comes in mint condition
  }
  s.ride = id
  write(s)
  refreshBalance()
  return { ok: true }
}

/** Top-speed multiplier for a given condition. */
export const speedFactor = (health) => (health <= 0 ? 0 : health < 25 ? 0.55 : health < 50 ? 0.8 : 1)

export function payTow() {
  if (getBalance() < TOW_FEE) return false
  spendCoins(TOW_FEE, 'Wanda World — tow truck')
  refreshBalance()
  return true
}
