import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftRegular, ImageAddRegular, DismissRegular, AddRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { CATEGORIES, MAX_PHOTOS, MAX_DATES, saveExperience, addSessions, experienceProblem, repeatDates, dayLabel, timeLabel } from '../lib/experiences.js'
import { myEventPayout, ticketSales } from '../lib/events.js'
import { uploadFile } from '../lib/cms.js'
import { editImage } from '../lib/editImage.jsx'
import { img } from '../lib/imageOptimizer.js'
import { toast } from '../lib/share.js'
import { goBack } from '../lib/nav.js'
import { trackFeature } from '../lib/analytics.js'
import { SignInPrompt, EmptyState } from './ui/index.jsx'
import EventPayoutSetup from './EventPayoutSetup.jsx'
import './experiences.css'

const DURATIONS = [[30, '30 minutes'], [60, '1 hour'], [90, '1 hour 30 minutes'], [120, '2 hours'], [180, '3 hours'], [240, '4 hours'], [360, '6 hours'], [480, '8 hours'], [1440, '1 day'], [2880, '2 days']]
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const EMPTY = { title: '', category: 'boat', summary: '', description: '', photos: [], includes: [], bring: [], area: '', meeting_point: '', price: '', group_size: '10', duration_min: 120 }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** A short list people type one line at a time (what's included, what to bring). */
function LineList({ label, hint, placeholder, items, onChange, max = 12 }) {
  const [draft, setDraft] = useState('')
  const add = () => { const t = draft.trim().slice(0, 80); if (!t || items.length >= max || items.some((i) => i.toLowerCase() === t.toLowerCase())) return; onChange([...items, t]); setDraft('') }
  return (
    <div className="xe-field">
      <span className="xe-label">{label}</span>
      {hint && <small className="xe-hint">{hint}</small>}
      {items.length > 0 && (
        <ul className="xe-lines">
          {items.map((i) => <li key={i}><span>{i}</span><button type="button" aria-label={`Remove ${i}`} onClick={() => onChange(items.filter((x) => x !== i))}><DismissRegular /></button></li>)}
        </ul>
      )}
      <div className="xe-add">
        <input value={draft} maxLength={80} placeholder={placeholder} aria-label={label} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} />
        <button type="button" className="ui-btn" disabled={!draft.trim()} onClick={add}><AddRegular /> Add</button>
      </div>
    </div>
  )
}

