/**
 * Knows when Wanda can't reach its data, so a page shows "You're offline" instead of
 * "nothing here yet" or "not found". Every data request goes through watchedFetch; when the
 * requests made for the current page have all failed for lack of a connection, the page is
 * down. One success on the page clears it.
 */
import { useSyncExternalStore } from 'react'

let fails = 0
let oks = 0
let down = false
const subs = new Set()

const emit = () => {
  const now = (fails > 0 && oks === 0) || (typeof navigator !== 'undefined' && navigator.onLine === false)
  if (now === down) return
  down = now
  subs.forEach((f) => f())
}

/** A fetch for the data client: counts successes and connection failures. */
export function watchedFetch(...args) {
  return fetch(...args).then(
    (res) => { oks++; emit(); return res },
    (err) => {
      // a request the app cancelled on purpose isn't a lost connection
      if (err?.name !== 'AbortError') { fails++; emit() }
      throw err
    },
  )
}

/** A new page: start counting again. */
export function newPage() {
  fails = 0
  oks = 0
  emit()
}

if (typeof window !== 'undefined') {
  window.addEventListener('offline', emit)
  window.addEventListener('online', emit)
}

const subscribe = (f) => { subs.add(f); return () => subs.delete(f) }

/** True while the page couldn't load anything for lack of a connection. */
export function useOffline() {
  return useSyncExternalStore(subscribe, () => down, () => false)
}
