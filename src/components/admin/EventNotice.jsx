import { useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import { toast } from '../../lib/share.js'
import '../developer.css'

async function call(body) {
  const token = (await supabase.auth.getSession()).data?.session?.access_token
  const r = await fetch('/api/send-email', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ type: 'event_notice', ...body }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'That didn’t work. Try again.')
  return j
}

const longDate = (iso) => new Date(iso).toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' })
const clock = (hhmm) => { if (!hhmm) return ''; const [h, m] = hhmm.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}` }

/** A new date: the words agreed for telling ticket holders. {name} becomes each first name. */
function dateChange(ev, was) {
  const now = longDate(ev.start_date)
  const time = clock(ev.start_time)
  const venue = ev.venue && !/to be announced/i.test(ev.venue) ? ev.venue : null
  const by = ev.organizer ? `The organisers, ${ev.organizer}, have` : 'The organisers have'
  const ticket = ev.is_free ? 'your place' : 'your ticket'
  return {
    subject: `${ev.title} moves to ${now}`,
    message: [
      `Hello {name},`,
      `Thank you for getting ${ticket} to ${ev.title}. ${by} moved the event${was ? ` from ${was}` : ''} to ${now}.`,
      `${ev.is_free ? 'Your place is kept' : 'Your ticket is still valid'}. You don’t need to do anything. Your pass stays in your Wanda account and works on the new date.`,
      `New date: ${now}${time ? `, ${time}` : ''}\nVenue: ${venue || 'To be announced. We’ll email you as soon as it’s confirmed.'}`,
      `Have a question? Reply to this email with any question or enquiry and our team will get back to you.`,
      ev.is_free ? null : `Can’t make the new date? Reply to this email and ask for a refund. Include the name or email you used to buy your ticket. We’ll process it and confirm once it’s done.`,
      `We’re sorry for the change, and we look forward to seeing you in ${new Date(ev.start_date).toLocaleDateString('en-NG', { month: 'long', timeZone: 'Africa/Lagos' })}.`,
      `The Wanda team`,
    ].filter(Boolean).join('\n\n'),
  }
}

/** Admin: email an event's ticket holders as Wanda, from hello@ so their replies come to Mail. */
export default function EventNotice() {
  const [link, setLink] = useState('')
  const [info, setInfo] = useState(null) // { total, event }
  const [was, setWas] = useState('')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')
  const [sent, setSent] = useState(null)

  async function find(e) {
    e.preventDefault()
    setBusy('find'); setSent(null)
    try { setInfo(await call({ mode: 'count', event: link })) } catch (x) { toast(x.message); setInfo(null) }
    setBusy('')
  }
  async function test() {
    setBusy('test')
    try { const r = await call({ mode: 'test', event: link, subject, message }); toast(`Test sent to ${r.sentTo}`) } catch (x) { toast(x.message) }
    setBusy('')
  }
  async function send() {
    if (!window.confirm(`Send this to ${info.total} ${info.total === 1 ? 'person' : 'people'}? It can’t be taken back.`)) return
    setBusy('send')
    try { const r = await call({ mode: 'send', event: link, subject, message, expect: info.total }); setSent(r); toast(`Sent to ${r.sent} of ${r.total}`) } catch (x) { toast(x.message) }
    setBusy('')
  }

  return (
    <section className="dv-card" style={{ marginBottom: 20 }}>
      <h3>Email ticket holders</h3>
      <p className="dv-muted">From hello@ as Wanda. Replies come to Mail. Paid events reach paid ticket holders; free events reach approved guests.</p>
      <form className="dvt-add" onSubmit={find}>
        <input value={link} onChange={(e) => { setLink(e.target.value); setInfo(null); setSent(null) }} placeholder="Paste the event’s link" aria-label="Event link" required />
        <div className="dvt-actions"><button className="ui-btn" disabled={busy === 'find' || !link.trim()}>{busy === 'find' ? 'Finding…' : 'Find guests'}</button></div>
      </form>
      {info && (
        <div className="dvt-add">
          <p><b>{info.event.title}</b> · {info.total} {info.total === 1 ? 'person' : 'people'} will get it</p>
          <div className="dvt-add-row">
            <input value={was} onChange={(e) => setWas(e.target.value)} placeholder="Was on (e.g. Saturday, 12 December 2026)" aria-label="Old date" />
            <button type="button" className="ui-btn" onClick={() => { const t = dateChange(info.event, was.trim()); setSubject(t.subject); setMessage(t.message) }}>Use the new date words</button>
          </div>
          <input value={subject} maxLength={160} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" aria-label="Subject" />
          <textarea rows={14} value={message} maxLength={5000} onChange={(e) => setMessage(e.target.value)} placeholder="Message. {name} becomes each person’s first name." aria-label="Message" />
          {sent ? <p className="dv-muted" role="status">Sent to {sent.sent} of {sent.total}.</p> : (
            <div className="dvt-actions">
              <button type="button" className="ui-btn" disabled={!!busy || subject.trim().length < 3 || message.trim().length < 10} onClick={test}>{busy === 'test' ? 'Sending…' : 'Send me a test'}</button>
              <button type="button" className="ui-btn ui-btn--primary" disabled={!!busy || !info.total || subject.trim().length < 3 || message.trim().length < 10} onClick={send}>{busy === 'send' ? 'Sending…' : `Send to ${info.total}`}</button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
