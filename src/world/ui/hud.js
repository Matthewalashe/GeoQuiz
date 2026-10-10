import { worldStore } from '../store.js'

const KEY = 'wanda_world_hudmin'

/** Initial HUD state: compact on phones unless the player chose otherwise. */
export function initialHudMin() {
  try {
    const v = localStorage.getItem(KEY)
    if (v !== null) return v === '1'
  } catch { /* storage blocked */ }
  return typeof window !== 'undefined' && window.innerWidth < 820
}

export function setHudMin(v) {
  worldStore.set({ hudMin: v })
  try { localStorage.setItem(KEY, v ? '1' : '0') } catch { /* storage blocked */ }
}
