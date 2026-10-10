import * as THREE from 'three'
import { toWorld, toLatLng } from '../engine/geo.js'
import { LANDMARKS, districtAt } from './landmarks.js'

export const shuffle = (arr) => {
  const a = arr.slice()
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}

/** Shuffle a question's options; returns { q, options, correctIndex, fact }. */
export function prepareQuestion({ q, o, a, fact }) {
  const order = shuffle(o.map((_, i) => i))
  return { q, options: order.map((i) => o[i]), correctIndex: order.indexOf(a), fact }
}

/** Distance score used by pin modes: 5000 at the spot, decaying with distance. */
export const distanceScore = (metres, falloff) => Math.round(5000 * Math.exp(-metres / falloff))

export function landmarkWorld(lm) {
  const w = toWorld(lm.lat, lm.lng)
  return new THREE.Vector3(w.x, 0, w.z)
}

export function nearestPlaceName(city, x, z, maxDist = 1800) {
  let best = null, bd = maxDist * maxDist
  for (const p of city.meta.places) {
    const w = toWorld(p.lat, p.lng)
    const d = (w.x - x) ** 2 + (w.z - z) ** 2
    if (d < bd) { bd = d; best = p.name }
  }
  return best
}

export function districtOf(x, z) {
  const { lat, lng } = toLatLng(x, z)
  return districtAt(lat, lng)
}

export const landmarkById = (id) => LANDMARKS.find((l) => l.id === id)

/** Aerial overview pose that frames two points. */
export function framePoints(a, b) {
  const mid = a.clone().add(b).multiplyScalar(0.5)
  const d = Math.max(700, a.distanceTo(b) * 1.7)
  return { target: mid, distance: d }
}

/** Idle aerial orbit behind the menus. */
export class AttractMode {
  constructor(engine) { this.engine = engine }
  start() {
    const e = this.engine
    e.setView('single')
    e.player.setVisible(false)
    e.coins.setVisible(false)
    e.landmarks.setBeaconsVisible(true)
    e.landmarks.setLabelsVisible(false)
    e.rig.setMode('orbit', { center: new THREE.Vector3(-3200, 0, 400), radius: 4200, height: 2100, speed: 0.018 })
  }
  update(dt) { this.engine.rig.update(dt, null) }
}
