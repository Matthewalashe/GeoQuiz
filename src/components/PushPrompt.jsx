import { useEffect, useState } from 'react'
import { AlertOnRegular, DismissRegular } from '@fluentui/react-icons'
import { enablePush, pushState, syncPush } from '../lib/push.js'
import { trackFeature } from '../lib/analytics.js'
import { useWatching } from '../lib/watching.js'
import Mascot from './Mascot.jsx'

const KEY = 'wanda_push_prompt'
const AGAIN = 3 * 864e5 // ask again after three days if they said "Not now"

/**
 * Phone notifications, the X way: once someone is signed in and has looked around, ask once with a
 * friendly card (the browser's own question only comes after they tap "Turn on"). Also keeps this
 * device's subscription saved when notifications are already on.
 */
export default function PushPrompt({ signedIn }) {
  const [show, setShow] = useState(null) // 'off' | 'install'
  const watching = useWatching() // not over a film

  useEffect(() => {
    if (!signedIn) return
    syncPush()
    let last = 0
    try { last = +localStorage.getItem(KEY) || 0 } catch { /* storage blocked */ }
    const state = pushState()
    if ((state !== 'off' && state !== 'install') || Date.now() - last < AGAIN) return
    const t = setTimeout(() => {
      // the install card already asked something this visit: wait for the next one
      // one prompt a visit: today's question or the install card may already have asked something
      try { if (sessionStorage.getItem('wanda_prompted') || document.querySelector('.pl-drop')) return; sessionStorage.setItem('wanda_prompted', 'push') } catch { /* storage blocked */ }
      setShow(state)
    }, 20000)
    return () => clearTimeout(t)
  }, [signedIn])

  function later() {
    try { localStorage.setItem(KEY, String(Date.now())) } catch { /* storage blocked */ }
    setShow(null)
  }
  async function turnOn() {
    trackFeature('push.prompt_accept')
    const s = await enablePush()
    try { localStorage.setItem(KEY, String(Date.now())) } catch { /* storage blocked */ }
    setShow(s === 'on' ? null : s === 'install' ? 'install' : null)
  }

  if (!show || watching) return null
  return (
    <div className="pp" role="dialog" aria-label="Turn on notifications">
      <button type="button" className="pp-x" aria-label="Not now" onClick={later}><DismissRegular /></button>
      <Mascot mood="wave" size={64} className="pp-dafe" />
      <div className="pp-text">
        <b>Don’t miss a thing</b>
        <small>{show === 'install'
          ? 'On iPhone: tap Share, then “Add to Home Screen”. Open Wanda from there to get notifications.'
          : 'Get alerts for messages, orders and replies.'}</small>
        <div className="pp-row">
          {show === 'off' && <button type="button" className="ui-btn ui-btn--primary" onClick={turnOn}><AlertOnRegular /> Turn on</button>}
          <button type="button" className="ui-btn" onClick={later}>{show === 'install' ? 'Got it' : 'Not now'}</button>
        </div>
      </div>
    </div>
  )
}