/** Pick the dates it runs: one at a time, or the same days every week. `dates` are Date objects. */
export function DatesEditor({ dates, onChange }) {
  const [day, setDay] = useState('')
  const [time, setTime] = useState('10:00')
  const [repeat, setRepeat] = useState(false)
  const [weekdays, setWeekdays] = useState([6])
  const [weeks, setWeeks] = useState(4)
  const merge = (more) => {
    const seen = new Set(dates.map((d) => d.getTime()))
    const next = [...dates, ...more.filter((d) => !seen.has(d.getTime()))].sort((a, b) => a - b).slice(0, MAX_DATES)
    onChange(next)
  }
  const addOne = () => {
    const d = new Date(`${day}T${time || '10:00'}`)
    if (!Number.isFinite(d.getTime())) { toast('Pick a day first'); return }
    if (d.getTime() < Date.now()) { toast('That time has passed. Pick a later one.'); return }
    merge([d])
  }
  const addRepeat = () => {
    const made = repeatDates({ from: day || today(), weekdays, time, weeks })
    if (!made.length) { toast('Pick at least one day of the week'); return }
    merge(made)
  }
  return (
    <div className="xe-dates">
      <div className="xe-two">
        <label className="xe-field"><span className="xe-label">{repeat ? 'Starting from' : 'Day'}</span><input type="date" min={today()} value={day} onChange={(e) => setDay(e.target.value)} /></label>
        <label className="xe-field"><span className="xe-label">Start time</span><input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      <label className="xe-check"><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /><span>It runs on the same days every week</span></label>
      {repeat && (
        <>
          <div className="xe-days" role="group" aria-label="Days of the week">
            {DAYS.map((d, i) => <button key={d} type="button" aria-pressed={weekdays.includes(i)} className={weekdays.includes(i) ? 'on' : ''} onClick={() => setWeekdays(weekdays.includes(i) ? weekdays.filter((x) => x !== i) : [...weekdays, i])}>{d}</button>)}
          </div>
          <label className="xe-field"><span className="xe-label">For how long</span>
            <select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>{[1, 2, 4, 6, 8, 12].map((w) => <option key={w} value={w}>{w === 1 ? '1 week' : `${w} weeks`}</option>)}</select>
          </label>
        </>
      )}
      <button type="button" className="ui-btn" onClick={repeat ? addRepeat : addOne}><AddRegular /> {repeat ? 'Add these dates' : 'Add this date'}</button>
      {dates.length > 0 && (
        <ul className="xe-datelist" aria-label="Dates added">
          {dates.map((d) => (
            <li key={d.getTime()}><span><b>{dayLabel(d)}</b> {timeLabel(d)}</span><button type="button" aria-label={`Remove ${dayLabel(d)}`} onClick={() => onChange(dates.filter((x) => x !== d))}><DismissRegular /></button></li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** /experiences/new and /experiences/:slug/edit: describe it, set the price, pick the dates. */
export default function ExperienceEdit() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [me, setMe] = useState(undefined)
  const [existing, setExisting] = useState(slug ? undefined : null)
  const [form, setForm] = useState(EMPTY)
  const [dates, setDates] = useState([])
  const [payout, setPayout] = useState(undefined)
  const [sales, setSales] = useState({ enabled: false, commission: 5 })
  const [uploading, setUploading] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const fileInput = useRef(null)
  const errorRef = useRef(null)

  useEffect(() => {
    let live = true
    supabase?.auth.getSession().then(async ({ data }) => {
      const uid = data?.session?.user?.id || null
      if (!live) return
      setMe(uid)
      if (!uid) return
      myEventPayout().then((p) => live && setPayout(p)).catch(() => live && setPayout(null))
      ticketSales().then((s) => live && setSales(s)).catch(() => {})
      if (slug) {
        const { data: row } = await supabase.from('experiences').select('*').eq('slug', slug).maybeSingle()
        if (!live) return
        if (!row || row.operator_id !== uid) { setExisting(null); setForm(null); return }
        setExisting(row)
        setForm({ ...EMPTY, ...row, summary: row.summary || '', area: row.area || '', meeting_point: row.meeting_point || '', price: String(row.price), group_size: String(row.group_size), photos: row.photos || [], includes: row.includes || [], bring: row.bring || [] })
      }
    })
    return () => { live = false }
  }, [slug])

  if (me === undefined || existing === undefined) return <div className="xe"><div className="xq-skel" style={{ height: 240, borderRadius: 16, marginTop: 24 }} aria-busy="true" /></div>
  if (!me) return <SignInPrompt title="Sign in to list an experience" redirect={slug ? `/experiences/${slug}/edit` : '/experiences/new'}>Take bookings for your boat cruise, tour, class or beach day on Wanda.</SignInPrompt>
  if (!form) return <EmptyState mark title="We couldn’t find this experience" action={<Link to="/experiences" className="ui-btn ui-btn--primary">See things to do</Link>} />

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const fail = (msg) => { setError(msg); setTimeout(() => errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50) }

  async function addPhotos(files) {
    const room = MAX_PHOTOS - form.photos.length
    for (const picked of [...files].slice(0, room)) {
      const file = await editImage(picked, { title: 'Photo', ratios: ['original', '4:3', '1:1', '16:9'], ratio: 'original' })
      if (!file) continue
      setUploading((n) => n + 1)
      try { const url = await uploadFile(file, 'events'); setForm((f) => ({ ...f, photos: [...f.photos, url].slice(0, MAX_PHOTOS) })) } catch { toast('A photo didn’t upload. Try again.') }
      setUploading((n) => n - 1)
    }
  }

  async function submit(e) {
    e.preventDefault()
    const problem = experienceProblem(form)
    if (problem) { fail(problem); return }
    if (!existing && dates.length === 0) { fail('Add at least one date people can book.'); return }
    if (!payout) { fail('Add the bank account your money should go to (at the bottom of this page).'); return }
    setSaving(true); setError(null)
    try {
      const saved = await saveExperience(me, form, existing)
      if (!existing) await addSessions(saved, dates)
      trackFeature(existing ? 'experience.edited' : 'experience.created', { dates: dates.length })
      toast(existing ? 'Changes saved' : 'Sent for review. We’ll tell you when it’s live.')
      navigate(`/experiences/${saved.slug}/manage`, { replace: true })
    } catch (err) {
      fail(err.message || 'That didn’t save. Try again.')
      setSaving(false)
    }
  }

  return (
    <form className="xe" onSubmit={submit} noValidate>
      <header className="xe-head">
        <button type="button" className="cv-icon" aria-label="Back" onClick={() => goBack(navigate, existing ? `/experiences/${existing.slug}/manage` : '/experiences')}><ArrowLeftRegular /></button>
        <h1>{existing ? 'Edit experience' : 'List an experience'}</h1>
      </header>
      {!existing && <p className="xe-lead">Tell people what you offer and when. They book and pay on Wanda, and the money goes to your bank. Wanda keeps {sales.commission ?? 5}% of each booking.</p>}
      {error && <p className="xe-error" role="alert" ref={errorRef}>{error}</p>}

      <section>
        <h2>The basics</h2>
        <label className="xe-field"><span className="xe-label">Name</span><input value={form.title} maxLength={80} placeholder="Sunset boat cruise on the Lagos Lagoon" onChange={set('title')} /></label>
        <label className="xe-field"><span className="xe-label">Kind</span>
          <select value={form.category} onChange={set('category')}>{CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </label>
        <label className="xe-field"><span className="xe-label">In one line <i>(optional)</i></span><input value={form.summary} maxLength={140} placeholder="Two hours on the water with music, drinks and the skyline" onChange={set('summary')} /></label>
      </section>

      <section>
        <h2>Photos</h2>
        <small className="xe-hint">Up to {MAX_PHOTOS}. Use your own real photos; the first one is the cover.</small>
        <div className="xe-photos">
          {form.photos.map((p, i) => (
            <span key={p} className="xe-photo">
              <img src={img(p, 320)} alt="" />
              {i === 0 && <em>Cover</em>}
              <button type="button" aria-label="Remove photo" onClick={() => setForm((f) => ({ ...f, photos: f.photos.filter((x) => x !== p) }))}><DismissRegular /></button>
            </span>
          ))}
          {Array.from({ length: uploading }).map((_, i) => <span key={`u${i}`} className="xe-photo xq-skel" aria-label="Uploading" />)}
          {form.photos.length + uploading < MAX_PHOTOS && (
            <button type="button" className="xe-photo xe-photo-add" onClick={() => fileInput.current?.click()}><ImageAddRegular /><span>Add photo</span></button>
          )}
        </div>
        <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => { addPhotos(e.target.files || []); e.target.value = '' }} />
      </section>

      <section>
        <h2>The details</h2>
        <label className="xe-field"><span className="xe-label">What happens</span>
          <textarea rows={6} maxLength={4000} value={form.description} placeholder="Where you go, what guests do and see, and anything that makes it special." onChange={set('description')} />
        </label>
        <LineList label="What’s included" hint="One at a time, such as drinks, life jackets or a guide." placeholder="Life jackets" items={form.includes} onChange={(v) => setForm((f) => ({ ...f, includes: v }))} />
        <LineList label="What to bring (optional)" placeholder="Sunscreen" items={form.bring} onChange={(v) => setForm((f) => ({ ...f, bring: v }))} />
      </section>

      <section>
        <h2>Where</h2>
        <label className="xe-field"><span className="xe-label">Area</span><input value={form.area} maxLength={60} placeholder="Victoria Island" onChange={set('area')} /></label>
        <label className="xe-field"><span className="xe-label">Where guests meet you</span><input value={form.meeting_point} maxLength={200} placeholder="Five Cowries Terminal, Falomo, Ikoyi" onChange={set('meeting_point')} /></label>
      </section>

      <section>
        <h2>Price and size</h2>
        <div className="xe-two">
          <label className="xe-field"><span className="xe-label">Price per person</span>
            <span className="xe-money"><b>₦</b><input inputMode="numeric" value={form.price} placeholder="25000" onChange={(e) => setForm((f) => ({ ...f, price: e.target.value.replace(/\D/g, '').slice(0, 7) }))} /></span>
          </label>
          <label className="xe-field"><span className="xe-label">Guests each time</span><input inputMode="numeric" value={form.group_size} onChange={(e) => setForm((f) => ({ ...f, group_size: e.target.value.replace(/\D/g, '').slice(0, 3) }))} /></label>
        </div>
        <label className="xe-field"><span className="xe-label">How long it lasts</span>
          <select value={form.duration_min} onChange={(e) => setForm((f) => ({ ...f, duration_min: Number(e.target.value) }))}>{DURATIONS.map(([m, l]) => <option key={m} value={m}>{l}</option>)}</select>
        </label>
        {Number(form.price) >= 500 && <small className="xe-hint">You receive ₦{Math.round(Number(form.price) * (1 - (sales.commission ?? 5) / 100)).toLocaleString('en-NG')} for each guest.</small>}
      </section>

      {!existing && (
        <section>
          <h2>Dates</h2>
          <small className="xe-hint">Add each time it runs. You can add more later.</small>
          <DatesEditor dates={dates} onChange={setDates} />
        </section>
      )}

      <section>
        <h2>Getting paid</h2>
        {payout === undefined ? <div className="xq-skel" style={{ height: 60, borderRadius: 12 }} /> : <EventPayoutSetup payout={payout} commission={sales.commission ?? 5} onConnected={setPayout} />}
      </section>

      <div className="xe-foot">
        <button className="ui-btn ui-btn--primary" disabled={saving || uploading > 0}>{saving ? 'Saving…' : uploading > 0 ? 'Uploading photos…' : existing ? 'Save changes' : 'Send for review'}</button>
      </div>
    </form>
  )
}
