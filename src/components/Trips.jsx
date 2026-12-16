/**
 * Getaways (private tours and holiday plans): /getaways/plan?place=… to plan one, /getaway/:code to see it,
 * join with how many you're bringing, and pay towards your share little by little.
 */
import { useEffect, useMemo, useState, useCallback } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeftRegular, AddRegular, DeleteRegular, CheckmarkCircleFilled, ShareRegular, PeopleRegular, CalendarRegular, WalletRegular } from '@fluentui/react-icons'
import { KIND_ICONS } from '../lib/tripIcons.jsx'
import { supabase } from '../lib/supabase.js'
import { getTrip, createTrip, updateTrip, joinTrip, leaveTrip, tripUrl, KINDS, kindOf, BASES, tripLength, lineTotal, totals, defaultItems, defaultNeeds, payTowardsTrip, naira } from '../lib/trips.js'
import { myEventPayout, ticketSales } from '../lib/events.js'
import { daysUntil } from '../lib/getaways.js'
import { img } from '../lib/imageOptimizer.js'
import { qrMatrix } from '../lib/qr.js'
import { shareLink, toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'
import { goBack } from '../lib/nav.js'
import EventPayoutSetup from './EventPayoutSetup.jsx'
import { EmptyState } from './ui/index.jsx'
import './trips.css'

const today = () => new Date().toISOString().slice(0, 10)
const fmtDate = (d) => new Date(d).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

function useMe() {
  const [me, setMe] = useState(undefined)
  useEffect(() => { supabase?.auth.getSession().then(({ data }) => setMe(data?.session?.user || null)) }, [])
  return me
}

/** The cost lines, editable when `onChange` is given. */
function Costs({ items, people, len, onChange }) {
  const set = (i, k, v) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)))
  return (
    <div className="tr-costs">
      {items.map((it, i) => (
        <div key={i} className="tr-cost">
          {onChange ? (
            <>
              <input className="tr-cost-label" value={it.label} maxLength={60} aria-label="What it is" onChange={(e) => set(i, 'label', e.target.value)} />
              <div className="tr-cost-row">
                <label className="tr-money"><span>₦</span><input inputMode="numeric" value={it.amount || ''} placeholder="0" aria-label={`${it.label} amount`} onChange={(e) => set(i, 'amount', e.target.value.replace(/\D/g, '').slice(0, 9))} /></label>
                <select value={it.basis} aria-label="Charged" onChange={(e) => set(i, 'basis', e.target.value)}>{BASES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                <button type="button" className="tr-icon" aria-label={`Remove ${it.label}`} onClick={() => onChange(items.filter((_, j) => j !== i))}><DeleteRegular /></button>
              </div>
            </>
          ) : (
            <span className="tr-cost-label">{it.label}<small>{naira(it.amount)} {BASES.find(([k]) => k === it.basis)?.[1]}</small></span>
          )}
          <b className="tr-cost-total">{naira(lineTotal(it, people, len))}</b>
        </div>
      ))}
      {onChange && <button type="button" className="tr-add" onClick={() => onChange([...items, { label: 'Something else', basis: 'person', amount: 0 }])}><AddRegular /> Add a cost</button>}
    </div>
  )
}

