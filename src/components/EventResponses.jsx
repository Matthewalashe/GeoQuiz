import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftRegular, ArrowDownloadRegular, CheckmarkStarburstFilled, CheckmarkRegular, ChevronLeftRegular, ChevronRightRegular, LockClosedRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { goBack } from '../lib/nav.js'
import { toast } from '../lib/share.js'
import { openTopUp } from '../lib/topup.js'
import { trackFeature } from '../lib/analytics.js'
import { getPrices, naira } from '../lib/plans.js'
import { answerable } from '../lib/events.js'
import {
  responsesOf, summarise, dailySeries, kpis, guestName, buyEventPremium, exportCsv, exportXlsx, exportDocx, exportPdf,
} from '../lib/responses.js'
import { BarList, Columns, DailyLine, Kpis } from './ResponseCharts.jsx'
import { AnswerValue } from './FormFile.jsx'
import { EmptyState } from './ui/index.jsx'
import './responses.css'

const FORMATS = [
  ['csv', 'CSV', exportCsv, false], ['xlsx', 'Excel', exportXlsx, true], ['pdf', 'PDF report', exportPdf, true], ['docx', 'Word', exportDocx, true],
]

/** One question's card on the Summary tab. */
function QuestionSummary({ s }) {
  const [all, setAll] = useState(false)
  return (
    <section className="rs-card">
      <h2>{s.field.label}</h2>
      <small>{s.answered} of {s.total} answered{s.kind === 'bars' && s.multi ? ' · people could pick more than one' : ''}</small>
      {s.kind === 'bars' && <BarList bars={s.bars} total={s.answered} />}
      {s.kind === 'bars' && s.others.length > 0 && <p className="rs-others"><b>Other:</b> {s.others.slice(0, all ? undefined : 8).join(' · ')}{!all && s.others.length > 8 ? ' …' : ''}</p>}
      {s.kind === 'columns' && (
        <>
          {s.avg != null && <div className="rs-avg"><b>{s.avg.toFixed(1)}</b><small>average out of {s.max}</small></div>}
          <Columns columns={s.columns} ends={s.ends} />
        </>
      )}
      {s.kind === 'stats' && (s.avg == null ? <p className="rs-empty">No answers yet.</p> : <Kpis items={[['Average', s.avg.toFixed(1)], ['Lowest', s.min], ['Highest', s.max]]} />)}
      {(s.kind === 'list' || s.kind === 'files') && (
        s.answered === 0 ? <p className="rs-empty">No answers yet.</p> : (
          <ul className="rs-answers">
            {(s.kind === 'files' ? s.files : s.answers).slice(0, all ? undefined : 10).map((a, i) => (
              <li key={i}>
                <span>{s.kind === 'files' ? <AnswerValue value={a.value} /> : a.text}</span>
                <small>{a.name}</small>
              </li>
            ))}
          </ul>
        )
      )}
      {!all && ((s.kind === 'list' && s.answers.length > 10) || (s.kind === 'files' && s.files.length > 10) || (s.kind === 'bars' && s.others.length > 8)) && (
        <button type="button" className="rs-more" onClick={() => setAll(true)}>Show all</button>
      )}
    </section>
  )
}

