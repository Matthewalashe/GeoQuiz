import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { DismissRegular, ArrowDownloadRegular, OpenRegular, ShareIosRegular, AddSquareRegular, CheckmarkRegular } from '@fluentui/react-icons'
import { supabase, ensureProfile } from '../lib/supabase.js'
import { trackFeature } from '../lib/analytics.js'
import { useWatching } from '../lib/watching.js'
import './getwanda.css'

// One gentle nudge per visit, never over today's question: get the app, or (for a guest who keeps
// coming back) sign up. Each picks the fewest taps the phone allows.
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''
const KEY = { visits: 'wanda_visits', install: 'pwa_dismissed', signup: 'wanda_signup_dismissed' }
const REST_DAYS = { install: 5, signup: 4 }

const ua = () => navigator.userAgent || ''
const isIOS = () => /iPad|iPhone|iPod/.test(ua()) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isAndroid = () => /Android/i.test(ua())
const isMobile = () => isIOS() || isAndroid() || /Mobile/i.test(ua())
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
/** The app a link was opened inside (they cannot install web apps), or null. */
function inAppBrowser() {
  const s = ua()
  if (/Instagram/i.test(s)) return 'Instagram'
  if (/FBAN|FBAV|FB_IAB/i.test(s)) return 'Facebook'
  if (/musical_ly|TikTok|BytedanceWebview/i.test(s)) return 'TikTok'
  if (/Twitter/i.test(s)) return 'X'
  if (/LinkedInApp/i.test(s)) return 'LinkedIn'
  if (/Snapchat/i.test(s)) return 'Snapchat'
  if (isAndroid() && /; wv\)/.test(s)) return 'this app'
  return null
}
const rested = (k, days) => { try { return Date.now() - Number(localStorage.getItem(k) || 0) > days * 864e5 } catch { return true } }
const rest = (k) => { try { localStorage.setItem(k, String(Date.now())) } catch { /* storage blocked */ } }
function visits() {
  try {
    if (!sessionStorage.getItem('wanda_counted')) {
      sessionStorage.setItem('wanda_counted', '1')
      localStorage.setItem(KEY.visits, String((Number(localStorage.getItem(KEY.visits)) || 0) + 1))
    }
    return Number(localStorage.getItem(KEY.visits)) || 1
  } catch { return 1 }
}
/** Open this page in the phone's real browser, out of Instagram and friends. */
function openOutside() {
  const here = location.href
  if (isAndroid()) location.href = `intent://${here.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(here)};end`
  else location.href = `x-safari-${here}`
}