export function TripNew() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const me = useMe()
  const [place, setPlace] = useState(null)
  const startKind = kindOf(params.get('kind'))
  const [kind, setKind] = useState(startKind.id)
  const [form, setForm] = useState({ title: startKind.title(''), start: '', end: '', people: startKind.people, mine: startKind.mine, min: 1000, note: '' })
  const placeId = params.get('place')
  const [items, setItems] = useState(() => (placeId ? null : defaultItems(null, 0)))
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!placeId || !supabase) return
    supabase.from('cms_listings').select('id, name, area, state, photos, price_min, tags, description').eq('id', placeId).maybeSingle()
      .then(({ data }) => { setPlace(data || null); setForm((f) => ({ ...f, title: kindOf(params.get('kind')).title(data?.name || '') })); setItems(defaultItems(data, 0)) })
  }, [placeId]) // eslint-disable-line react-hooks/exhaustive-deps

  const len = tripLength(form.start, form.end)
  // a trip with nights gets a hotel line, added when the dates first make it overnight
  function setDates(next) {
    setForm(next)
    const { nights } = tripLength(next.start, next.end)
    setItems((its) => (its && nights > 0 && !its.some((i) => i.basis === 'room_night')
      ? [...its.slice(0, 2), { label: 'Hotel or guest house', basis: 'room_night', amount: 0 }, ...its.slice(2)] : its))
  }
  const people = Math.max(1, Number(form.people) || 1)
  const { total, perPerson } = totals(items || [], people, len)

  if (me === null) return <section className="tr-page"><EmptyState icon={<CalendarRegular />} title="Sign in to plan a getaway" action={<Link className="ui-btn ui-btn--primary" to={`/auth?redirect=${encodeURIComponent(`/getaways/plan${window.location.search}`)}`}>Sign in</Link>}>Plan the dates, invite your people, and everyone pays towards their share bit by bit.</EmptyState></section>

  // picking a kind sets its usual numbers and name (still editable)
  function pickKind(id) {
    const k = kindOf(id)
    setKind(id)
    setForm((f) => ({ ...f, people: k.people, mine: k.mine, title: k.title(place?.name || '') }))
  }

  async function save(e) {
    e.preventDefault()
    if (!form.title.trim() || !form.start) { toast('Add a name and a start date'); return }
    if (form.end && form.end < form.start) { toast('The end date is before the start'); return }
    setBusy(true)
    try {
      const code = await createTrip({
        kind, place_id: placeId || null, title: form.title.trim(), start_date: form.start, end_date: form.end || null, people,
        items: items.map((i) => ({ label: i.label.trim() || 'Cost', basis: i.basis, amount: Math.round(Number(i.amount) || 0) })),
        total, min_payment: Math.max(100, Number(form.min) || 1000), needs: defaultNeeds(place), note: form.note.trim(), my_seats: Math.max(1, Number(form.mine) || 1),
      })
      trackFeature('trip.create', { place: placeId || null, kind })
      navigate(`/getaway/${code}`, { replace: true })
    } catch (err) { toast(err.message) }
    setBusy(false)
  }

  return (
    <section className="tr-page">
      <div className="tr-top"><button type="button" className="tr-icon" aria-label="Back" onClick={() => goBack(navigate, placeId ? `/explore/${placeId}` : '/explore')}><ArrowLeftRegular /></button><h1>Plan a getaway</h1></div>
      {place && (
        <div className="tr-place">
          {place.photos?.[0] && <img src={img(place.photos[0], 320)} alt="" />}
          <span><small>{[place.area, place.state].filter(Boolean).join(', ')}</small><b>{place.name}</b></span>
        </div>
      )}
      <form className="tr-form" onSubmit={save}>
        <div className="tr-kinds" role="radiogroup" aria-label="What kind of getaway">
          {KINDS.map((k) => (
            <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} className={`tr-kind ${kind === k.id ? 'on' : ''}`} onClick={() => pickKind(k.id)}>
              <span className="tr-kind-ico" aria-hidden="true">{KIND_ICONS[k.id]}</span>
              <b>{k.label}</b>
              <small>{k.blurb}</small>
            </button>
          ))}
        </div>
        <label className="tr-field"><span>Name of the getaway</span><input value={form.title} maxLength={90} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Easter at Obudu" /></label>
        <div className="tr-two">
          <label className="tr-field"><span>From</span><input type="date" min={today()} value={form.start} onChange={(e) => setDates({ ...form, start: e.target.value })} /></label>
          <label className="tr-field"><span>To (optional)</span><input type="date" min={form.start || today()} value={form.end} onChange={(e) => setDates({ ...form, end: e.target.value })} /></label>
        </div>
        <div className="tr-two">
          <label className="tr-field"><span>How many people in all</span><input inputMode="numeric" value={form.people} onChange={(e) => setForm({ ...form, people: e.target.value.replace(/\D/g, '').slice(0, 3) })} /></label>
          <label className="tr-field"><span>{kind === 'family' ? 'You’re paying for (you included)' : 'You’re bringing (you included)'}</span><input inputMode="numeric" value={form.mine} onChange={(e) => setForm({ ...form, mine: e.target.value.replace(/\D/g, '').slice(0, 2) })} /></label>
        </div>
        <div className="tr-card">
          <div className="tr-card-head"><b>What it will cost</b><small>{len.days} {len.days === 1 ? 'day' : 'days'}{len.nights ? `, ${len.nights} ${len.nights === 1 ? 'night' : 'nights'}` : ''} · {people} {people === 1 ? 'person' : 'people'}</small></div>
          {items && <Costs items={items} people={people} len={len} onChange={setItems} />}
          <div className="tr-sum"><span>Total</span><b>{naira(total)}</b></div>
          <div className="tr-sum tr-sum--big"><span>Each person</span><b>{naira(perPerson)}</b></div>
          <p className="tr-hint">These are your estimates. Everyone sees the same breakdown and pays towards their share.</p>
        </div>
        <label className="tr-field"><span>Smallest payment at a time (₦)</span><input inputMode="numeric" value={form.min} onChange={(e) => setForm({ ...form, min: e.target.value.replace(/\D/g, '').slice(0, 7) })} /></label>
        <label className="tr-field"><span>A note for the group (optional)</span><textarea rows={3} maxLength={1000} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Meeting point, what’s included, who to call…" /></label>
        <button className="ui-btn ui-btn--primary tr-submit" disabled={busy || !items}>{busy ? 'Saving…' : 'Create the getaway'}</button>
      </form>
    </section>
  )
}

