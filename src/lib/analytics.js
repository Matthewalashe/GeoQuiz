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
// robots aren't visitors: search crawlers, link previews and automated browsers run the app for a few seconds and
// would count as guests who left at once (keep in step with BOT_UA in api/track.js)
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|vercel|python|curl|wget|phantom|puppeteer|playwright|selenium|chrome-lighthouse|gtmetrix|pingdom|uptime/i
const isBot = () => { try { return !!navigator.webdriver || BOT_UA.test(navigator.userAgent || '') } catch { return false } }
const enabled = import.meta.env.PROD && typeof window !== 'undefined' && !isBot()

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
  if (top === 'world') return 'games'
  if (top === 'handymen') return 'explore'
  if (['business', 'list-your-business', 'sell'].includes(top)) return 'business'
  if (top === 'messages') return 'messages'
  if (top === 'deals') return 'deals'
  if (['dashboard', 'profile', 'notifications', 'auth', 'rewards', 'achievements'].includes(top)) return 'account'
  if (top === 'admin') return 'admin'
  if (['play', 'game', 'quiz', 'results', 'leaderboard', 'challenge', 'postcards', 'wordgame', 'trivia', 'pinpoint',
    'flagstack', 'puzzle', 'crossword', 'adventure', 'story', 'community'].includes(top)) return 'games'
  return 'other'
}

// Where a visit came from, worked out once when it starts: a campaign tag on the link, the app it opened in
// (Instagram, TikTok and Facebook open links in their own browser), or the site that linked here. Only the
// source's name is kept, never the full address.
const SOCIAL_HOSTS = [
  [/(^|\.)instagram\.com$/, 'instagram'], [/(^|\.)facebook\.com$|^fb\.me$/, 'facebook'], [/(^|\.)tiktok\.com$/, 'tiktok'],
  [/^t\.co$|(^|\.)x\.com$|(^|\.)twitter\.com$/, 'x'], [/(^|\.)linkedin\.com$|^lnkd\.in$/, 'linkedin'], [/(^|\.)youtube\.com$|^youtu\.be$/, 'youtube'],
  [/(^|\.)snapchat\.com$/, 'snapchat'], [/(^|\.)whatsapp\.com$|^wa\.me$/, 'whatsapp'], [/(^|\.)t\.me$|(^|\.)telegram\.org$/, 'telegram'],
  [/(^|\.)threads\.net$/, 'threads'], [/(^|\.)pinterest\./, 'pinterest'], [/(^|\.)reddit\.com$/, 'reddit'],
]
const SEARCH_HOSTS = [[/(^|\.)google\./, 'google'], [/(^|\.)bing\.com$/, 'bing'], [/(^|\.)yahoo\./, 'yahoo'], [/(^|\.)duckduckgo\.com$/, 'duckduckgo'], [/(^|\.)yandex\./, 'yandex']]
function trafficSource() {
  try {
    const q = new URLSearchParams(location.search)
    const utm = (q.get('utm_source') || q.get('ref') || q.get('src') || '').toLowerCase().slice(0, 40)
    const campaign = (q.get('utm_campaign') || '').slice(0, 60) || undefined
    const ua = navigator.userAgent
    const app = /Instagram/i.test(ua) ? 'instagram' : /FBAN|FBAV|FB_IAB/i.test(ua) ? 'facebook' : /BytedanceWebview|musical_ly|TikTok/i.test(ua) ? 'tiktok'
      : /Twitter/i.test(ua) ? 'x' : /Snapchat/i.test(ua) ? 'snapchat' : /LinkedInApp/i.test(ua) ? 'linkedin' : /WhatsApp/i.test(ua) ? 'whatsapp' : null
    let host = null, ref
    try {
      const r = document.referrer ? new URL(document.referrer) : null
      host = r ? r.hostname.replace(/^www\.|^m\.|^l\.|^lm\./, '') : null
      // the page they came from, without its ?query or #part (those can hold private details)
      ref = r ? `${r.origin}${r.pathname}`.slice(0, 240) : undefined
    } catch { /* no referrer */ }
    if (host && (host === location.hostname.replace(/^www\./, '') || /visitnaija\.online$/.test(host))) { host = null; ref = undefined }
    const social = host && SOCIAL_HOSTS.find(([re]) => re.test(host))?.[1]
    const search = host && SEARCH_HOSTS.find(([re]) => re.test(host))?.[1]
    if (utm) return { channel: SOCIAL_HOSTS.some(([, n]) => n === utm) ? 'social' : 'campaign', source: utm, campaign, ref }
    if (app) return { channel: 'social', source: app, campaign, ref }
    if (social) return { channel: 'social', source: social, campaign, ref }
    if (search) return { channel: 'search', source: search, campaign, ref }
    if (host) return { channel: 'referral', source: host.slice(0, 60), campaign, ref }
    if (standalone()) return { channel: 'app', source: 'installed app', campaign, ref }
    return { channel: 'direct', source: 'direct', campaign, ref }
  } catch { return { channel: 'direct', source: 'direct' } }
}

