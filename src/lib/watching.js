/**
 * A film playing on Wanda: the player says so, and the cards that open by themselves
 * (today's question, alerts, getting the app) wait until it stops.
 */
import { useEffect, useState } from 'react'

const EVENT = 'wanda:watching'
let now = false

export function setWatching(on) {
  now = !!on
  window.dispatchEvent(new CustomEvent(EVENT, { detail: now }))
}

export function useWatching() {
  const [on, setOn] = useState(now)
  useEffect(() => {
    const f = (e) => setOn(!!e.detail)
    window.addEventListener(EVENT, f)
    return () => window.removeEventListener(EVENT, f)
  }, [])
  return on
}