function Qr({ value }) {
  const { n, cells } = useMemo(() => qrMatrix(value), [value])
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} width="168" height="168" role="img" aria-label="Getaway pass QR code">
      <rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" />
      {cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill="#0F1419" />)}
    </svg>
  )
}

export function TripView() {
  const { code } = useParams()
  const navigate = useNavigate()
  const me = useMe()
  const [data, setData] = useState(undefined)
  const [seats, setSeats] = useState(1)
  const [amount, setAmount] = useState('')
  const [busy, setBusy] = useState(false)
  const [payout, setPayout] = useState(undefined)
  const [sales, setSales] = useState({ enabled: false, commission: 5 })
  const load = useCallback(() => getTrip(code).then((d) => setData(d || null)).catch(() => setData(null)), [code])
  useEffect(() => { load() }, [load])
  useEffect(() => { ticketSales().then(setSales) }, [])
  const owner = data?.trip?.is_owner
  useEffect(() => { if (owner) myEventPayout().then((p) => setPayout(p || null)).catch(() => setPayout(null)) }, [owner])

  if (data === undefined) return <section className="tr-page"><div className="tr-card tr-skel" aria-busy="true" /></section>
  if (!data) return <section className="tr-page"><EmptyState icon={<CalendarRegular />} title="Getaway not found" action={<Link className="ui-btn" to="/getaways">See getaways</Link>}>The link may be wrong, or the getaway was removed.</EmptyState></section>

  const { trip, place, members } = data
  const len = tripLength(trip.start_date, trip.end_date)
  const mine = members.find((m) => m.is_me)
  const left = mine ? Math.max(0, mine.share - mine.paid) : 0
  const groupPaid = members.reduce((s, m) => s + m.paid, 0)
  const groupShare = members.reduce((s, m) => s + m.share, 0)
  const going = members.reduce((s, m) => s + m.seats, 0)
  const days = daysUntil(trip.start_date)
  const photo = place?.photos?.[0]

  async function join() {
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(`/getaway/${code}`)}`); return }
    setBusy(true)
    try { await joinTrip(code, Math.max(1, Number(seats) || 1)); trackFeature('trip.join'); toast('You’re in'); await load() } catch (e) { toast(e.message) }
    setBusy(false)
  }
  async function pay(n) {
    const amt = Math.round(Number(n) || 0)
    if (!amt) { toast('Enter an amount'); return }
    setBusy(true)
    try { await payTowardsTrip(code, amt); trackFeature('trip.pay', { amount: amt }); toast(`${naira(amt)} added to your share`); setAmount(''); await load() } catch (e) { if (!e.cancelled) toast(e.message) }
    setBusy(false)
  }
  async function cancelTrip() {
    if (!window.confirm('Cancel this getaway? People who paid will need refunds from you.')) return
    try { await updateTrip(code, { status: 'cancelled' }); await load() } catch (e) { toast(e.message) }
  }

  return (
    <section className="tr-page">
      <div className="tr-hero">
        {photo ? <img src={img(photo, 960)} alt="" /> : <span className="tr-hero-blank" />}
        <button type="button" className="tr-icon tr-back" aria-label="Back" onClick={() => goBack(navigate, '/getaways')}><ArrowLeftRegular /></button>
        <div className="tr-hero-text">
          <small>{kindOf(trip.kind).label} · {trip.status === 'cancelled' ? 'Cancelled' : days > 0 ? `In ${days} ${days === 1 ? 'day' : 'days'}` : days === 0 ? 'Today' : 'Done'}</small>
          <h1>{trip.title}</h1>
          <p>{fmtDate(trip.start_date)}{trip.end_date && trip.end_date !== trip.start_date ? ` to ${fmtDate(trip.end_date)}` : ''}{place ? ` · ${place.name}` : ''}</p>
        </div>
      </div>

      <div className="tr-actions">
        <button type="button" className="ui-btn" onClick={() => shareLink({ title: trip.title, text: `Join my getaway on Wanda: ${trip.title}`, url: tripUrl(code) })}><ShareRegular /> Invite people</button>
        {place && <Link className="ui-btn" to={`/explore/${place.id}`}>About the place</Link>}
      </div>

      {mine ? (
        <div className="tr-card tr-mine">
          <div className="tr-card-head"><b>Your share</b><small>{mine.seats} {mine.seats === 1 ? 'person' : 'people'} × {naira(trip.per_person)}</small></div>
          <div className="tr-progress" role="progressbar" aria-valuemin={0} aria-valuemax={mine.share} aria-valuenow={mine.paid}><span style={{ width: `${mine.share ? Math.min(100, (mine.paid / mine.share) * 100) : 0}%` }} /></div>
          <p className="tr-paid"><b>{naira(mine.paid)}</b> paid of {naira(mine.share)}{left > 0 ? ` · ${naira(left)} to go` : ''}</p>
          {left > 0 && trip.status !== 'cancelled' && (
            sales.enabled ? (
              <div className="tr-pay">
                <label className="tr-money"><span>₦</span><input inputMode="numeric" value={amount} placeholder={String(Math.min(trip.min_payment, left))} aria-label="Amount to pay now" onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 9))} /></label>
                <div className="tr-quick">
                  {[Math.min(trip.min_payment, left), Math.round(left / 2), left].filter((v, i, a) => v > 0 && a.indexOf(v) === i).map((v) => <button key={v} type="button" onClick={() => setAmount(String(v))}>{naira(v)}</button>)}
                </div>
                <button type="button" className="ui-btn ui-btn--gold" disabled={busy} onClick={() => pay(amount || Math.min(trip.min_payment, left))}><WalletRegular /> {busy ? 'Opening…' : 'Pay towards my share'}</button>
                <p className="tr-hint">Pay in bits whenever you like before you go. The money goes to the organiser through Wanda’s checkout.</p>
              </div>
            ) : <p className="tr-hint">Payments open soon. Your share is saved.</p>
          )}
          {left === 0 && mine.share > 0 && (
            <div className="tr-pass">
              <Qr value={`wanda-trip:${code}:${mine.id}`} />
              <div><small><CheckmarkCircleFilled /> Paid in full</small><b>Your getaway pass</b><p>Show this to the organiser on the day.</p></div>
            </div>
          )}
          {mine.paid === 0 && !owner && <button type="button" className="tr-link" onClick={async () => { await leaveTrip(code); load() }}>Leave this getaway</button>}
        </div>
      ) : trip.status !== 'cancelled' && (
        <div className="tr-card tr-join">
          <div className="tr-card-head"><b>Join this getaway</b><small>{naira(trip.per_person)} a person</small></div>
          <label className="tr-field"><span>How many are you bringing (you included)?</span><input inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value.replace(/\D/g, '').slice(0, 2))} /></label>
          <p className="tr-paid">Your share: <b>{naira((Math.max(1, Number(seats) || 1)) * trip.per_person)}</b>, paid in bits before you go.</p>
          <button type="button" className="ui-btn ui-btn--primary" disabled={busy} onClick={join}>{me ? 'Join' : 'Sign in to join'}</button>
        </div>
      )}

      {owner && sales.enabled && payout !== undefined && !payout && (
        <div className="tr-card"><div className="tr-card-head"><b>Get paid for this getaway</b><small>Payments go straight to your bank</small></div>
          <EventPayoutSetup payout={payout} commission={sales.commission} onConnected={setPayout} />
        </div>
      )}

      <div className="tr-card">
        <div className="tr-card-head"><b>The plan</b><small>{len.days} {len.days === 1 ? 'day' : 'days'}{len.nights ? `, ${len.nights} ${len.nights === 1 ? 'night' : 'nights'}` : ''} · planned for {trip.people}</small></div>
        <Costs items={trip.items || []} people={trip.people} len={len} />
        <div className="tr-sum"><span>Total</span><b>{naira(trip.total)}</b></div>
        <div className="tr-sum tr-sum--big"><span>Each person</span><b>{naira(trip.per_person)}</b></div>
        {trip.note && <p className="tr-note">{trip.note}</p>}
      </div>

      <div className="tr-card">
        <div className="tr-card-head"><b><PeopleRegular /> Who’s going</b><small>{going} of {trip.people} · {naira(groupPaid)} of {naira(groupShare)} paid</small></div>
        <ul className="tr-members">
          {members.map((m) => (
            <li key={m.id}>
              <span className="tr-avatar" aria-hidden="true">{m.name.charAt(0).toUpperCase()}</span>
              <span className="tr-mname"><b>{m.name}{m.is_me ? ' (you)' : ''}</b><small>{m.seats} {m.seats === 1 ? 'person' : 'people'}</small></span>
              <span className="tr-mbar"><span style={{ width: `${m.share ? Math.min(100, (m.paid / m.share) * 100) : 0}%` }} /></span>
              {m.share > 0 && m.paid >= m.share && <CheckmarkCircleFilled className="tr-done" aria-label="Paid in full" />}
            </li>
          ))}
        </ul>
      </div>

      {trip.needs?.length > 0 && (
        <div className="tr-card">
          <div className="tr-card-head"><b>What to bring</b></div>
          <ul className="tr-needs">{trip.needs.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </div>
      )}

      {owner && trip.status !== 'cancelled' && <button type="button" className="tr-link tr-danger" onClick={cancelTrip}>Cancel this getaway</button>}
    </section>
  )
}