/** How the first visit looked from their side: how long the page took, their connection and screen. */
function firstLook() {
  try {
    const nav = performance.getEntriesByType?.('navigation')?.[0]
    const c = navigator.connection
    return {
      load_ms: nav ? Math.round(nav.domContentLoadedEventEnd || nav.responseEnd || 0) || undefined : undefined,
      net: c?.effectiveType || undefined,
      save_data: c?.saveData || undefined,
      w: window.innerWidth,
      lang: (navigator.language || '').slice(0, 10) || undefined,
    }
  } catch { return {} }
}

function push(event, extra = {}) {
  if (!enabled) { if (import.meta.env.DEV && event !== 'page_time') console.debug('[analytics]', event, extra); return }
  const s = session()
  if (s.fresh && event !== 'session_start') push('session_start', { path: location.pathname, vertical: verticalFor(location.pathname), props: { ...trafficSource(), ...firstLook() } })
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

  // engaged: the first time someone actually does something (taps, types or scrolls) in a visit, and how soon.
  // A visit that ends without it never got past the first screen.
  const t0 = performance.now()
  let engaged = false
  const engage = (how) => {
    if (engaged) return
    engaged = true
    push('engaged', { path: location.pathname, vertical: verticalFor(location.pathname), duration_ms: Math.round(performance.now() - t0), props: { how } })
    flush()
  }
  window.addEventListener('pointerdown', () => engage('tap'), { once: true, passive: true })
  window.addEventListener('keydown', () => engage('key'), { once: true })
  window.addEventListener('scroll', () => { if (window.scrollY > 120) engage('scroll') }, { passive: true })

  window.addEventListener('beforeinstallprompt', () => push('install_prompt', { path: location.pathname }))
  window.addEventListener('appinstalled', () => { push('install', { path: location.pathname }); flush() })
  if (standalone()) {
    try {
      if (!sessionStorage.getItem('wanda_launch')) { sessionStorage.setItem('wanda_launch', '1'); push('launch', { path: location.pathname }) }
    } catch { /* storage blocked */ }
  }

  // noise that isn't Wanda's and can't be fixed here: other sites' scripts (the browser hides their details),
  // the bridge Instagram's and Facebook's in-app browsers inject, and the sign-in library's harmless tab lock
  const NOISE = /^Script error\.?$|ResizeObserver loop|Java object is gone|Lock was stolen by another request|Lock broken by another request|was released because another request stole it/i
  // a code file from the version before a deploy: the page reloads into the new version by itself, so it's an
  // update, not an error (if the reload doesn't fix it, the crash screen still reports it as "Crash: …")
  const STALE = /dynamically imported module|Importing a module script failed|is not a valid JavaScript MIME type|error loading dynamically|ChunkLoadError|Unable to preload/i
  const onError = (message) => {
    const msg = String(message || '').trim()
    if (NOISE.test(msg)) return
    if (!/^(Crash|Didn’t load):/.test(msg) && STALE.test(msg)) { push('feature', { feature: 'app.update_reload', path: location.pathname, props: { message: msg.slice(0, 160) } }); return }
    if (errors++ >= MAX_ERRORS) return
    push('error', { path: location.pathname, props: { message: String(message).slice(0, 300), browser: browserName() } })
  }
  window.addEventListener('error', (e) => onError(e.message || e.error))
  window.addEventListener('unhandledrejection', (e) => onError(e.reason?.message || e.reason))
  // the app has been running a while: a later stale deploy may reload once again
  setTimeout(() => { try { sessionStorage.removeItem('wanda_chunk_reload') } catch { /* storage blocked */ } }, 15000)
  // crashes the app's error screen caught, which never reach window.onerror
  window.addEventListener('wanda:crash', (e) => onError(`Crash: ${e.detail}`))
  // a page that still wouldn't load after the reload: a bad connection, kept apart from real crashes
  window.addEventListener('wanda:loadfail', (e) => onError(`Didn’t load: ${e.detail}`))
  // (a lazy page from an older deploy that fails to load is reloaded by the handler in index.html)
}
