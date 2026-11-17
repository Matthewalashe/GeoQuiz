import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftRegular, ChevronRightRegular, CopyRegular, EditRegular, OpenRegular, ShareRegular, DeleteRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { addSessions, operatorSessions, removeSession, setExperienceStatus, naira, dayLabel, timeLabel } from '../lib/experiences.js'
import { copyText, shareLink, toast } from '../lib/share.js'
import { goBack } from '../lib/nav.js'
import { SignInPrompt, EmptyState } from './ui/index.jsx'
import { DatesEditor } from './ExperienceEdit.jsx'
import SEO from './SEO.jsx'
import './experiences.css'

const STATUS = {
  pending: ['Waiting for review', 'The Wanda team checks every new experience. You’ll get a notification when it’s live.'],
  published: ['Live', 'People can find and book this.'],
  paused: ['Paused', 'People can’t see or book it until you resume it.'],
  rejected: ['Needs changes', 'Edit it and save to send it again.'],
}

/** /experiences/:slug/manage: the host's page. Status, the link to share, and every date with its bookings. */
export default function ExperienceManage() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [me, setMe] = useState(undefined)
  const [x, setX] = useState(undefined)
  const [sessions, setSessions] = useState(null)
  const [adding, setAdding] = useState(false)
  const [dates, setDates] = useState([])
  const [busy, setBusy] = useState(false)
  const [now] = useState(() => Date.now())

  const load = useCallback(async (id) => setSessions(await operatorSessions(id)), [])

  useEffect(() => {
    let live = true
    supabase?.auth.getSession().then(async ({ data }) => {
      const uid = data?.session?.user?.id || null
      if (!live) return
      setMe(uid)
      if (!uid) return
      const { data: row } = await supabase.from('experiences').select('*').eq('slug', slug).maybeSingle()
      if (!live) return
      if (!row || row.operator_id !== uid) { setX(null); return }
      setX(row)
      load(row.id)
    })
    return () => { live = false }
  }, [slug, load])

  if (me === undefined || (me && x === undefined)) return <div className="xm"><div className="xq-skel" style={{ height: 220, borderRadius: 16, marginTop: 24 }} aria-busy="true" /></div>
  if (!me) return <SignInPrompt title="Sign in to manage this experience" redirect={`/experiences/${slug}/manage`} />
  if (!x) return <EmptyState mark title="Only the host can open this" action={<Link to={`/experiences/${slug}`} className="ui-btn ui-btn--primary">Go to the experience</Link>} />

  const link = `https://visitnaija.online/experiences/${x.slug}`
  const [title, note] = STATUS[x.status] || STATUS.pending
  const upcoming = (sessions || []).filter((s) => new Date(s.start_date).getTime() > now - 6 * 3600e3)
  const past = (sessions || []).filter((s) => !upcoming.includes(s))
  const booked = (sessions || []).reduce((n, s) => n + s.booked, 0)
  const earned = (sessions || []).reduce((n, s) => n + s.booked * Number(s.price || 0), 0)

  async function saveDates() {
    setBusy(true)
    try { const n = await addSessions(x, dates); toast(n === 1 ? 'Date added' : `${n} dates added`); setDates([]); setAdding(false); await load(x.id) } catch (e) { toast(e.message) }
    setBusy(false)
  }
  async function drop(s) {
    if (!window.confirm(`Remove ${dayLabel(s.start_date)} at ${timeLabel(s.start_date)}?`)) return
    try { await removeSession(s); await load(x.id) } catch (e) { toast(e.message) }
  }
  async function toggle() {
    try { const status = await setExperienceStatus(x.id, x.status === 'paused' ? 'published' : 'paused'); setX({ ...x, status }); toast(status === 'paused' ? 'Paused' : 'Live again') } catch (e) { toast(e.message) }
  }

  const row = (s) => (
    <li key={s.id}>
      <Link to={`/pass/${s.slug}/manage?tab=door`} className="xm-date">
        <span className="xm-when"><b>{new Date(s.start_date).getDate()}</b>{new Date(s.start_date).toLocaleDateString('en-NG', { month: 'short' })}</span>
        <span className="xm-what"><b>{new Date(s.start_date).toLocaleDateString('en-NG', { weekday: 'long' })}, {timeLabel(s.start_date)}</b>
          <small>{s.booked} of {s.max_capacity} booked</small>
          <i className="xm-bar"><i style={{ width: `${Math.min(100, (s.booked / Math.max(1, s.max_capacity)) * 100)}%` }} /></i>
        </span>
        <ChevronRightRegular aria-hidden="true" />
      </Link>
      {s.booked === 0 && new Date(s.start_date).getTime() > now && <button type="button" className="xm-drop" aria-label={`Remove ${dayLabel(s.start_date)}`} onClick={() => drop(s)}><DeleteRegular /></button>}
    </li>
  )

  return (
    <section className="xm">
      <SEO title={`Manage: ${x.title}`} noIndex />
      <button type="button" className="xm-back" onClick={() => goBack(navigate, '/dashboard?tab=events')}><ArrowLeftRegular /> My events</button>
      <header className="xm-head">
        <h1>{x.title}</h1>
        <p className={`xm-status xm-status--${x.status}`}><b>{title}</b> {x.status === 'rejected' && x.review_note ? x.review_note : note}</p>
      </header>

      <dl className="xm-stats">
        <div><dt>Booked</dt><dd>{booked}</dd></div>
        <div><dt>Sales</dt><dd title={naira(earned)}>{earned >= 100000 ? `₦${new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(earned)}` : naira(earned)}</dd></div>
        <div><dt>Dates open</dt><dd>{upcoming.length}</dd></div>
      </dl>

      <div className="xm-acts">
        <Link className="ui-btn" to={`/experiences/${x.slug}/edit`}><EditRegular /> Edit</Link>
        <Link className="ui-btn" to={`/experiences/${x.slug}`}><OpenRegular /> View page</Link>
        {(x.status === 'published' || x.status === 'paused') && <button type="button" className="ui-btn" onClick={toggle}>{x.status === 'paused' ? 'Resume' : 'Pause'}</button>}
      </div>

      {x.status === 'published' && (
        <section>
          <h2>Share</h2>
          <div className="xm-link">
            <span>{link.replace('https://', '')}</span>
            <button type="button" className="ui-btn" onClick={() => copyText(link, 'Link copied')}><CopyRegular /> Copy</button>
            <button type="button" className="ui-btn ui-btn--primary" onClick={() => shareLink({ title: x.title, text: `${x.title} on Wanda:`, url: link })}><ShareRegular /> Share</button>
          </div>
        </section>
      )}

      <section>
        <div className="xm-sec-head">
          <h2>Dates</h2>
          {!adding && <button type="button" className="ui-btn" onClick={() => setAdding(true)}>Add dates</button>}
        </div>
        {adding && (
          <div className="xm-adding">
            <DatesEditor dates={dates} onChange={setDates} />
            <div className="xm-acts">
              <button type="button" className="ui-btn ui-btn--primary" disabled={busy || !dates.length} onClick={saveDates}>{busy ? 'Saving…' : dates.length > 1 ? `Save ${dates.length} dates` : 'Save'}</button>
              <button type="button" className="ui-btn" onClick={() => { setAdding(false); setDates([]) }}>Cancel</button>
            </div>
          </div>
        )}
        {sessions === null ? <div className="xq-skel" style={{ height: 80, borderRadius: 12 }} />
          : upcoming.length === 0 ? <p className="xm-none">No dates coming up. Add one so people can book.</p>
          : <ul className="xm-dates">{upcoming.map(row)}</ul>}
        {upcoming.length > 0 && <p className="xm-hint">Tap a date for its guest list and to scan passes at the start.</p>}
      </section>

      {past.length > 0 && (
        <section>
          <h2>Past dates</h2>
          <ul className="xm-dates xm-dates--past">{past.slice(-10).reverse().map(row)}</ul>
        </section>
      )}
    </section>
  )
}
