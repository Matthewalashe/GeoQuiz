import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownloadRegular, ChevronDownRegular, ChevronLeftRegular, ChevronRightRegular, LockClosedRegular,
} from '@fluentui/react-icons'
import { toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'
import { answerable } from '../lib/events.js'
import {
  responsesOf, summarise, dailySeries, guestName, exportCsv, exportXlsx, exportDocx, exportPdf,
} from '../lib/responses.js'
import { BarList, Columns, DailyLine, Kpis } from './ResponseCharts.jsx'
import { AnswerValue } from './FormFile.jsx'
import './responses.css'

const FORMATS = [
  ['csv', 'CSV', exportCsv, false], ['xlsx', 'Excel', exportXlsx, true], ['pdf', 'PDF report', exportPdf, true], ['docx', 'Word', exportDocx, true],
]

/** One question on the Summary tab. */
function QuestionSummary({ s }) {
  const [all, setAll] = useState(false)
  return (
    <section className="ers-q">
      <h3>{s.field.label}</h3>
      <p className="ers-count">{s.answered} of {s.total} answered{s.kind === 'bars' && s.multi ? '. People could pick more than one.' : ''}</p>
      {s.kind === 'bars' && <BarList bars={s.bars} total={s.answered} />}
      {s.kind === 'bars' && s.others.length > 0 && <p className="ers-others"><b>Other:</b> {s.others.slice(0, all ? undefined : 8).join(' · ')}{!all && s.others.length > 8 ? ' …' : ''}</p>}
      {s.kind === 'columns' && (
        <>
          {s.avg != null && <p className="ers-avg"><b>{s.avg.toFixed(1)}</b> average out of {s.max}</p>}
          <Columns columns={s.columns} ends={s.ends} />
        </>
      )}
      {s.kind === 'stats' && (s.avg == null ? <p className="ers-empty">No answers yet.</p> : <Kpis items={[['Average', s.avg.toFixed(1)], ['Lowest', s.min], ['Highest', s.max]]} />)}
      {(s.kind === 'list' || s.kind === 'files') && (
        s.answered === 0 ? <p className="ers-empty">No answers yet.</p> : (
          <ul className="ers-answers">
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
        <button type="button" className="ers-more" onClick={() => setAll(true)}>Show all</button>
      )}
    </section>
  )
}

/** One response at a time, like Google Forms' Individual tab. */
function Individual({ event, list }) {
  const [i, setI] = useState(0)
  const fields = answerable(event.registration_fields)
  if (!list.length) return <p className="ers-empty">No responses yet. They’ll appear here as people register.</p>
  const n = Math.min(i, list.length - 1)
  const r = list[n]
  return (
    <section className="ers-one">
      <div className="ers-one-nav">
        <h3>{guestName(r)}</h3>
        <span>
          <button type="button" className="ed-icon" aria-label="Previous response" disabled={n === 0} onClick={() => setI(n - 1)}><ChevronLeftRegular /></button>
          <b>{n + 1} of {list.length}</b>
          <button type="button" className="ed-icon" aria-label="Next response" disabled={n === list.length - 1} onClick={() => setI(n + 1)}><ChevronRightRegular /></button>
        </span>
      </div>
      <dl>
        {r.guest_email && <div><dt>Email</dt><dd>{r.guest_email}</dd></div>}
        {r.guest_phone && <div><dt>Phone</dt><dd>{r.guest_phone}</dd></div>}
        <div><dt>Registered</dt><dd>{new Date(r.created_at).toLocaleString('en-NG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })}{r.qty > 1 ? ` · ${r.qty} tickets` : ''}{r.checked_in_at ? ' · Checked in' : ''}</dd></div>
        {fields.map((f) => (
          <div key={f.id}><dt>{f.label}</dt><dd><AnswerValue value={r.answers?.[f.id]} empty="No answer" /></dd></div>
        ))}
      </dl>
    </section>
  )
}

/** The one Export button. */
function ExportMenu({ premium, busy, run }) {
  const [open, setOpen] = useState(false)
  const box = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  return (
    <div className="ers-export" ref={box}>
      <button type="button" className="ui-btn" aria-expanded={open} onClick={() => setOpen((v) => !v)}><ArrowDownloadRegular /> {busy ? 'Preparing…' : 'Export'} <ChevronDownRegular /></button>
      {open && (
        <div className="ers-export-menu" role="menu">
          {FORMATS.map((f) => (
            <button key={f[0]} type="button" role="menuitem" onClick={() => { setOpen(false); run(f) }}>
              {f[1]}{f[3] && !premium && <LockClosedRegular aria-label="Premium" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Responses and analytics in Manage event (charts and most exports are Premium). */
export default function EventResponses({ event, rsvps, onSeePremium }) {
  const [tab, setTab] = useState(event.premium ? 'summary' : 'one')
  const [busy, setBusy] = useState(false)
  const list = useMemo(() => responsesOf(rsvps), [rsvps])
  const summary = useMemo(() => summarise(event, rsvps), [event, rsvps])
  const series = useMemo(() => dailySeries(rsvps), [rsvps])
  const premium = !!event.premium

  async function run([id, label, fn, paid]) {
    if (paid && !premium) { toast(`${label} export is part of Premium`); onSeePremium(); return }
    setBusy(true)
    try { await fn(event, rsvps, { dark: document.documentElement.dataset.theme === 'dark' }); trackFeature('event.export', { format: id }) } catch (e) { toast(e.message || 'Export failed') }
    setBusy(false)
  }

  return (
    <div className="ers">
      <div className="ers-head">
        <h2>{list.length} {list.length === 1 ? 'response' : 'responses'}</h2>
        <ExportMenu premium={premium} busy={busy} run={run} />
      </div>
      <div className="mg-subtabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'summary'} className={tab === 'summary' ? 'on' : ''} onClick={() => setTab('summary')}>Summary</button>
        <button type="button" role="tab" aria-selected={tab === 'one'} className={tab === 'one' ? 'on' : ''} onClick={() => setTab('one')}>Individual</button>
      </div>

      {tab === 'one' ? <Individual event={event} list={list} /> : premium ? (
        <>
          <section className="ers-q"><h3>Registrations per day</h3><DailyLine series={series} /></section>
          {summary.length ? summary.map((s) => <QuestionSummary key={s.field.id} s={s} />) : <p className="ers-empty">This event has no form questions. Add some from Edit event.</p>}
        </>
      ) : (
        <>
          {summary[0] && <QuestionSummary s={summary[0]} />}
          <div className="ers-lock">
            <h3>{summary.length > 1 ? `See all ${summary.length} questions as charts` : 'See your responses as charts'}</h3>
            <p>Premium adds a chart for every question, registrations per day, and Excel, PDF and Word exports.</p>
            <button type="button" className="ui-btn" onClick={onSeePremium}>See what Premium includes</button>
          </div>
        </>
      )}
    </div>
  )
}
