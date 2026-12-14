import { useState } from 'react'
import { TicketDiagonalRegular, QrCodeRegular, CheckmarkCircleFilled } from '@fluentui/react-icons'
import { submitWaitlist } from '../lib/supabase.js'
import { EmptyState } from './ui/index.jsx'
import './events.css'

/** Wanda Pass (coming soon): one QR code for several places on a getaway, and the form for venues to join. */
export default function WandaPass() {
  const [form, setForm] = useState({ name: '', email: '', kind: '' })
  const [state, setState] = useState('idle')
  async function submit(e) {
    e.preventDefault()
    setState('saving')
    try {
      await submitWaitlist({ name: form.name.trim(), email: form.email.trim(), role: 'pass_interest', message: form.kind || 'Wanda Pass partner' })
      setState('done')
    } catch { setState('error') }
  }
  return (
    <div className="ev-pass">
      <div className="ev-pass-hero">
        <span className="ui-eyebrow">Wanda Pass · Coming soon</span>
        <h2>One pass. Many Lagos experiences.</h2>
        <p>Pick a handful of attractions or go all-day, show one QR code at the door, and get partner deals on food and rides in between.</p>
      </div>
      <div className="ev-steps">
        {[[<TicketDiagonalRegular key="a" />, 'Pick a pass', 'Explorer (3, 5 or 7 places) or All-Day (1 to 3 days).'],
          [<QrCodeRegular key="b" />, 'Get one QR code', 'It lives on your phone. No printing.'],
          [<CheckmarkCircleFilled key="c" />, 'Scan and enter', 'At any partner venue, at your own pace.']].map(([icon, t, d]) => (
          <div key={t} className="ev-step">{icon}<b>{t}</b><small>{d}</small></div>
        ))}
      </div>
      <div className="ev-partner">
        {state === 'done' ? (
          <EmptyState icon={<CheckmarkCircleFilled />} title="Thanks: we'll be in touch">Our partnerships team replies within two working days.</EmptyState>
        ) : (
          <form onSubmit={submit}>
            <h3>Run a venue, restaurant or tour?</h3>
            <p>Join the Wanda Pass network and get visitors who've already paid.</p>
            <input required placeholder="Business name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input required type="email" placeholder="Business email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="">Type of business</option>
              {['Hotel or guest house', 'Restaurant, bar or lounge', 'Tour guide or travel agency', 'Transport', 'Attraction, museum or park', 'Event venue', 'Spa or wellness', 'Other'].map((o) => <option key={o}>{o}</option>)}
            </select>
            {state === 'error' && <p className="ev-err">Something went wrong. Please try again.</p>}
            <button className="ui-btn ui-btn--primary" disabled={state === 'saving'}>{state === 'saving' ? 'Sending…' : 'Partner with Wanda Pass'}</button>
          </form>
        )}
      </div>
    </div>
  )
}
