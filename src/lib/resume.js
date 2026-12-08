/**
 * Pick up where you left off. A phone can close Wanda the moment you switch apps (the home-screen
 * app especially), and the home-screen app then reopens at its start page, so a half-filled form
 * looks wiped. We remember the page you were on, and when the app reopens at the start page within
 * 30 minutes, we go straight back to it; the form's saved draft fills it back in.
 */
const KEY = 'wanda_last_page'
const FRESH = 30 * 60e3
const SKIP = /^\/(auth|login|logout|api)\b/

const installed = () => {
  try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true } catch { return false }
}

function remember() {
  try {
    const { pathname, search, hash } = window.location
    if (SKIP.test(pathname)) return
    localStorage.setItem(KEY, JSON.stringify({ path: pathname + search + hash, at: Date.now() }))
  } catch { /* storage blocked */ }
}

/** Call once, before the app draws. */
export function installResume() {
  try {
    const { pathname, search, hash } = window.location
    const last = JSON.parse(localStorage.getItem(KEY) || 'null')
    // only an app reopened at its start page; a link or a page you asked for always wins
    if (installed() && pathname === '/' && !search && !hash && last?.path && last.path !== '/' && Date.now() - last.at < FRESH) {
      window.history.replaceState(window.history.state, '', last.path)
    }
  } catch { /* storage blocked */ }
  // keep it fresh: on every page change, and the moment the app goes to the background
  const { pushState, replaceState } = window.history
  window.history.pushState = function (...a) { const r = pushState.apply(this, a); remember(); return r }
  window.history.replaceState = function (...a) { const r = replaceState.apply(this, a); remember(); return r }
  window.addEventListener('popstate', remember)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') remember() })
  window.addEventListener('pagehide', remember)
  remember()
}
