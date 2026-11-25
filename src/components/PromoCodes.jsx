import { useEffect, useMemo, useState } from 'react'
import { AddRegular, CopyRegular, DeleteRegular, TagRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { copyText, toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'
import { naira, ticketTypes } from '../lib/events.js'
import TicketTag from './ui/TicketTag.jsx'
import './promoCodes.css'

const KINDS = [['free', 'Free ticket'], ['percent', '% off'], ['amount', '₦ off']]
const suggest = () => `WANDA-${Math.random().toString(36).slice(2, 6).toUpperCase()}`
const what = (c) => (c.kind === 'free' ? 'Free ticket' : c.kind === 'percent' ? `${c.value}% off` : `${naira(c.value)} off each ticket`)
const BLANK = { code: '', kind: 'free', value: '', max_uses: '', ticket_types: [], expires: '', note: '' }

/** Manage event → Promo codes: free tickets, % off or ₦ off, each with a limit, an end date and the ticket types it works on. */
export default function PromoCodes({ event, rsvps }) {
  const [codes, setCodes] = useState(null)
  const [form, setForm] = useState(null) // the new code being made
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(null)
  const [now] = useState(() => Date.now())
  const types = ticketTypes(event)
  const typeName = (id) => types.find((t) => t.id === id)?.name || id

  useEffect(() => {
    let live = true
    supabase.from('event_promo_codes').select('*').eq('event_id', event.id).order('created_at', { ascending: false })
      .then(({ data, error }) => { if (live) setCodes(error ? false : data || []) })
    return () => { live = false }
  }, [event.id])

  // tickets bought with each code (paid ones, free ones included)
  const used = useMemo(() => {
    const m = {}
    for (const r of rsvps) if (r.promo_code && r.payment_status === 'paid') m[r.promo_code] = (m[r.promo_code] || 0) + (r.qty || 1)
    return m
  }, [rsvps])
  const saved = useMemo(() => {
    const m = {}
    for (const r of rsvps) if (r.promo_code && r.payment_status === 'paid') m[r.promo_code] = (m[r.promo_code] || 0) + (r.discount || 0)
    return m
  }, [rsvps])

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }))
  function problem() {
    const c = form.code.trim().toUpperCase()
    if (!/^[A-Z0-9-]{3,24}$/.test(c)) return 'Codes are 3 to 24 letters, numbers or dashes'
    if (form.kind === 'percent' && !(Number(form.value) >= 1 && Number(form.value) <= 100)) return 'Set the % off (1 to 100)'
    if (form.kind === 'amount' && !(Number(form.value) >= 1)) return 'Set how much off each ticket'
    if (form.max_uses && !(Number(form.max_uses) >= 1)) return 'The limit must be 1 or more'
    return null
  }
  async function save() {
    const p = problem()
    if (p) { setErr(p); return }
    setBusy(true); setErr(null)
    const row = {
      event_id: event.id, code: form.code.trim().toUpperCase(), kind: form.kind,
      value: form.kind === 'free' ? 0 : Math.round(Number(form.value)),
      max_uses: form.max_uses ? Math.round(Number(form.max_uses)) : null,
      ticket_types: form.ticket_types.length ? form.ticket_types : null,
      expires_at: form.expires ? new Date(`${form.expires}T23:59:59`).toISOString() : null,
      note: form.note.trim() || null,
    }
    const { data, error } = await supabase.from('event_promo_codes').insert(row).select().single()
    setBusy(false)
    if (error) { setErr(/duplicate|unique/i.test(error.message) ? 'You already have a code with that name' : 'That didn’t save. Try again.'); return }
    setCodes((cs) => [data, ...(cs || [])])
    setForm(null)
    trackFeature('event.promo_created', { kind: row.kind, limited: !!row.max_uses })
    copyText(data.code, `${data.code} is ready and copied. Share it with your guests.`)
  }
  async function toggle(c) {
    const { error } = await supabase.from('event_promo_codes').update({ active: !c.active }).eq('id', c.id)
    if (error) { toast('That didn’t save. Try again.'); return }
    setCodes((cs) => cs.map((x) => (x.id === c.id ? { ...x, active: !c.active } : x)))
    toast(c.active ? `${c.code} paused` : `${c.code} is on again`)
  }
  async function remove(c) {
    if (!window.confirm(`Delete ${c.code}?`)) return
    const { error } = await supabase.from('event_promo_codes').delete().eq('id', c.id)
    if (error) { toast('Couldn’t delete it. Try again.'); return }
    setCodes((cs) => cs.filter((x) => x.id !== c.id))
  }

  if (codes === null) return <div className="ed-skel" style={{ height: 160, borderRadius: 20 }} aria-busy="true" />
  if (codes === false) return <p className="mg-none">Promo codes are being switched on. Check back here soon.</p>

  return (
    <div className="pc">
      <section className="pc-intro">
        <TagRegular aria-hidden="true" />
        <span><b>Promo codes</b><small>Give free tickets to press, friends and sponsors, or run a discount. Guests type the code when they get tickets; a free code skips payment.</small></span>
      </section>

      {form ? (
        <section className="pc-new" aria-label="New promo code">
          <label className="pc-f"><span>Code</span>
            <span className="pc-code-row">
              <input className="pc-in pc-code-in" maxLength={24} autoCapitalize="characters" spellCheck="false" value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))} placeholder="e.g. PRESS or EARLY20" />
              <button type="button" className="ui-btn" onClick={() => set('code', suggest())}>Make one</button>
            </span>
          </label>
          <div className="pc-f"><span>What it gives</span>
            <div className="pc-seg" role="radiogroup" aria-label="What the code gives">
              {KINDS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={form.kind === k} className={form.kind === k ? 'on' : ''} onClick={() => set('kind', k)}>{l}</button>)}
            </div>
          </div>
          {form.kind !== 'free' && (
            <label className="pc-f"><span>{form.kind === 'percent' ? 'Percent off' : 'Naira off each ticket'}</span>
              <input className="pc-in" type="number" inputMode="numeric" min="1" max={form.kind === 'percent' ? 100 : undefined} value={form.value} onChange={(e) => set('value', e.target.value)} placeholder={form.kind === 'percent' ? '20' : '2000'} />
            </label>
          )}
          <div className="pc-two">
            <label className="pc-f"><span>How many tickets (optional)</span><input className="pc-in" type="number" inputMode="numeric" min="1" value={form.max_uses} onChange={(e) => set('max_uses', e.target.value)} placeholder="No limit" /></label>
            <label className="pc-f"><span>Ends on (optional)</span><input className="pc-in" type="date" value={form.expires} onChange={(e) => set('expires', e.target.value)} /></label>
          </div>
          {types.length > 0 && (
            <div className="pc-f"><span>Works on</span>
              <div className="pc-types">
                <button type="button" className={form.ticket_types.length === 0 ? 'on' : ''} onClick={() => set('ticket_types', [])}>Every ticket</button>
                {types.map((t) => {
                  const on = form.ticket_types.includes(t.id)
                  return <button key={t.id} type="button" aria-pressed={on} className={on ? 'on' : ''} onClick={() => set('ticket_types', on ? form.ticket_types.filter((x) => x !== t.id) : [...form.ticket_types, t.id])}>{t.name}</button>
                })}
              </div>
            </div>
          )}
          <label className="pc-f"><span>Note for you (optional)</span><input className="pc-in" maxLength={120} value={form.note} onChange={(e) => set('note', e.target.value)} placeholder="e.g. For the press list" /></label>
          {err && <p className="pc-err" role="alert">{err}</p>}
          <div className="pc-acts">
            <button type="button" className="ui-btn" onClick={() => { setForm(null); setErr(null) }}>Cancel</button>
            <button type="button" className="ui-btn ui-btn--primary" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Create code'}</button>
          </div>
        </section>
      ) : (
        <button type="button" className="pc-add" onClick={() => setForm({ ...BLANK, code: suggest() })}><AddRegular /> New promo code</button>
      )}

      {codes.length === 0 && !form && <p className="mg-none">No codes yet. Make one for free tickets or a discount.</p>}
      <ul className="pc-list">
        {codes.map((c) => {
          const n = used[c.code] || 0
          const ended = c.expires_at && Date.parse(c.expires_at) < now
          const full = c.max_uses && n >= c.max_uses
          const state = !c.active ? 'Paused' : ended ? 'Ended' : full ? 'Used up' : 'On'
          return (
            <li key={c.id} className={`pc-card ${state !== 'On' ? 'off' : ''}`}>
              <div className="pc-card-top">
                <button type="button" className="pc-code" onClick={() => copyText(c.code, `${c.code} copied`)} aria-label={`Copy ${c.code}`}>{c.code} <CopyRegular aria-hidden="true" /></button>
                <span className={`pc-state pc-state--${state.toLowerCase().replace(' ', '-')}`}>{state}</span>
              </div>
              <b className="pc-what">{what(c)}</b>
              <div className="pc-meter">
                <span>{n} {n === 1 ? 'ticket' : 'tickets'} used{c.max_uses ? ` of ${c.max_uses}` : ''}{saved[c.code] ? ` · ${naira(saved[c.code])} off` : ''}</span>
                {c.max_uses ? <i><em style={{ width: `${Math.min(100, (n / c.max_uses) * 100)}%` }} /></i> : null}
              </div>
              <small className="pc-meta">
                {[c.expires_at && `Ends ${new Date(c.expires_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}`, c.note].filter(Boolean).join(' · ')}
              </small>
              {c.ticket_types?.length > 0 && <div className="pc-on">{c.ticket_types.map((id) => <TicketTag key={id} name={typeName(id)} tag={types.find((t) => t.id === id)?.tag} />)}</div>}
              <div className="pc-card-acts">
                <button type="button" className="ui-btn" onClick={() => toggle(c)}>{c.active ? 'Pause' : 'Turn on'}</button>
                {n === 0 && <button type="button" className="ui-btn pc-del" onClick={() => remove(c)} aria-label={`Delete ${c.code}`}><DeleteRegular /></button>}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