/** One response at a time, like Google Forms' Individual tab. */
function Individual({ event, list }) {
  const [i, setI] = useState(0)
  const fields = answerable(event.registration_fields)
  if (!list.length) return <p className="rs-empty">No responses yet.</p>
  const n = Math.min(i, list.length - 1)
  const r = list[n]
  return (
    <section className="rs-card rs-one">
      <div className="rs-one-nav">
        <button type="button" className="rs-icon" aria-label="Previous response" disabled={n === 0} onClick={() => setI(n - 1)}><ChevronLeftRegular /></button>
        <b>{n + 1} of {list.length}</b>
        <button type="button" className="rs-icon" aria-label="Next response" disabled={n === list.length - 1} onClick={() => setI(n + 1)}><ChevronRightRegular /></button>
      </div>
      <dl>
        <div><dt>Name</dt><dd>{guestName(r)}</dd></div>
        {r.guest_email && <div><dt>Email</dt><dd>{r.guest_email}</dd></div>}
        {r.guest_phone && <div><dt>Phone</dt><dd>{r.guest_phone}</dd></div>}
        <div><dt>Registered</dt><dd>{new Date(r.created_at).toLocaleString('en-NG')}{r.qty > 1 ? ` · ${r.qty} tickets` : ''}{r.checked_in_at ? ' · checked in' : ''}</dd></div>
        {fields.map((f) => (
          <div key={f.id}><dt>{f.label}</dt><dd><AnswerValue value={r.answers?.[f.id]} empty="No answer" /></dd></div>
        ))}
      </dl>
    </section>
  )
}

