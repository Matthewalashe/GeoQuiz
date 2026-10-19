import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  DismissRegular, CheckmarkCircleFilled, TicketDiagonalRegular, CalendarAddRegular, ShareRegular,
  AddRegular, SubtractRegular, LockClosedRegular, PersonRegular, HourglassHalfRegular,
} from '@fluentui/react-icons'
import QRCode from './ui/QRCode.jsx'
import Mascot from './Mascot.jsx'
import ManualPay from './ManualPay.jsx'
import { img } from '../lib/imageOptimizer.js'
import {
  rsvpEvent, buyTickets, checkAnswers, visibleFields, eligibilityProblem, paysInApp, naira, eventWindow, downloadIcs, passPath, checkLink, rememberPass, canScreen, emailPass,
} from '../lib/events.js'
import { trackFeature } from '../lib/analytics.js'

/** One answer box for an organiser's question. */
export function FieldInput({ field, value, onChange, preview = false }) {
  const id = `f-${field.id}`
  const label = <span>{field.label || 'Untitled question'}{field.required && <em aria-hidden="true"> *</em>}</span>
  if (field.type === 'choice' || field.type === 'multi') {
    const opts = (field.options || []).filter((o) => preview || o.trim())
    const multi = field.type === 'multi'
    const list = Array.isArray(value) ? value : []
    return (
      <fieldset className="er-q">
        <legend>{label}</legend>
        <div className="er-opts">
          {opts.map((o, i) => {
            const on = multi ? list.includes(o) : value === o
            return (
              <button key={i} type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={on} className={`er-opt ${on ? 'on' : ''}`}
                onClick={() => onChange(multi ? (on ? list.filter((x) => x !== o) : [...list, o]) : on ? '' : o)}>
                <i className={multi ? 'sq' : ''} aria-hidden="true" />{o || `Option ${i + 1}`}
              </button>
            )
          })}
        </div>
      </fieldset>
    )
  }
  const common = { id, value: value || '', onChange: (e) => onChange(e.target.value), required: field.required && !preview }
  return (
    <label className="er-q" htmlFor={id}>
      {label}
      {field.type === 'long' ? <textarea rows={3} maxLength={1000} {...common} />
        : <input maxLength={field.type === 'text' ? 300 : 120} {...common}
            type={{ email: 'email', phone: 'tel', number: 'number', date: 'date' }[field.type] || 'text'}
            inputMode={field.type === 'phone' ? 'tel' : field.type === 'number' ? 'decimal' : undefined} />}
    </label>
  )
}

/**
 * The RSVP sheet: who's coming, the organiser's questions, tickets (paid in the app when the
 * organiser sells them on Wanda), then a confirmation with the pass.
 */
