/**
 * First-party usage analytics → /api/track → Supabase (see supabase/analytics.sql).
 * Records page views, time actually spent on each page (tab visible), features used,
 * PWA installs and launches, and errors. No cookies, no third parties, no IP stored.
 *
 *   trackPage(path): on every route change (App does this)
 *   trackFeature('world.flying_car'): when someone uses something worth counting
 */

const ENDPOINT = '/api/track'
const FLUSH_MS = 20000
const SESSION_GAP_MS = 30 * 60 * 1000
const MAX_ERRORS = 5
const enabled = import.meta.env.PROD && typeof window !== 'undefined'

let queue = []
let token = null
let current = null // { path, vertical, since, visibleMs }
let errors = 0

function randomId() {
  const b = new Uint8Array(16)
  crypto.getRandomValues(b)
  return btoa(String.fromCharCode(...b)).replace(/[+/=]/g, (c) => (c === '+' ? '-' : c === '/' ? '_' : '')).slice(0, 22)
}

function store(key, make) {
  try {
    let v = localStorage.getItem(key)
    if (!v) { v = make(); localStorage.setItem(key, v) }
    return v
  } catch { return make() }
}

const deviceId = enabled ? store('wanda_did', randomId) : 'dev'

function session() {
  const now = Date.now()
  let s = null
  try { s = JSON.parse(localStorage.getItem('wanda_sess') || 'null') } catch { /* corrupted */ }
  const fresh = !s || now - s.last > SESSION_GAP_MS
  if (fresh) s = { id: randomId(), last: now }
  s.last = now
  try { localStorage.setItem('wanda_sess', JSON.stringify(s)) } catch { /* storage blocked */ }
  return { id: s.id, fresh }
}

const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true

function platform() {
  const ua = navigator.userAgent
  if (/Android/i.test(ua)) return 'android'
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  if (/Windows/i.test(ua)) return 'windows'
  if (/Macintosh/i.test(ua)) return 'mac'
  if (/Linux/i.test(ua)) return 'linux'
  return 'other'
}

/** Browser and major version only ("Safari 15 ios"), so an error can be traced to old phones. */
function browserName() {
  const ua = navigator.userAgent
  const m = ua.match(/(Edg|OPR|SamsungBrowser|CriOS|FxiOS|Firefox|Chrome)\/(\d+)/) || ua.match(/Version\/(\d+)(?:\.\d+)*.*Safari/)
  const name = !m ? 'other' : m.length === 3 ? { Edg: 'Edge', OPR: 'Opera', CriOS: 'Chrome', FxiOS: 'Firefox' }[m[1]] || m[1] : 'Safari'
  const version = !m ? '' : m.length === 3 ? m[2] : m[1]
  return `${name} ${version} ${platform()}`.replace(/\s+/g, ' ').trim()
}

/** Which part of Wanda a path belongs to. */
export function verticalFor(path = '/') {
  if (path === '/') return 'home'
  const top = path.split('/')[1]
  if (['explore', 'map', 'discovery', 'search'].includes(top)) return 'explore'
  if (top === 'pass') return 'events'
  if (top === 'world') return 'world'
  if (top === 'handymen') return 'artisans'
  if (['business', 'list-your-business'].includes(top)) return 'business'
  if (top === 'messages') return 'messages'
  if (top === 'deals') return 'deals'
  if (['dashboard', 'profile', 'notifications', 'auth', 'rewards', 'achievements'].includes(top)) return 'account'
  if (top === 'admin') return 'admin'
  if (['play', 'game', 'quiz', 'results', 'leaderboard', 'challenge', 'postcards', 'wordgame', 'trivia', 'pinpoint',
    'flagstack', 'puzzle', 'crossword', 'adventure', 'story', 'community'].includes(top)) return 'games'
  return 'other'
}

