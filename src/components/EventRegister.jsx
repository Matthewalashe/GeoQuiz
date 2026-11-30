import { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import {
  DismissRegular, CheckmarkCircleFilled, TicketDiagonalRegular, CalendarAddRegular, ShareRegular,
  AddRegular, SubtractRegular, LockClosedRegular, PersonRegular, HourglassHalfRegular, StarFilled, StarRegular, ArrowLeftRegular, TagRegular,
} from '@fluentui/react-icons'
import QRCode from './ui/QRCode.jsx'
import TicketTag from './ui/TicketTag.jsx'
import Mascot from './Mascot.jsx'
import ManualPay from './ManualPay.jsx'
import { FileField } from './FormFile.jsx'
import { supabase } from '../lib/supabase.js'

import { img } from '../lib/imageOptimizer.js'
import {
  rsvpEvent, buyTickets, checkTicketPayment, checkAnswers, visibleFields, eligibilityProblem, pagesOf, isOther, OTHER_PREFIX, currentPrice, priceNote, paysInApp, naira, eventWindow, downloadIcs, passPath, checkLink, rememberPass, canScreen, emailPass,
  ticketTypes, quoteTickets, quoteProblem, typesLeft,
} from '../lib/events.js'
import { trackFeature } from '../lib/analytics.js'
import JoinWanda from './JoinWanda.jsx'
import { loadDraft, saveDraft, saveLocalDraft, clearDraft } from '../lib/drafts.js'
import { toast } from '../lib/share.js'

/** A quiet invitation to make something of their own, after they've RSVP'd. */
function HostNudge() {
  return (
    <p className="er-nudge">
      Planning something? <Link to="/pass/create">Host an event</Link> · <Link to="/dashboard?tab=events">Take bookings</Link> · <Link to="/list-your-business">List your business</Link>
    </p>
  )
}

/** One answer box for an organiser's question (every Google Forms-style type). */
export function FieldInput({ field, value, onChange, preview = false, scopeId }) {
  const id = `f-${field.id}`
  const label = <span>{field.label || 'Untitled question'}{field.required && <em aria-hidden="true"> *</em>}</span>
  const help = field.help ? <small className="er-help">{field.help}</small> : null
  if (field.type === 'section') {
    return <div className="er-section"><b>{field.label || 'Untitled section'}</b>{field.help && <p>{field.help}</p>}</div>
  }
  if (field.type === 'file') return <FileField field={field} value={value} onChange={onChange} scopeId={scopeId} label={<>{label}{help}</>} preview={preview} />

  if (field.type === 'choice' || field.type === 'multi') {
    const opts = (field.options || []).filter((o) => preview || o.trim())
    const multi = field.type === 'multi'
    const list = Array.isArray(value) ? value : []
    const otherVal = multi ? list.find(isOther) : isOther(value) ? value : null
    const otherOn = otherVal != null
    const setOther = (text) => {
      const v = OTHER_PREFIX + text
      onChange(multi ? [...list.filter((x) => !isOther(x)), v] : v)
    }
    return (
      <fieldset className="er-q">
        <legend>{label}</legend>
        {help}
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
          {field.other && (
            <button type="button" role={multi ? 'checkbox' : 'radio'} aria-checked={otherOn} className={`er-opt ${otherOn ? 'on' : ''}`}
              onClick={() => (otherOn ? onChange(multi ? list.filter((x) => !isOther(x)) : '') : setOther(''))}>
              <i className={multi ? 'sq' : ''} aria-hidden="true" />Other
            </button>
          )}
        </div>
        {field.other && otherOn && (
          <input className="er-other" autoFocus maxLength={120} placeholder="Type your answer" aria-label={`${field.label}: other`}
            value={otherVal.slice(OTHER_PREFIX.length)} onChange={(e) => setOther(e.target.value)} />
        )}
      </fieldset>
    )
  }

  if (field.type === 'select') {
    return (
      <label className="er-q" htmlFor={id}>
        {label}
        {help}
        <select id={id} value={value || ''} onChange={(e) => onChange(e.target.value)} className={value ? '' : 'is-empty'}>
          <option value="">Choose</option>
          {(field.options || []).filter((o) => preview || o.trim()).map((o, i) => <option key={i} value={o}>{o || `Option ${i + 1}`}</option>)}
        </select>
      </label>
    )
  }

  if (field.type === 'scale') {
    const lo = field.min ?? 1, hi = field.max ?? 5
    const nums = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
    return (
      <fieldset className="er-q">
        <legend>{label}</legend>
        {help}
        <div className="er-scale" role="radiogroup" aria-label={field.label}>
          {nums.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={String(value) === String(n)} className={String(value) === String(n) ? 'on' : ''}
              onClick={() => onChange(String(value) === String(n) ? '' : String(n))}>{n}</button>
          ))}
        </div>
        {(field.minLabel || field.maxLabel) && <div className="er-scale-ends"><small>{field.minLabel}</small><small>{field.maxLabel}</small></div>}
      </fieldset>
    )
  }

  if (field.type === 'rating') {
    const n = Number(value) || 0
    return (
      <fieldset className="er-q">
        <legend>{label}</legend>
        {help}
        <div className="er-stars" role="radiogroup" aria-label={field.label}>
          {Array.from({ length: field.max || 5 }, (_, i) => i + 1).map((s) => (
            <button key={s} type="button" role="radio" aria-checked={n === s} aria-label={`${s} star${s === 1 ? '' : 's'}`} className={s <= n ? 'on' : ''}
              onClick={() => onChange(n === s ? '' : String(s))}>{s <= n ? <StarFilled /> : <StarRegular />}</button>
          ))}
        </div>
      </fieldset>
    )
  }

  const common = { id, value: value || '', onChange: (e) => onChange(e.target.value), required: field.required && !preview }
  return (
    <label className="er-q" htmlFor={id}>
      {label}
      {help}
      {field.type === 'long' ? <textarea rows={3} maxLength={1000} {...common} />
        : <input maxLength={field.type === 'text' ? 300 : 120} {...common}
            type={{ email: 'email', phone: 'tel', number: 'number', date: 'date', time: 'time' }[field.type] || 'text'}
            inputMode={field.type === 'phone' ? 'tel' : field.type === 'number' ? 'decimal' : undefined} />}
    </label>
  )
}