export default function EventRegister({ event, me, myName, placesLeft, salesOn, onClose, onDone, onShare }) {
  const fields = Array.isArray(event.registration_fields) ? event.registration_fields : []
  const paid = paysInApp(event) && salesOn
  // the host approves each guest: they get a request, not a pass (and need an email to hear back)
  const screened = !!event.require_approval && canScreen(event)
  const needEmail = paid || screened
  const [guest, setGuest] = useState({ name: '', email: '', phone: '' })
  const [answers, setAnswers] = useState({})
  const [qty, setQty] = useState(1)
  const [state, setState] = useState('form') // form | saving | paying | done
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const [ineligible, setIneligible] = useState(null)
  const shown = visibleFields(fields, answers)
  // an answer that rules someone out is shown straight away for choices (no need to finish the form)
  function answer(f, v) {
    const next = { ...answers, [f.id]: v }
    setAnswers(next)
    if ((f.type === 'choice' || f.type === 'multi') && f.rule) { const m = eligibilityProblem(fields, next); if (m) setIneligible(m) }
  }
  const maxQty = Math.max(1, Math.min(10, placesLeft ?? 10))
  const { start } = eventWindow(event)
  const when = start ? start.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }) + (event.start_time ? `, ${start.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}` : '') : ''

  async function submit(e) {
    e.preventDefault()
    setError(null)
    if (!me) {
      if (guest.name.trim().length < 2) return setError('Enter your name')
      if ((needEmail || guest.email.trim()) && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(guest.email.trim())) return setError(paid ? 'Enter your email for the receipt' : screened ? 'Enter your email so the host can send your pass' : 'Check your email address')
    }
    // the organiser's eligibility rules come first: a clear, kind stop
    const sorry = eligibilityProblem(fields, answers)
    if (sorry) { setIneligible(sorry); return }
    const problem = checkAnswers(fields, answers)
    if (problem) return setError(problem)
    const g = me ? null : { name: guest.name.trim(), email: guest.email.trim(), phone: guest.phone.trim() }
    try {
      let id
      if (paid) {
        setState('paying')
        ;({ rsvpId: id } = await buyTickets({ eventId: event.id, qty, answers, guest: g }))
        trackFeature('event.ticket_bought', { qty })
      } else {
        setState('saving')
        ;({ id } = await rsvpEvent(event, 'interested', { answers, guest: g, userId: me }))
        trackFeature('event.rsvp', { status: 'interested', questions: fields.length })
      }
      if (!me && id) rememberPass(event.slug, id)
      // a copy of the pass by email, so a lost phone isn't a lost pass (paying the organiser directly: once they confirm)
      if (!screened && (event.is_free || paid)) emailPass(id)
      setResult({ id })
      setState('done')
      onDone?.({ id, status: 'interested', guest: !me, has_paid: paid, ...(screened ? { approval_status: 'pending' } : {}) })
    } catch (err) {
      setState('form')
      if (err.ineligible) setIneligible(err.message)
      else if (!err.cancelled) setError(err.message)
    }
  }

  const busy = state === 'saving' || state === 'paying'
  const total = Number(event.price) * qty

  if (ineligible) {
    return (
      <div className="er" role="dialog" aria-modal="true" aria-label="Not eligible" onClick={onClose}>
        <div className="er-panel er-done" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="er-x" aria-label="Close" onClick={onClose}><DismissRegular /></button>
          <span className="er-burst er-burst--sorry" aria-hidden="true"><Mascot mood="sad" size={96} /></span>
          <h2>Sorry</h2>
          <p className="er-sub er-sorry">{ineligible}</p>
          <div className="er-done-actions">
            <button type="button" className="ui-btn ui-btn--primary" onClick={onClose}>Close</button>
            <button type="button" className="ui-btn" onClick={() => setIneligible(null)}>I made a mistake</button>
          </div>
        </div>
      </div>
    )
  }

  if (state === 'done' && screened) {
    return (
      <div className="er" role="dialog" aria-modal="true" aria-label="Request sent" onClick={onClose}>
        <div className="er-panel er-done" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="er-x" aria-label="Close" onClick={onClose}><DismissRegular /></button>
          <span className="er-burst er-burst--wait" aria-hidden="true"><HourglassHalfRegular /></span>
          <h2>Request sent</h2>
          <p className="er-sub">{event.title}{when && <><br />{when}</>}</p>
          <div className="er-note">
            <b>The host reviews every guest</b>
            <small>Once you’re approved, your pass appears here and we email it{!me && guest.email.trim() ? ` to ${guest.email.trim()}` : ''}. You’ll also get a notification.</small>
          </div>
          <div className="er-done-actions">
            <div className="er-row">
              {start && <button type="button" className="ui-btn" onClick={() => downloadIcs(event)}><CalendarAddRegular /> Calendar</button>}
              <button type="button" className="ui-btn" onClick={onShare}><ShareRegular /> Share event</button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (state === 'done') {
    const manualPay = !event.is_free && !paid
    return (
      <div className="er" role="dialog" aria-modal="true" aria-label="You're going" onClick={onClose}>
        <div className="er-panel er-done" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="er-x" aria-label="Close" onClick={onClose}><DismissRegular /></button>
          <span className="er-burst" aria-hidden="true"><CheckmarkCircleFilled /></span>
          <h2>{paid ? 'You’re in. Ticket confirmed.' : 'You’re going!'}</h2>
          <p className="er-sub">{event.title}{when && <><br />{when}</>}</p>
          {result?.id && (
            <div className="er-mini">
              <QRCode value={checkLink(event.slug, result.id)} size={112} label="Your pass QR code" />
              <span>
                <small>{paid && qty > 1 ? `Admits ${qty}` : 'Admit one'}</small>
                <b>{me ? myName || 'You' : guest.name.trim()}</b>
                <small>Show this at the door</small>
              </span>
            </div>
          )}
          {manualPay && <ManualPay event={event} rsvp={{ id: result?.id }} onReported={(p) => onDone?.({ id: result?.id, status: 'interested', guest: !me, ...p })} compact />}
          <div className="er-done-actions">
            {result?.id && <Link className="ui-btn ui-btn--gold" to={passPath(event.slug, me ? null : result.id)}><TicketDiagonalRegular /> Open my pass</Link>}
            {!result?.id && !me && <Link className="ui-btn ui-btn--primary" to={`/auth?redirect=${encodeURIComponent(`/pass/${event.slug}/ticket`)}`}>Sign in to get your pass</Link>}
            <div className="er-row">
              {start && <button type="button" className="ui-btn" onClick={() => downloadIcs(event)}><CalendarAddRegular /> Calendar</button>}
              <button type="button" className="ui-btn" onClick={onShare}><ShareRegular /> Invite friends</button>
            </div>
          </div>
          {result?.id && (event.is_free || paid) && (me || guest.email.trim()) && <p className="er-fine er-mailed">We’ve emailed you a copy too{!me && guest.email.trim() ? ` (${guest.email.trim()})` : ''}.</p>}
          {!me && result?.id && <p className="er-fine">Your pass is saved on this device. <Link to={`/auth?redirect=${encodeURIComponent(`/pass/${event.slug}`)}`}>Create an account</Link> to keep all your passes in one place.</p>}
        </div>
      </div>
    )
  }

  return (
    <div className="er" role="dialog" aria-modal="true" aria-label={paid ? 'Get tickets' : 'RSVP'} onClick={busy ? undefined : onClose}>
      <form className="er-panel" onClick={(e) => e.stopPropagation()} onSubmit={submit} noValidate>
        <header className="er-head">
          {event.image_url ? <img src={img(event.image_url, 160)} alt="" /> : <span className="er-thumb"><TicketDiagonalRegular /></span>}
          <span><small>{paid ? 'Get tickets' : 'RSVP'}</small><b>{event.title}</b>{when && <small>{when}</small>}</span>
          <button type="button" className="er-x" aria-label="Close" onClick={onClose} disabled={busy}><DismissRegular /></button>
        </header>

        <div className="er-body">
          {me ? (
            <div className="er-who"><PersonRegular /><span><small>Going as</small><b>{myName || 'You'}</b></span></div>
          ) : (
            <section className="er-sec">
              <h3>Your details</h3>
              <label className="er-q"><span>Full name<em aria-hidden="true"> *</em></span><input autoFocus autoComplete="name" maxLength={60} value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} /></label>
              <label className="er-q"><span>Email{needEmail && <em aria-hidden="true"> *</em>}</span><input type="email" autoComplete="email" inputMode="email" maxLength={120} value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} placeholder={paid ? 'For your receipt and pass' : screened ? 'The host sends your pass here' : 'We’ll email your pass'} /></label>
              <label className="er-q"><span>Phone</span><input type="tel" autoComplete="tel" inputMode="tel" maxLength={30} value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} placeholder="Optional" /></label>
              <p className="er-fine">Have an account? <Link to={`/auth?redirect=${encodeURIComponent(`/pass/${event.slug}`)}`}>Sign in</Link> to keep your pass and get updates.</p>
            </section>
          )}

          {fields.length > 0 && (
            <section className="er-sec">
              <h3>A few questions from the organiser</h3>
              {shown.map((f) => <FieldInput key={f.id} field={f} value={answers[f.id]} onChange={(v) => answer(f, v)} />)}
            </section>
          )}

          {paid && (
            <section className="er-sec">
              <h3>Tickets</h3>
              <div className="er-tix">
                <span><b>{event.title}</b><small>{naira(event.price)} each{placesLeft != null && placesLeft <= 20 ? ` · ${placesLeft} left` : ''}</small></span>
                <div className="er-step" role="group" aria-label="Number of tickets">
                  <button type="button" aria-label="One less" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)}><SubtractRegular /></button>
                  <output aria-live="polite">{qty}</output>
                  <button type="button" aria-label="One more" disabled={qty >= maxQty} onClick={() => setQty((q) => q + 1)}><AddRegular /></button>
                </div>
              </div>
            </section>
          )}
          {error && <p className="er-err" role="alert">{error}</p>}
        </div>

        <footer className="er-foot">
          {paid && <span className="er-total"><small>Total</small><b>{naira(total)}</b></span>}
          {screened && !paid && <small className="er-secure">The host approves each guest before you get a pass.</small>}
          <button className="ui-btn ui-btn--primary er-go" disabled={busy}>
            {state === 'paying' ? 'Waiting for payment…' : state === 'saving' ? 'Saving…' : paid ? <><LockClosedRegular /> Pay {naira(total)}</> : screened ? 'Request to join' : 'Confirm RSVP'}
          </button>
          {paid && <small className="er-secure">Secure payment by Paystack. Card, transfer or USSD.</small>}
        </footer>
      </form>
    </div>
  )
}
