import { useState, useEffect } from 'react'
import { DismissRegular } from '@fluentui/react-icons'
import './ui/ui.css'

const DISMISS_KEY = 'pwa_dismissed'
const VISITS_KEY = 'wanda_visits'
const DISMISS_DAYS = 7 // comes back about once a week for people still in the browser

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true
const isMobile = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
/** How to add Wanda in this browser, when it can't offer the install button itself. */
function howTo() {
  const ua = navigator.userAgent
  if (isIOS()) return 'Tap Share, then “Add to Home Screen”.'
  if (/SamsungBrowser/.test(ua)) return 'Tap the menu (☰), then “Add page to” › “Home screen”.'
  if (/Firefox/.test(ua)) return 'Tap the menu (⋮), then “Install” or “Add to Home screen”.'
  if (/OPR|Opera/.test(ua)) return 'Tap the menu, then “Add to” › “Home screen”.'
  return 'Tap your browser menu (⋮), then “Install app” or “Add to Home screen”.'
}

/** Count a visit once per browser session; returns the total. */
function visits() {
  try {
    if (!sessionStorage.getItem('wanda_counted')) {
      sessionStorage.setItem('wanda_counted', '1')
      localStorage.setItem(VISITS_KEY, String((parseInt(localStorage.getItem(VISITS_KEY) || '0', 10) || 0) + 1))
    }
    return parseInt(localStorage.getItem(VISITS_KEY) || '1', 10)
  } catch { return 1 }
}

/**
 * "Get the app" card. Shown only after real use, a second visit, or a minute into the first 
 * never on a first glance, and it stays away for two weeks once dismissed.
 */
export default function InstallPrompt() {
  const [prompt, setPrompt] = useState(null) // Android/Chrome install event
  // phones without an install button (iPhone, Samsung, Firefox…) get the steps instead
  const [manual, setManual] = useState(() => isMobile())
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (isStandalone()) return
    const dismissed = parseInt(localStorage.getItem(DISMISS_KEY) || '0', 10)
    if (Date.now() - dismissed < DISMISS_DAYS * 864e5) return
    const t = setTimeout(() => {
      setReady(true)
      try { sessionStorage.setItem('wanda_prompted', '1') } catch { /* storage blocked */ } // one prompt per visit (see PushPrompt)
    }, visits() > 1 ? 8000 : 60000)
    const onPrompt = (e) => { e.preventDefault(); setPrompt(e) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => { clearTimeout(t); window.removeEventListener('beforeinstallprompt', onPrompt) }
  }, [])

  const dismiss = () => {
    setPrompt(null); setManual(false)
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch { /* storage blocked */ }
  }

  const install = async () => {
    if (!prompt) return
    prompt.prompt()
    const { outcome } = await prompt.userChoice
    if (outcome === 'accepted') setPrompt(null)
    else dismiss()
  }

  if (!ready || (!prompt && !manual)) return null
  return (
    <div className="install-card" role="dialog" aria-label="Install Wanda">
      <img src="/icon-192.png?v=3" alt="" />
      <div>
        <strong>Get the Wanda app</strong>
        {prompt
          ? <span>Opens instantly from your home screen.</span>
          : <span>{howTo()} It opens like an app and gets notifications.</span>}
      </div>
      {prompt && <button className="ui-btn" onClick={install}>Install</button>}
      <button className="install-x" aria-label="Not now" onClick={dismiss}><DismissRegular /></button>
    </div>
  )
}
