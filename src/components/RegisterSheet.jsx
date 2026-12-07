/**
 * Register for an event Wanda lists, without leaving Wanda. The organiser's own registration or ticket page opens
 * inside the app where the provider allows it:
 *   Eventbrite: its official embedded checkout (free registrations and paid tickets)
 *   Google Forms, Tally, Typeform: the form itself
 * Anything else can't be shown inside another site, so it opens on the organiser's page.
 */
import { useEffect, useId, useRef, useState } from 'react'
import { DismissRegular, OpenRegular, CheckmarkCircleFilled, TicketDiagonalRegular } from '@fluentui/react-icons'
import './registerSheet.css'

const EB_SCRIPT = 'https://www.eventbrite.com/static/widgets/eb_widgets.js'

/** Which provider a link is, and how (or whether) it can be shown inside Wanda. */
function registerTarget(url) {
  let u
  try { u = new URL(url) } catch { return null }
  const host = u.hostname.replace(/^www\./, '')
  const eb = /(^|\.)eventbrite\.[a-z.]+$/.test(host) && (u.pathname.match(/-(\d{9,})\/?$/) || u.pathname.match(/\/e\/(\d{9,})/))
  if (eb) return { provider: 'Eventbrite', kind: 'eventbrite', eventId: eb[1], url }
  if (host === 'docs.google.com' && u.pathname.startsWith('/forms/')) {
    const embed = new URL(url); embed.searchParams.set('embedded', 'true')
    return { provider: 'Google Forms', kind: 'frame', src: embed.toString(), url }
  }
  if (host === 'forms.gle') return { provider: 'Google Forms', kind: 'frame', src: url, url }
  if (host === 'tally.so') {
    const id = u.pathname.match(/\/(?:r|embed)\/([\w-]+)/)?.[1]
    if (id) return { provider: 'Tally', kind: 'frame', src: `https://tally.so/embed/${id}?alignLeft=1&hideTitle=1&transparentBackground=1&dynamicHeight=1`, url }
  }
  if (/(^|\.)typeform\.com$/.test(host) && u.pathname.includes('/to/')) return { provider: 'Typeform', kind: 'frame', src: url, url }
  return { provider: host, kind: 'away', url }
}

let ebLoading = null
const loadEventbrite = () => {
  if (window.EBWidgets) return Promise.resolve(window.EBWidgets)
  if (!ebLoading) {
    ebLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = EB_SCRIPT; s.async = true
      s.onload = () => (window.EBWidgets ? resolve(window.EBWidgets) : reject(new Error('no widget')))
      s.onerror = () => { ebLoading = null; reject(new Error('blocked')) }
      document.head.appendChild(s)
    })
  }
  return ebLoading
}

export default function RegisterSheet({ event, url, tickets, signedIn, onClose, onRegistered }) {
  const target = registerTarget(url)
  const [state, setState] = useState(target?.kind === 'away' ? 'away' : 'loading') // loading | ready | done | away | failed
  const containerId = `eb-${useId().replace(/[^\w-]/g, '')}` // the element Eventbrite draws its checkout into
  const verb = tickets ? 'Get tickets' : 'Register'
  // the latest callback, without rebuilding Eventbrite's checkout when the page behind re-renders
  const done = useRef(onRegistered)
  useEffect(() => { done.current = onRegistered })

  // Escape closes; the page behind doesn't scroll
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', key)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = overflow }
  }, [onClose])

  // Eventbrite's own checkout, inside the sheet
  useEffect(() => {
    if (target?.kind !== 'eventbrite') return undefined
    let live = true
    loadEventbrite().then((EB) => {
      if (!live) return
      EB.createWidget({
        widgetType: 'checkout', eventId: target.eventId, iframeContainerId: containerId, iframeContainerHeight: 640,
        onOrderComplete: () => { setState('done'); done.current?.() },
      })
      setState('ready')
    }).catch(() => { if (live) setState('failed') })
    return () => { live = false }
  }, [target?.kind, target?.eventId, containerId])

  if (!target) return null
  return (
    <div className="rs" role="dialog" aria-modal="true" aria-label={`${verb}: ${event.title}`} onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rs-panel">
        <header className="rs-head">
          <span className="rs-title"><b>{event.title}</b><small>{target.kind === 'away' ? `${verb} on the organiser’s page` : `${verb} with ${target.provider}, right here on Wanda`}</small></span>
          <a className="rs-icon" href={target.url} target="_blank" rel="noopener noreferrer" title="Open in the browser" aria-label="Open in the browser"><OpenRegular /></a>
          <button type="button" className="rs-icon" onClick={onClose} aria-label="Close"><DismissRegular /></button>
        </header>

        {state === 'done' ? (
          <div className="rs-note">
            <CheckmarkCircleFilled className="rs-ok" aria-hidden="true" />
            <h3>You’re registered</h3>
            <p>Your confirmation comes from {target.provider} by email.{signedIn ? ' It’s in your plans on Wanda too, and we’ll remind you before it starts.' : ''}</p>
            <button type="button" className="ui-btn ui-btn--primary" onClick={onClose}>Done</button>
          </div>
        ) : state === 'away' || state === 'failed' ? (
          <div className="rs-note">
            <TicketDiagonalRegular className="rs-ok" aria-hidden="true" />
            <h3>{state === 'failed' ? `${target.provider} wouldn’t open here` : `${verb} on ${target.provider}`}</h3>
            <p>{state === 'failed' ? 'It opens in your browser instead.' : 'The organiser takes registrations on their own page. It opens in your browser.'}{signedIn ? ' It’s in your plans on Wanda, and we’ll remind you before it starts.' : ''}</p>
            <a className="ui-btn ui-btn--gold" href={target.url} target="_blank" rel="noopener noreferrer" onClick={() => done.current?.()}>{verb} on {target.provider} <OpenRegular /></a>
          </div>
        ) : (
          <div className="rs-body">
            {state === 'loading' && <div className="rs-loading" aria-live="polite"><span className="rs-spin" aria-hidden="true" /> Opening {target.provider}…</div>}
            {target.kind === 'eventbrite'
              ? <div id={containerId} className="rs-eb" />
              : <iframe className="rs-frame" title={`${verb}: ${event.title}`} src={target.src} onLoad={() => setState('ready')} allow="payment" />}
          </div>
        )}
      </div>
    </div>
  )
}