function push(event, extra = {}) {
  if (!enabled) { if (import.meta.env.DEV && event !== 'page_time') console.debug('[analytics]', event, extra); return }
  const s = session()
  if (s.fresh && event !== 'session_start') push('session_start', { path: location.pathname, vertical: verticalFor(location.pathname) })
  queue.push({ t: Date.now(), device_id: deviceId, session_id: s.id, event, standalone: standalone(), platform: platform(), ...extra })
  if (queue.length >= 40) flush()
}

function flush(useBeacon = false) {
  if (!queue.length) return
  const body = JSON.stringify({ token, events: queue.splice(0, 60) })
  if (useBeacon && navigator.sendBeacon) {
    navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }))
  } else {
    fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
  }
  if (queue.length) flush(useBeacon)
}

/** Close the time counter for the page being left (only visible time counts). */
function endPage() {
  if (!current) return
  const visibleMs = current.visibleMs + (document.visibilityState === 'visible' ? Date.now() - current.since : 0)
  if (visibleMs >= 1000) push('page_time', { path: current.path, vertical: current.vertical, duration_ms: visibleMs })
  current = null
}

export function trackPage(path) {
  if (current?.path === path) return
  endPage()
  const vertical = verticalFor(path)
  current = { path, vertical, since: Date.now(), visibleMs: 0 }
  push('page_view', { path, vertical })
}

export function trackFeature(feature, props) {
  push('feature', { feature, path: location.pathname, vertical: verticalFor(location.pathname), ...(props ? { props } : {}) })
}

/** The signed-in user's access token, so events can be tied to the account (verified on the server). */
export function setAnalyticsToken(t) { token = t || null }

if (enabled) {
  document.addEventListener('visibilitychange', () => {
    if (!current) return
    if (document.visibilityState === 'hidden') {
      current.visibleMs += Date.now() - current.since
      // report the time so far, then keep counting from zero if they come back
      const { path, vertical, visibleMs } = current
      if (visibleMs >= 1000) push('page_time', { path, vertical, duration_ms: visibleMs })
      current.visibleMs = 0
      flush(true)
    } else {
      current.since = Date.now()
    }
  })
  window.addEventListener('pagehide', () => { endPage(); flush(true) })
  setInterval(() => flush(), FLUSH_MS)

  // live now: tell the server this device is on Wanda, every 45 s while the page is on screen
  const ping = () => {
    if (document.visibilityState !== 'visible') return
    const path = location.pathname
    const body = JSON.stringify({ token, ping: { device_id: deviceId, path, vertical: verticalFor(path), platform: platform(), standalone: standalone() } })
    fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {})
  }
  setTimeout(ping, 3000)
  setInterval(ping, 45000)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') ping() })

  window.addEventListener('beforeinstallprompt', () => push('install_prompt', { path: location.pathname }))
  window.addEventListener('appinstalled', () => { push('install', { path: location.pathname }); flush() })
  if (standalone()) {
    try {
      if (!sessionStorage.getItem('wanda_launch')) { sessionStorage.setItem('wanda_launch', '1'); push('launch', { path: location.pathname }) }
    } catch { /* storage blocked */ }
  }

  const onError = (message) => {
    if (errors++ >= MAX_ERRORS) return
    push('error', { path: location.pathname, props: { message: String(message).slice(0, 300), browser: browserName() } })
  }
  window.addEventListener('error', (e) => onError(e.message || e.error))
  window.addEventListener('unhandledrejection', (e) => onError(e.reason?.message || e.reason))
  // the app has been running a while: a later stale deploy may reload once again
  setTimeout(() => { try { sessionStorage.removeItem('wanda_chunk_reload') } catch { /* storage blocked */ } }, 15000)
  // crashes the app's error screen caught, which never reach window.onerror
  window.addEventListener('wanda:crash', (e) => onError(`Crash: ${e.detail}`))
  // a lazy page from an older deploy failed to load: reload once to pick up the new files
  window.addEventListener('vite:preloadError', () => {
    try {
      if (!sessionStorage.getItem('wanda_chunk_reload')) { sessionStorage.setItem('wanda_chunk_reload', '1'); location.reload() }
    } catch { /* storage blocked */ }
  })
}