export default function GetWanda({ signedIn, authReady, paused: held = false }) {
  const paused = useWatching() || held // not over a film
  const [mode, setMode] = useState(null) // install | ios | inapp | manual | signup
  const [steps, setSteps] = useState(false)
  const [done, setDone] = useState(false)
  const prompt = useRef(null)
  const gBtn = useRef(null)

  // Chrome on Android offers its own install box; keep it for our button
  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); prompt.current = e }
    window.addEventListener('beforeinstallprompt', onPrompt)
    const onInstalled = () => { setDone(true); setTimeout(() => setMode(null), 2500) }
    window.addEventListener('appinstalled', onInstalled)
    return () => { window.removeEventListener('beforeinstallprompt', onPrompt); window.removeEventListener('appinstalled', onInstalled) }
  }, [])

  // decide what (if anything) to offer, once per visit, after people have had a look around
  useEffect(() => {
    if (!authReady || mode) return undefined
    try { if (sessionStorage.getItem('wanda_prompted')) return undefined } catch { /* storage blocked */ }
    const n = visits()
    const t = setTimeout(function check() {
      if (paused || document.querySelector('.pl-drop')) { setTimeout(check, 8000); return } // today's question first
      const standalone = isStandalone()
      let next = null
      if (!signedIn && n >= 2 && (standalone || !rested(KEY.install, REST_DAYS.install) || n % 2 === 0) && rested(KEY.signup, REST_DAYS.signup)) next = 'signup'
      else if (!standalone && isMobile() && rested(KEY.install, REST_DAYS.install)) {
        next = inAppBrowser() ? 'inapp' : prompt.current ? 'install' : isIOS() ? 'ios' : 'manual'
      }
      if (!next) return
      try { sessionStorage.setItem('wanda_prompted', '1') } catch { /* storage blocked */ }
      setMode(next); trackFeature('getapp.show', { mode: next, visits: n })
    }, n > 1 ? 25000 : 75000)
    return () => clearTimeout(t)
  }, [authReady, signedIn, paused, mode])

  // Google's own one-tap button for sign-up
  useEffect(() => {
    if (mode !== 'signup' || !GOOGLE_CLIENT_ID || !gBtn.current) return
    const draw = () => {
      const g = window.google?.accounts?.id
      if (!g || !gBtn.current) return
      g.initialize({ client_id: GOOGLE_CLIENT_ID, callback: onGoogle, ux_mode: 'popup', itp_support: true, cancel_on_tap_outside: true })
      g.renderButton(gBtn.current, { type: 'standard', theme: 'filled_black', size: 'large', text: 'continue_with', shape: 'pill', width: Math.min(gBtn.current.offsetWidth || 300, 360) })
    }
    if (window.google?.accounts?.id) { draw(); return }
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = draw
    document.head.appendChild(s)
  }, [mode])

  async function onGoogle(res) {
    if (!res?.credential) return
    const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: res.credential })
    if (error) return
    try { await ensureProfile(data.user) } catch { /* the app retries on its next load */ }
    trackFeature('getapp.signup', { via: 'google' })
    setDone(true); setTimeout(() => setMode(null), 2200)
  }

  if (!mode || paused) return null
  const close = () => { rest(mode === 'signup' ? KEY.signup : KEY.install); trackFeature('getapp.dismiss', { mode }); setMode(null); setSteps(false) }
  async function install() {
    const p = prompt.current
    if (!p) { setMode(isIOS() ? 'ios' : 'manual'); return }
    trackFeature('getapp.install_tap')
    p.prompt()
    const { outcome } = await p.userChoice
    prompt.current = null
    if (outcome === 'accepted') setDone(true); else close()
  }

  if (done) return <aside className="gw gw--done" role="status"><span className="gw-ok"><CheckmarkRegular /></span><b>{mode === 'signup' ? 'You’re in. Welcome to Wanda.' : 'Wanda is on your home screen.'}</b></aside>

  if (steps) return (
    <aside className="gw gw--steps" role="dialog" aria-label="Add Wanda to your iPhone">
      <b className="gw-title">Add Wanda to your iPhone</b>
      <button type="button" className="gw-x" aria-label="Close" onClick={close}><DismissRegular /></button>
      <ol className="gw-steps">
        <li><span className="gw-ico"><ShareIosRegular /></span><span><span>Tap the <b>Share</b> button in Safari</span><small>The square with an arrow, at the bottom of the screen (or under ••• )</small></span></li>
        <li><span className="gw-ico"><AddSquareRegular /></span><span><span>Tap <b>Add to Home Screen</b></span><small>Scroll down the list if you don’t see it</small></span></li>
        <li><span className="gw-ico gw-ico--logo"><img src="/icon-192.png?v=3" alt="" /></span><span><span>Tap <b>Add</b></span><small>Wanda appears on your home screen, like any app</small></span></li>
      </ol>
      <span className="gw-arrow" aria-hidden="true" />
    </aside>
  )

  const app = inAppBrowser()
  const COPY = {
    install: ['Put Wanda on your phone', 'One tap. No app store, no waiting, almost no space.', <><ArrowDownloadRegular /> Add Wanda</>, install],
    ios: ['Put Wanda on your iPhone', 'Three quick taps, no App Store needed.', 'Show me how', () => { setSteps(true); trackFeature('getapp.ios_steps') }],
    inapp: ['Get the Wanda app', `${app} can’t add apps. Open Wanda in your browser, then add it in one tap.`, <><OpenRegular /> Open in {isIOS() ? 'Safari' : 'Chrome'}</>, () => { trackFeature('getapp.open_outside', { app }); openOutside() }],
    manual: ['Put Wanda on your phone', 'In your browser menu (⋮), tap “Install app” or “Add to Home screen”.', null, null],
    signup: ['Welcome back', 'Sign up free to keep your streak, coins and saved places.', null, null],
  }
  const [title, line, cta, act] = COPY[mode]
  return (
    <aside className={`gw gw--${mode}`} role="dialog" aria-label={title}>
      <img className="gw-logo" src="/icon-192.png?v=3" alt="" />
      <div className="gw-text"><b>{title}</b><span>{line}</span></div>
      <button type="button" className="gw-x" aria-label="Not now" onClick={close}><DismissRegular /></button>
      {mode === 'signup' ? (
        <div className="gw-actions">
          {GOOGLE_CLIENT_ID && <div ref={gBtn} className="gw-google" />}
          <Link to="/auth?mode=signup" className="gw-alt" onClick={() => { trackFeature('getapp.signup_tap'); setMode(null) }}>{GOOGLE_CLIENT_ID ? 'Use email instead' : 'Sign up free'}</Link>
        </div>
      ) : cta && <button type="button" className="gw-go" onClick={act}>{cta}</button>}
    </aside>
  )
}