/**
 * The RSVP sheet: who's coming, the organiser's questions, tickets (paid in the app when the
 * organiser sells them on Wanda), then a confirmation with the pass.
 */
// Wanda passwords: at least 8 characters with a capital, a small letter, a number and a symbol
// (the same rule as the sign-up page; Supabase refuses anything else)
const PW_RULES = [[/.{8,}/, '8 or more characters'], [/[A-Z]/, 'a capital letter'], [/[a-z]/, 'a small letter'], [/[0-9]/, 'a number'], [/[^A-Za-z0-9]/, 'a symbol, like ! or @']]
const pwProblem = (pw) => { const miss = PW_RULES.find(([re]) => !re.test(pw || '')); return miss ? `Your password needs ${miss[1]}` : null }

export default function EventRegister({ event, me, myName, placesLeft, salesOn, onClose, onDone, onShare, startQty = 1, startTicket = null }) {
  const fields = Array.isArray(event.registration_fields) ? event.registration_fields : []
  const paid = paysInApp(event) && salesOn
  // the host approves each guest: they get a request, not a pass (and need an email to hear back)
  const screened = !!event.require_approval && canScreen(event)
  const needEmail = paid || screened
  const [guest, setGuest] = useState({ name: '', email: '', phone: '' })
  const [answers, setAnswers] = useState({})
  const [qty, setQty] = useState(() => Math.max(1, Math.min(10, Number(startQty) || 1)))
  // ticket types (Regular, VIP…) and a promo code; the server works out the total (event_quote)
  const types = ticketTypes(event)
  const [left, setLeft] = useState({})
  const [ticket, setTicket] = useState(() => (types.some((t) => t.id === startTicket) ? startTicket : types[0]?.id || null))
  const [codeOpen, setCodeOpen] = useState(false)
  const [codeText, setCodeText] = useState('')
  const [code, setCode] = useState(null) // the applied code
  const [codeErr, setCodeErr] = useState(null)
  const [quote, setQuote] = useState(null)
  const [state, setState] = useState('form') // form | saving | paying | confirming | done
  const [waiting, setWaiting] = useState(null) // a payment on its way: { id, reference, slow }
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const [ineligible, setIneligible] = useState(null)
  const collect = event.collect || {}
  const needPhone = !!collect.phone
  const [mine, setMine] = useState({ email: '', phone: '' }) // a signed-in guest's details for the organiser
  const [account, setAccount] = useState({ on: false, password: '' }) // a guest making a Wanda account as they RSVP
  const [made, setMade] = useState(false)
  const [accountNote, setAccountNote] = useState('')
  const full = placesLeft === 0
  const waitlisting = full && !!event.allow_waitlist && !paid
  useEffect(() => {
    if (!me || !supabase) return
    supabase.auth.getSession().then(({ data }) => setMine((m) => ({ ...m, email: m.email || data.session?.user?.email || '' })))
    supabase.from('profiles').select('phone').eq('id', me).maybeSingle().then(({ data }) => { if (data?.phone) setMine((m) => ({ ...m, phone: m.phone || data.phone })) }, () => {})
  }, [me])
  const shown = visibleFields(fields, answers)
  // sections split the form into pages, like Google Forms: your details and the first questions come first
  const pages = pagesOf(shown)
  const [page, setPage] = useState(0)
  const pg = Math.min(page, pages.length - 1)
  const last = pg === pages.length - 1

  // save and finish later: pick up where they left off, and keep everything on this device as they type
  const [resumed, setResumed] = useState(false)
  const [draftReady, setDraftReady] = useState(false)
  useEffect(() => {
    let live = true
    loadDraft(event.id, !!me).then((d) => {
      if (!live) return
      if (d) {
        setAnswers(d.answers || {})
        if (d.contact) (me ? setMine((m) => ({ email: d.contact.email || m.email, phone: d.contact.phone || m.phone })) : setGuest((g) => ({ ...g, ...d.contact })))
        setPage(d.page || 0)
        setResumed(true)
      }
      setDraftReady(true)
    }).catch(() => setDraftReady(true))
    return () => { live = false }
  }, [event.id, me])
  const draftNow = () => ({ answers, contact: me ? { email: mine.email, phone: mine.phone } : { name: guest.name, email: guest.email, phone: guest.phone }, page: pg })
  useEffect(() => {
    if (draftReady && state === 'form') saveLocalDraft(event.id, draftNow())
  }, [answers, guest, mine, pg, draftReady]) // eslint-disable-line react-hooks/exhaustive-deps
  async function later() {
    const where = await saveDraft(event.id, draftNow(), !!me)
    trackFeature('event.form_saved', { where })
    toast(where === 'account' ? 'Saved. Finish it anytime from your dashboard.' : 'Saved on this phone. Open this event again to finish.')
    onClose()
  }
  async function startOver() {
    await clearDraft(event.id, !!me)
    setAnswers({}); setPage(0); setResumed(false)
    if (!me) setGuest({ name: '', email: '', phone: '' })
  }
  const bodyRef = useRef(null)
  // an answer that rules someone out is shown straight away for choices (no need to finish the form)
  function answer(f, v) {
    // functional update: two quick taps in a row must both count
    setAnswers((a) => ({ ...a, [f.id]: v }))
    if (['choice', 'multi', 'select'].includes(f.type) && f.rule) { const m = eligibilityProblem([f], { [f.id]: v }); if (m) setIneligible(m) }
  }
  const typeLeft = ticket != null && left[ticket] != null ? left[ticket] : null
  const maxQty = Math.max(1, Math.min(10, placesLeft ?? 10, typeLeft ?? 10))
  useEffect(() => {
    if (!paid || !types.length) return undefined
    let live = true
    typesLeft(event.id).then((l) => {
      if (!live) return
      setLeft(l)
      // start on the first type that isn't sold out
      setTicket((cur) => (cur && l[cur] !== 0 ? cur : types.find((t) => l[t.id] !== 0)?.id || cur))
    }).catch(() => {})
    return () => { live = false }
  }, [event.id, paid]) // eslint-disable-line react-hooks/exhaustive-deps
  // the exact total from the server whenever the ticket, how many or the code changes
  useEffect(() => {
    if (!paid) return undefined
    let live = true
    const t = setTimeout(() => {
      quoteTickets({ eventId: event.id, ticket, qty, code }).then((q) => { if (live) setQuote(q) }).catch(() => { if (live) setQuote(null) })
    }, 250)
    return () => { live = false; clearTimeout(t) }
  }, [paid, event.id, ticket, qty, code])
  async function applyCode() {
    const c = codeText.trim().toUpperCase()
    if (!c) return
    setCodeErr(null)
    try {
      const q = await quoteTickets({ eventId: event.id, ticket, qty, code: c })
      if (!q?.ok) { setCodeErr(quoteProblem(q)); return }
      setCode(c); setQuote(q); setCodeOpen(false)
      trackFeature('event.promo_applied', { free: q.amount === 0 })
    } catch (e) { setCodeErr(e.message) }
  }
  const { start } = eventWindow(event)
  const when = start ? start.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }) + (event.start_time ? `, ${start.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}` : '') : ''

  const emailOk = (v) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.trim())
  /** What's wrong with the name, email and phone part, or null. */
  function contactProblem() {
    if (!me) {
      if (guest.name.trim().length < 2) return 'Enter your name'
      if ((needEmail || collect.email || account.on || guest.email.trim()) && !emailOk(guest.email)) return paid ? 'Enter your email for the receipt' : screened ? 'Enter your email so the host can send your pass' : account.on ? 'Enter your email for your account' : 'Check your email address'
      if (needPhone && guest.phone.replace(/\D/g, '').length < 7) return 'The organiser needs your phone number'
    } else {
      if (collect.email && !emailOk(mine.email)) return 'The organiser needs your email'
      if (needPhone && mine.phone.replace(/\D/g, '').length < 7) return 'The organiser needs your phone number'
    }
    return null
  }
  const toTop = () => { try { bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' }) } catch { /* old browser */ } }
  /** Next page: this page has to be complete first. */
  function next() {
    setError(null)
    const problem = (pg === 0 && contactProblem()) || null
    if (problem) return setError(problem)
    const sorry = eligibilityProblem(pages[pg].fields, answers)
    if (sorry) { setIneligible(sorry); return }
    const missing = checkAnswers(pages[pg].fields, answers)
    if (missing) return setError(missing)
    setPage(pg + 1); toTop()
  }
  function back() { setError(null); setPage(Math.max(0, pg - 1)); toTop() }

  async function submit(e) {
    e.preventDefault()
    setError(null)
    if (!last) { next(); return }
    if (!me) {
      if (guest.name.trim().length < 2) return setError('Enter your name')
      if ((needEmail || collect.email || account.on || guest.email.trim()) && !emailOk(guest.email)) return setError(paid ? 'Enter your email for the receipt' : screened ? 'Enter your email so the host can send your pass' : account.on ? 'Enter your email for your account' : 'Check your email address')
      if (needPhone && guest.phone.replace(/\D/g, '').length < 7) return setError('The organiser needs your phone number')
    } else {
      if (collect.email && !emailOk(mine.email)) return setError('The organiser needs your email')
      if (needPhone && mine.phone.replace(/\D/g, '').length < 7) return setError('The organiser needs your phone number')
    }
    // the organiser's eligibility rules come first: a clear, kind stop
    const sorry = eligibilityProblem(fields, answers)
    if (sorry) { setIneligible(sorry); return }
    const problem = checkAnswers(fields, answers)
    if (problem) return setError(problem)
    const g = me
      ? (collect.email || collect.phone ? { email: collect.email ? mine.email.trim() : '', phone: collect.phone ? mine.phone.trim() : '' } : null)
      : { name: guest.name.trim(), email: guest.email.trim(), phone: guest.phone.trim() }
    // a guest who chose to make an account: sign up with the same details (they confirm by email)
    // The account is a bonus: if it can't be made, the ticket still goes ahead as a guest, and the
    // page after offers the account again. Nothing here may stop someone getting their ticket.
    // the account is optional: a password that doesn't meet the checklist yet skips the account, not the ticket
    if (!me && account.on && pwProblem(account.password)) {
      setAccountNote('Your Wanda account wasn’t made because the password didn’t meet the checklist. You can make it below.')
    } else if (!me && account.on) {
      try {
        const { error: se } = await supabase.auth.signUp({ email: guest.email.trim(), password: account.password, options: { data: { full_name: guest.name.trim(), phone: guest.phone.trim() || undefined } } })
        setMade(!se)
        if (se) setAccountNote(/already|registered/i.test(se.message) ? 'You already have a Wanda account with this email: sign in to see this pass there.' : 'We couldn’t make your Wanda account this time. Your ticket is fine; you can make the account below.')
      } catch { setAccountNote('We couldn’t make your Wanda account this time. Your ticket is fine; you can make the account below.') }
      trackFeature('event.signup_from_rsvp')
    }
    try {
      let id, waitlist = false
      if (paid) {
        setState('paying')
        const bought = await buyTickets({ eventId: event.id, qty, answers, guest: g, ticket: types.length ? ticket : null, code })
        id = bought.rsvpId
        if (bought.pending) {
          // a transfer still on its way: wait for it here, never send them back to Pay
          if (!me && id) rememberPass(event.slug, id)
          clearDraft(event.id, !!me).catch(() => {})
          setWaiting({ id, reference: bought.reference })
          setState('confirming')
          trackFeature('event.ticket_pending')
          return
        }
        trackFeature(bought.free ? 'event.ticket_free' : 'event.ticket_bought', { qty, type: ticket || undefined, code: code ? 1 : 0 })
      } else {
        setState('saving')
        ;({ id, waitlist } = await rsvpEvent(event, 'interested', { answers, guest: g, userId: me }))
        trackFeature('event.rsvp', { status: 'interested', questions: fields.length })
      }
      if (!me && id) rememberPass(event.slug, id)
      // a copy of the pass by email, so a lost phone isn't a lost pass (paying the organiser directly: once they confirm)
      if (!screened && !waitlist && (event.is_free || paid)) emailPass(id)
      setResult({ id, waitlist })
      setState('done')
      clearDraft(event.id, !!me).catch(() => {}) // submitted: no unfinished form any more
      onDone?.({ id, status: 'interested', guest: !me, has_paid: paid, ...(screened || waitlist ? { approval_status: 'pending', waitlist } : {}) })
    } catch (err) {
      setState('form')
      if (err.ineligible) setIneligible(err.message)
      else if (!err.cancelled) setError(err.message)
    }
  }

  const busy = state === 'saving' || state === 'paying' || state === 'confirming'

  // waiting for a transfer: check every few seconds for 10 minutes; the pass shows the moment it lands
  useEffect(() => {
    if (state !== 'confirming' || !waiting) return undefined
    let live = true, timer = 0
    const since = Date.now()
    const tick = async () => {
      const ok = await checkTicketPayment(waiting.reference)
      if (!live) return
      if (ok) {
        emailPass(waiting.id)
        setResult({ id: waiting.id, waitlist: false })
        setState('done')
        trackFeature('event.ticket_bought', { qty, late: true })
        onDone?.({ id: waiting.id, status: 'interested', guest: !me, has_paid: true })
        return
      }
      if (Date.now() - since < 10 * 60e3) timer = setTimeout(tick, 6000)
      else setWaiting((w) => ({ ...w, slow: true }))
    }
    timer = setTimeout(tick, 4000)
    return () => { live = false; clearTimeout(timer) }
  }, [state, waiting?.id, waiting?.reference, me, qty, onDone]) // eslint-disable-line react-hooks/exhaustive-deps
  const chosen = types.find((t) => t.id === ticket) || null
  const unit = chosen ? Number(chosen.price) || 0 : currentPrice(event)
  // the server's total when we have it (ticket type × how many, less the code); else the list price
  const sameAsQuote = quote?.ok && quote.qty === qty && (quote.ticket?.id || null) === (types.length ? ticket : null)
  const total = sameAsQuote ? quote.amount : unit * qty
  const discount = sameAsQuote ? quote.discount : 0
  const freeTicket = paid && total === 0
  const quoteStop = paid && quote && !quote.ok && quote.reason !== 'bad_code' ? quoteProblem(quote) : null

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

  if (state === 'done' && result?.waitlist) {
    return (
      <div className="er" role="dialog" aria-modal="true" aria-label="On the waitlist" onClick={onClose}>
        <div className="er-panel er-done" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="er-x" aria-label="Close" onClick={onClose}><DismissRegular /></button>
          <span className="er-burst er-burst--wait" aria-hidden="true"><HourglassHalfRegular /></span>
          <h2>You’re on the waitlist</h2>
          <p className="er-sub">{event.title}{when && <><br />{when}</>}</p>
          <div className="er-note"><b>We’ll tell you if a place opens</b><small>The organiser lets people in from the waitlist. You’ll get a notification{!me && guest.email.trim() ? ' and an email' : ''} with your pass.</small></div>
          {me ? <HostNudge /> : !made && <JoinWanda email={guest.email.trim()} back={`/pass/${event.slug}`} title="Get told the moment a place opens" />}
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
          {!me && !made && <JoinWanda email={guest.email.trim()} back={`/pass/${event.slug}`} title="Get your pass the moment you’re approved" />}
        </div>
      </div>
    )
  }

  if (state === 'confirming' && waiting) {
    const where = me ? 'in your Wanda account' : guest.email.trim() ? `by email (${guest.email.trim()})` : 'on this phone'
    return (
      <div className="er" role="dialog" aria-modal="true" aria-label="Confirming your payment" onClick={onClose}>
        <div className="er-panel er-done" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="er-x" aria-label="Close" onClick={onClose}><DismissRegular /></button>
          {waiting.slow ? <span className="er-burst" aria-hidden="true"><CheckmarkCircleFilled /></span> : <span className="er-wait" aria-hidden="true" />}
          <h2>{waiting.slow ? 'Your place is held' : 'Confirming your payment'}</h2>
          <p className="er-sub" role="status">
            {waiting.slow
              ? `We haven’t received the transfer yet. As soon as it lands, your pass is ready ${where}. You don’t need to pay again.`
              : 'Bank transfers can take a few minutes. Keep this open, or come back later: your pass appears as soon as the money lands.'}
          </p>
          <p className="er-fine">Please don’t pay again for this ticket.</p>
          <div className="er-done-actions">
            <Link className="ui-btn ui-btn--primary" to={passPath(event.slug, me ? null : waiting.id)}><TicketDiagonalRegular /> Open my pass</Link>
            <button type="button" className="ui-btn" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    )
  }

  if (state === 'done') {
    // events Wanda lists from the organiser's announcements sell their own tickets: no payment here, no Wanda pass
    const listed = !!event.curated
    const manualPay = !event.is_free && !paid && !listed
    return (
      <div className="er" role="dialog" aria-modal="true" aria-label="You're going" onClick={onClose}>
        <div className="er-panel er-done" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="er-x" aria-label="Close" onClick={onClose}><DismissRegular /></button>
          <span className="er-burst" aria-hidden="true"><CheckmarkCircleFilled /></span>
          <h2>{freeTicket ? 'You’re in. Enjoy your free ticket.' : paid ? 'You’re in. Ticket confirmed.' : 'You’re going!'}</h2>
          {chosen && <TicketTag name={chosen.name} tag={chosen.tag} className="er-done-tag" />}
          <p className="er-sub">{event.title}{when && <><br />{when}</>}</p>
          {listed && (
            <p className="er-sub">It’s in your plans, and we’ll remind you before it starts. Tickets are sold by the organiser{event.links?.tickets ? '' : ': To be announced. Check back here soon.'}</p>
          )}
          {listed && event.links?.tickets && <a className="ui-btn ui-btn--gold" href={event.links.tickets} target="_blank" rel="noopener noreferrer"><TicketDiagonalRegular /> Official tickets</a>}
          {result?.id && !listed && (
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
            {result?.id && !listed && <Link className="ui-btn ui-btn--primary" to={passPath(event.slug, me ? null : result.id)}><TicketDiagonalRegular /> Open my pass</Link>}
            {event.premium && <Link className="ui-btn" to={`/pass/${event.slug}/dp`}>Make your “I’m going” picture</Link>}
            {!result?.id && !me && <Link className="ui-btn ui-btn--primary" to={`/auth?redirect=${encodeURIComponent(`/pass/${event.slug}/ticket`)}`}>Sign in to get your pass</Link>}
            <div className="er-row">
              {start && <button type="button" className="ui-btn" onClick={() => downloadIcs(event)}><CalendarAddRegular /> Calendar</button>}
              <button type="button" className="ui-btn" onClick={onShare}><ShareRegular /> Invite friends</button>
            </div>
          </div>
          {result?.id && (event.is_free || paid) && (me || guest.email.trim()) && <p className="er-fine er-mailed">We’ve emailed you a copy too{!me && guest.email.trim() ? ` (${guest.email.trim()})` : ''}.</p>}
          {made && <p className="er-fine er-mailed">Your Wanda account is ready: confirm it from the email we sent.</p>}
          {!made && accountNote && <p className="er-fine er-mailed">{accountNote}</p>}
          {me || made ? <HostNudge /> : <JoinWanda email={guest.email.trim()} back={result?.id ? passPath(event.slug, result.id) : `/pass/${event.slug}`} />}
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

        <div className="er-body" ref={bodyRef}>
          {resumed && (
            <div className="er-resumed" role="status">
              <span><b>Welcome back</b><small>We kept your answers. Carry on where you stopped.</small></span>
              <button type="button" className="er-link" onClick={startOver}>Start over</button>
            </div>
          )}
          {pages.length > 1 && (
            <div className="er-progress" aria-label={`Page ${pg + 1} of ${pages.length}`}>
              <span><i style={{ width: `${((pg + 1) / pages.length) * 100}%` }} /></span>
              <small>Page {pg + 1} of {pages.length}</small>
            </div>
          )}
          {pg > 0 ? null : me ? (
            <>
              <div className="er-who"><PersonRegular /><span><small>Going as</small><b>{myName || 'You'}</b></span></div>
              {(collect.email || collect.phone) && (
                <section className="er-sec">
                  {collect.email && <label className="er-q"><span>Email<em aria-hidden="true"> *</em></span><input type="email" autoComplete="email" maxLength={120} value={mine.email} onChange={(e) => setMine({ ...mine, email: e.target.value })} /></label>}
                  {collect.phone && <label className="er-q"><span>Phone<em aria-hidden="true"> *</em></span><input type="tel" autoComplete="tel" inputMode="tel" maxLength={30} value={mine.phone} onChange={(e) => setMine({ ...mine, phone: e.target.value })} /></label>}
                  <p className="er-fine">Your name{collect.email ? ', email' : ''}{collect.phone ? ' and phone' : ''} will be shared with the organiser for this event.</p>
                </section>
              )}
            </>
          ) : (
            <section className="er-sec">
              <h3>Your details</h3>
              <label className="er-q"><span>Full name<em aria-hidden="true"> *</em></span><input autoFocus autoComplete="name" maxLength={60} value={guest.name} onChange={(e) => setGuest({ ...guest, name: e.target.value })} /></label>
              <label className="er-q"><span>Email{needEmail && <em aria-hidden="true"> *</em>}</span><input type="email" autoComplete="email" inputMode="email" maxLength={120} value={guest.email} onChange={(e) => setGuest({ ...guest, email: e.target.value })} placeholder={paid ? 'For your receipt and pass' : screened ? 'The host sends your pass here' : 'We’ll email your pass'} /></label>
              <label className="er-q"><span>Phone{needPhone && <em aria-hidden="true"> *</em>}</span><input type="tel" autoComplete="tel" inputMode="tel" maxLength={30} value={guest.phone} onChange={(e) => setGuest({ ...guest, phone: e.target.value })} placeholder={needPhone ? '' : 'Optional'} /></label>
              <label className="er-acct">
                <input type="checkbox" checked={account.on} onChange={(e) => setAccount({ ...account, on: e.target.checked })} />
                <span><b>Create a free Wanda account with these details</b><small>Keep all your passes in one place, get reminders on your phone, and RSVP in one tap next time.</small></span>
              </label>
              {account.on && <label className="er-q"><span>Choose a password<em aria-hidden="true"> *</em></span><input type="password" autoComplete="new-password" minLength={8} value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} placeholder="e.g. Lagos2026!" /></label>}
              {account.on && (
                <ul className="er-pw" aria-label="For your account, the password needs">
                  {PW_RULES.map(([re, label]) => <li key={label} className={re.test(account.password) ? 'ok' : ''}>{label}</li>)}
                </ul>
              )}
              <p className="er-fine">Your name and contact details are shared with the organiser for this event. Have an account? <Link to={`/auth?redirect=${encodeURIComponent(`/pass/${event.slug}`)}`}>Sign in</Link>.</p>
            </section>
          )}

          {pages[pg].fields.length > 0 || pages[pg].title ? (
            <section className="er-sec">
              {pages[pg].title ? <div className="er-section"><b>{pages[pg].title}</b>{pages[pg].help && <p>{pages[pg].help}</p>}</div> : <h3>A few questions from the organiser</h3>}
              {pages[pg].fields.map((f) => <FieldInput key={f.id} field={f} value={answers[f.id]} onChange={(v) => answer(f, v)} scopeId={event.id} />)}
            </section>
          ) : null}

          {paid && last && (
            <section className="er-sec">
              <h3>{event.experience_id ? 'Guests' : 'Tickets'}</h3>
              {types.length > 0 && (
                <div className="er-types" role="radiogroup" aria-label="Ticket type">
                  {types.map((t) => {
                    const l = left[t.id]
                    const out = l === 0
                    return (
                      <button key={t.id} type="button" role="radio" aria-checked={ticket === t.id} disabled={out} className={`er-type ${ticket === t.id ? 'on' : ''}`}
                        onClick={() => { setTicket(t.id); setQty((q) => Math.min(q, Math.max(1, l ?? 10))) }}>
                        <span className="er-type-top"><TicketTag name={t.name} tag={t.tag} /><b>{Number(t.price) ? naira(t.price) : 'Free'}</b></span>
                        {t.about && <small>{t.about}</small>}
                        {l != null && l <= 20 && <small className="er-type-left">{out ? 'Sold out' : `${l} left`}</small>}
                      </button>
                    )
                  })}
                </div>
              )}
              <div className="er-tix">
                <span><b>{chosen ? chosen.name : event.title}</b><small>{unit ? `${naira(unit)} each` : 'Free'}{!chosen && priceNote(event) ? ` · ${priceNote(event)}` : ''}{placesLeft != null && placesLeft <= 20 ? ` · ${placesLeft} left` : ''}</small></span>
                <div className="er-step" role="group" aria-label="Number of tickets">
                  <button type="button" aria-label="One less" disabled={qty <= 1} onClick={() => setQty((q) => q - 1)}><SubtractRegular /></button>
                  <output aria-live="polite">{qty}</output>
                  <button type="button" aria-label="One more" disabled={qty >= maxQty} onClick={() => setQty((q) => q + 1)}><AddRegular /></button>
                </div>
              </div>
              {code ? (
                <div className="er-code-on">
                  <TagRegular aria-hidden="true" />
                  <span><b>{code}</b><small>{total === 0 ? 'Your ticket is free' : `You save ${naira(discount)}`}</small></span>
                  <button type="button" className="er-link" onClick={() => { setCode(null); setCodeText(''); setCodeErr(null) }}>Remove</button>
                </div>
              ) : codeOpen ? (
                <div className="er-code">
                  <input className="er-code-in" autoFocus maxLength={24} autoCapitalize="characters" autoComplete="off" spellCheck="false" placeholder="Promo code" aria-label="Promo code"
                    value={codeText} onChange={(e) => { setCodeText(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '')); setCodeErr(null) }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); applyCode() } }} />
                  <button type="button" className="ui-btn" onClick={applyCode} disabled={!codeText.trim()}>Apply</button>
                </div>
              ) : (
                <button type="button" className="er-link er-code-open" onClick={() => setCodeOpen(true)}><TagRegular /> Have a promo code?</button>
              )}
              {codeErr && <p className="er-code-err" role="alert">{codeErr}</p>}
              {discount > 0 && (
                <dl className="er-sum">
                  <div><dt>Tickets</dt><dd>{naira(unit * qty)}</dd></div>
                  <div><dt>Code {code}</dt><dd>−{naira(discount)}</dd></div>
                </dl>
              )}
              {quoteStop && <p className="er-err" role="alert">{quoteStop}</p>}
            </section>
          )}
          {error && <p className="er-err" role="alert">{error}</p>}
        </div>

        <footer className="er-foot">
          {pg > 0 && <button type="button" className="ui-btn er-back" onClick={back} disabled={busy}><ArrowLeftRegular /> Back</button>}
          {paid && last && <span className="er-total"><small>Total</small><b>{freeTicket ? 'Free' : naira(total)}</b></span>}
          {screened && !paid && <small className="er-secure">The host approves each guest before you get a pass.</small>}
          {fields.length > 0 && !busy && <button type="button" className="er-later" onClick={later}>Save and finish later</button>}
          <button className="ui-btn ui-btn--primary er-go" disabled={busy || (last && !!quoteStop)}>
            {!last ? 'Next' : state === 'paying' ? (freeTicket ? 'Getting your ticket…' : 'Waiting for payment…') : state === 'saving' ? 'Saving…' : freeTicket ? <><TicketDiagonalRegular /> Get {qty > 1 ? `${qty} free tickets` : 'free ticket'}</> : paid ? <><LockClosedRegular /> Pay {naira(total)}</> : waitlisting ? 'Join the waitlist' : screened ? 'Request to join' : 'Confirm RSVP'}
          </button>
          {paid && !freeTicket && <small className="er-secure">Secure payment. Card, transfer or USSD.</small>}
        </footer>
      </form>
    </div>
  )
}