/** Responses and analytics for an event's organiser and co-admins (charts and exports are Premium). */
export default function EventResponses() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [event, setEvent] = useState(undefined)
  const [rsvps, setRsvps] = useState(null)
  const [role, setRole] = useState(null) // 'organiser' | 'admin' | null
  const [tab, setTab] = useState('summary')
  const [price, setPrice] = useState(5000)
  const [busy, setBusy] = useState(null)

  useEffect(() => {
    let live = true
    ;(async () => {
      const [{ data: auth }, { data: ev }] = await Promise.all([supabase.auth.getSession(), supabase.from('events').select('*').eq('slug', slug).maybeSingle()])
      if (!live) return
      const uid = auth?.session?.user?.id
      if (!ev || !uid) { setEvent(ev || null); setRole(null); return }
      let r = ev.organizer_id === uid ? 'organiser' : null
      if (!r) {
        const { data: tm } = await supabase.from('event_team').select('role').eq('event_id', ev.id).eq('user_id', uid).eq('status', 'active').maybeSingle()
        if (tm?.role === 'admin') r = 'admin'
      }
      if (!live) return
      setEvent(ev); setRole(r)
      if (!r) return
      const { data } = await supabase.from('event_rsvps').select('*, profiles:user_id(username,full_name)').eq('event_id', ev.id).order('created_at', { ascending: true })
      if (live) setRsvps(data || [])
    })()
    getPrices().then((p) => { if (live && p.event_premium?.naira) setPrice(p.event_premium.naira) })
    return () => { live = false }
  }, [slug])

  const list = useMemo(() => responsesOf(rsvps), [rsvps])
  const summary = useMemo(() => (event && rsvps ? summarise(event, rsvps) : []), [event, rsvps])
  const series = useMemo(() => dailySeries(rsvps), [rsvps])
  const k = useMemo(() => (event && rsvps ? kpis(event, rsvps) : null), [event, rsvps])

  if (event === undefined || (role && !rsvps)) return <section className="rs"><div className="rs-card" style={{ height: 240 }} aria-busy="true" /></section>
  if (!event) return <EmptyState mark title="We couldn’t find this event" action={<Link to="/pass" className="ui-btn ui-btn--primary">Events</Link>} />
  if (!role) return <EmptyState mark title="Only the organiser can see responses" action={<Link to={`/pass/${slug}`} className="ui-btn ui-btn--primary">Go to the event</Link>}>Sign in with the organiser’s account, or ask them to add you as a co-admin.</EmptyState>

  const premium = !!event.premium
  async function upgrade() {
    if (role !== 'organiser') { toast('Ask the organiser to make this event Premium'); return }
    setBusy('premium')
    try {
      const r = await buyEventPremium(event.id)
      if (r?.success) { setEvent({ ...event, premium: true }); toast('Your event is Premium. Charts and exports are on.'); trackFeature('event.premium', { id: event.id }) }
      else if (r?.reason === 'insufficient_naira') { toast(`You need ${naira(r.needed - r.naira)} more in your wallet`); openTopUp('naira') }
      else toast('That didn’t go through. Try again.')
    } catch (e) { toast(e.message) }
    setBusy(null)
  }
  async function run([id, label, fn, paid]) {
    if (paid && !premium) { document.getElementById('rs-upsell')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); toast(`${label} export is part of Premium`); return }
    setBusy(id)
    try { await fn(event, rsvps, { dark: document.documentElement.dataset.theme === 'dark' }); trackFeature('event.export', { format: id }) } catch (e) { toast(e.message || 'Export failed') }
    setBusy(null)
  }

  const upsell = (
    <div className="rs-upsell" id="rs-upsell">
      <div>
        <b>Make this a Premium event</b>
        <ul>
          <li><CheckmarkRegular /> A chart for every question, like Google Forms</li>
          <li><CheckmarkRegular /> Registrations over time and averages</li>
          <li><CheckmarkRegular /> Export to Excel, PDF report and Word</li>
          <li><CheckmarkRegular /> A “Verified event” badge and a top spot on Events</li>
        </ul>
        <button type="button" className="ui-btn ui-btn--primary" disabled={busy === 'premium'} onClick={upgrade}>
          {busy === 'premium' ? 'Upgrading…' : role === 'organiser' ? `Upgrade · ${naira(price)} for this event` : 'Ask the organiser to upgrade'}
        </button>
        <small>Paid once from your Wanda wallet. CSV export stays free.</small>
      </div>
    </div>
  )

  return (
    <section className="rs">
      <header className="rs-top">
        <button type="button" className="rs-icon" aria-label="Back" onClick={() => goBack(navigate, `/pass/${slug}`)}><ArrowLeftRegular /></button>
        <div>
          <small>Responses</small>
          <h1>{event.title}</h1>
          {premium && <span className="rs-badge"><CheckmarkStarburstFilled /> Premium</span>}
        </div>
      </header>

      {k && <Kpis items={[['Responses', k.responses], ['Going', k.guests], ['Checked in', k.checkedIn], ...(k.pending ? [['Waiting', k.pending]] : []), ...(k.revenue ? [['Ticket sales', naira(k.revenue)]] : [])]} />}

      <div className="rs-export" role="group" aria-label="Export">
        {FORMATS.map((f) => (
          <button key={f[0]} type="button" className="ui-btn" aria-disabled={f[3] && !premium} disabled={busy === f[0]} onClick={() => run(f)}>
            {f[3] && !premium ? <LockClosedRegular /> : <ArrowDownloadRegular />} {busy === f[0] ? 'Preparing…' : f[1]}
          </button>
        ))}
      </div>

      <div className="rs-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'summary'} className={tab === 'summary' ? 'on' : ''} onClick={() => setTab('summary')}>Summary</button>
        <button type="button" role="tab" aria-selected={tab === 'one'} className={tab === 'one' ? 'on' : ''} onClick={() => setTab('one')}>Individual ({list.length})</button>
      </div>

      {tab === 'one' ? <Individual event={event} list={list} /> : premium ? (
        <>
          <section className="rs-card"><h2>Registrations per day</h2><DailyLine series={series} /></section>
          {summary.length ? summary.map((s) => <QuestionSummary key={s.field.id} s={s} />) : <p className="rs-empty">This event has no form questions. Add some from “Edit event”.</p>}
        </>
      ) : (
        <div className="rs-locked">
          <div className="rs-preview" aria-hidden="true">
            <section className="rs-card"><h2>Registrations per day</h2><DailyLine series={series.length ? series : [{ date: '2026-01-01', count: 2 }, { date: '2026-01-02', count: 5 }, { date: '2026-01-03', count: 3 }]} /></section>
            {(summary.length ? summary.slice(0, 2) : []).map((s) => <QuestionSummary key={s.field.id} s={s} />)}
          </div>
          {upsell}
        </div>
      )}
    </section>
  )
}
