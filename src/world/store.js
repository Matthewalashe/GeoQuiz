import { useSyncExternalStore } from 'react'

/**
 * Minimal external store bridging the imperative engine and the React HUD.
 *
 * Rules that keep this safe (the archived prototype crashed by breaking them):
 *  - The render loop never writes here every frame. Engine code only calls `set`
 *    when a value actually changes (see `setIfChanged`).
 *  - React selectors must return a primitive or a reference already held in state,
 *    never a freshly built object/array.
 */
let state = {
  phase: 'loading',       // loading | menu | playing | error
  loadProgress: 0,
  loadLabel: 'Preparing Lagos…',
  error: null,

  mode: null,             // explore | detective | pindrop | hunter | flyover
  quality: 'high',
  timeOfDay: 16.5,

  // explore
  district: '',
  districtColor: '#ffffff',
  travel: 'walk',         // walk | drive | drone
  prompt: null,           // { key, text } contextual action prompt
  nearestLandmark: null,  // { name, dist, dir }
  mapOpen: false,
  discovered: 0,
  totalLandmarks: 0,

  featured: null,         // landmark id: postcard of the day (station pays double)
  trail: null,            // active story trail HUD state
  chapter: null,          // trail chapter card being shown
  bizPrompt: null,        // { id, name } nearby Wanda business

  // full-screen panels: album | trails | null (business pages use the ?biz= URL param)
  overlay: null,
  hudMin: false,          // decluttered HUD (set from Declutter.initialHudMin on start)
  promptMin: false,       // round prompt / quiz collapsed to a one-line bar
  energy: 100,            // explore: walking/running energy
  shopPrompt: null,       // { name, kind, wanda } shop door nearby
  shop: null,             // shop the player is inside
  job: null,              // active job HUD state

  // shared overlays
  quiz: null,             // active station quiz definition
  round: null,            // active round-based mode state (detective/pindrop/hunter/flyover)
  results: null,          // final results of a round-based mode
  toast: null,            // { id, text, tone }
  balance: 0,
  splitView: 'street',    // mobile toggle for Street Detective: street | map
}

const listeners = new Set()

export const worldStore = {
  get: () => state,
  set(patch) {
    state = { ...state, ...patch }
    listeners.forEach((l) => l())
  },
  setIfChanged(patch) {
    for (const k in patch) {
      if (state[k] !== patch[k]) { worldStore.set(patch); return }
    }
  },
  subscribe(l) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export function useWorld(selector) {
  return useSyncExternalStore(worldStore.subscribe, () => selector(state))
}

let toastId = 0
export function toast(text, tone = 'info') {
  const id = ++toastId
  worldStore.set({ toast: { id, text, tone } })
  setTimeout(() => { if (worldStore.get().toast?.id === id) worldStore.set({ toast: null }) }, 2800)
}
