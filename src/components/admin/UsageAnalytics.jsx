import { Fragment, useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import './UsageAnalytics.css'
import LiveNow from './LiveNow.jsx'
import PersonActivity from './PersonActivity.jsx'
import FirstVisits from './FirstVisits.jsx'

const RANGES = [[1, 'Today'], [7, '7 days'], [30, '30 days'], [90, '90 days']]
const VERTICAL_NAMES = {
  home: 'Home', explore: 'Explore', events: 'Events', games: 'Games', world: 'Wanda World', artisans: 'Businesses',
  business: 'Businesses', messages: 'Messages', deals: 'Deals', account: 'Account', admin: 'Admin', other: 'Other',
}
const EVENT_NAMES = {
  session_start: 'Opened app', page_view: 'Viewed', page_time: 'Spent time', feature: 'Used',
  install_prompt: 'Saw install prompt', install: 'Installed app', launch: 'Launched installed app', error: 'Error', engaged: 'First tap',
}

const fmt = (n) => Number(n || 0).toLocaleString('en-NG')
const minutes = (m) => (m >= 120 ? `${(m / 60).toFixed(1)} h` : `${fmt(m)} min`)
const ms = (v) => minutes(Math.round((v || 0) / 60000))
const when = (t) => {
  const d = new Date(t), s = (Date.now() - d) / 1000
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`
  return d.toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
}
const place = (r) => [r.city, r.region, r.country].filter((x) => x && x !== '?').join(', ') || 'Unknown'

function Bars({ rows, value, label, max }) {
  const top = max ?? Math.max(1, ...rows.map(value))
  return (
    <div className="ua-bars">
      {rows.map((r, i) => (
        <div className="ua-bar" key={i}>
          <span className="ua-bar-label">{label(r)}</span>
          <span className="ua-bar-track"><i style={{ width: `${(100 * value(r)) / top}%` }} /></span>
          <b>{fmt(value(r))}</b>
        </div>
      ))}
      {!rows.length && <p className="ua-empty">No data yet</p>}
    </div>
  )
}

function DailyChart({ days }) {
  if (!days.length) return <p className="ua-empty">No data yet</p>
  const W = 640, H = 160, pad = 4
  const maxD = Math.max(1, ...days.map((d) => d.devices))
  const maxV = Math.max(1, ...days.map((d) => d.views))
  const bw = (W - pad * 2) / days.length
  const line = days.map((d, i) => `${pad + bw * i + bw / 2},${H - 18 - ((H - 30) * d.views) / maxV}`).join(' ')
  return (
    <div className="ua-chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label="Daily active devices and page views">
        {days.map((d, i) => {
          const h = ((H - 30) * d.devices) / maxD
          return <rect key={d.day} x={pad + bw * i + bw * 0.15} y={H - 18 - h} width={bw * 0.7} height={h} rx="2" className="ua-chart-bar"><title>{`${d.day}: ${d.devices} devices, ${d.views} views, ${d.minutes} min`}</title></rect>
        })}
        <polyline points={line} className="ua-chart-line" />
        <text x={pad} y={H - 4} className="ua-chart-axis">{days[0].day.slice(5)}</text>
        <text x={W - pad} y={H - 4} textAnchor="end" className="ua-chart-axis">{days[days.length - 1].day.slice(5)}</text>
      </svg>
      <div className="ua-legend"><span><i className="ua-key ua-key--bar" /> Active devices</span><span><i className="ua-key ua-key--line" /> Page views</span></div>
    </div>
  )
}

async function fetchUsage(days, device) {
  if (!supabase) return { error: 'Supabase is not configured.' }
  // the server checks you are staff and reads with the service role (api/admin-analytics.js)
  const { data: { session } } = await supabase.auth.getSession()
  try {
    const r = await fetch(`/api/admin-analytics?days=${days}${device ? `&device=${encodeURIComponent(device)}` : ''}`, {
      headers: { Authorization: `Bearer ${session?.access_token || ''}` },
    })
    const j = await r.json().catch(() => ({}))
    if (r.ok) return { summary: j.summary, devices: j.devices || [], log: j.log || [] }
    if (r.status !== 503 && r.status !== 404) return { error: j.error || `Usage didn’t load (${r.status}).` }
  } catch { /* fall back to the database functions below */ }
  const [s, d, l] = await Promise.all([
    supabase.rpc('analytics_summary', { p_days: days }),
    supabase.rpc('analytics_devices_list', { p_limit: 100 }),
    supabase.rpc('analytics_recent', { p_limit: 100, p_device: device }),
  ])
  const err = s.error || d.error || l.error
  if (err) {
    return {
      error: /function|does not exist|PGRST202|42883/i.test(`${err.code} ${err.message}`)
        ? 'Usage tracking is not set up yet. Run supabase/analytics.sql and supabase/analytics-v2.sql in the Supabase SQL editor.'
        : err.message,
    }
  }
  return { summary: s.data, devices: d.data || [], log: l.data || [] }
}

const ERROR_NOISE = /^Script error\.?$|Java object is gone|Lock was stolen by another request|Lock broken by another request/i

/** The errors browsers reported, grouped by message: how often, where, on which browsers, and when. */
function ErrorReport({ days, refresh }) {
  const [all, setRows] = useState(null)
  const [problem, setProblem] = useState(null)
  useEffect(() => {
    let live = true
    supabase.rpc('analytics_errors', { p_days: days }).then(({ data, error }) => {
      if (!live) return
      if (error) setProblem(/function|does not exist|PGRST202|42883/i.test(`${error.code} ${error.message}`)
        ? 'Run supabase/update-2026-12-01-error-report-fix.sql in Supabase to see the error report.' : error.message)
      else { setProblem(null); setRows(data || []) }
    })
    return () => { live = false }
  }, [days, refresh])
  // older reports include noise the app now ignores: other sites' scripts, in-app browser bridges, the sign-in tab lock
  const rows = all && all.filter((r) => !ERROR_NOISE.test(String(r.message || '').trim()))
  return (
    <section className="ua-card ua-wide" id="ua-errors">
      <h3>Errors <span>grouped by message, last {days} days</span></h3>
      {problem ? <p className="ua-muted">{problem}</p> : !rows ? <p className="ua-muted">Loading…</p> : !rows.length ? <p className="ua-empty">No errors reported</p> : (
        <ol className="ua-errs">
          {rows.map((r) => (
            <li key={r.message}>
              <div className="ua-err-top"><b>{r.times}×</b><code>{r.message}</code></div>
              <div className="ua-err-meta">
                <span>{r.devices} {r.devices === 1 ? 'device' : 'devices'}</span>
                <span>last {when(r.last_at)}</span>
                {r.browsers?.length > 0 && <span>{r.browsers.filter(Boolean).join(', ')}</span>}
              </div>
              {r.paths?.length > 0 && <div className="ua-err-paths">{r.paths.map((p) => <em key={p}>{p}</em>)}</div>}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

const CHANNELS = { search: 'Search engines', social: 'Social media', referral: 'Other websites', campaign: 'Campaign links', direct: 'Direct or WhatsApp', app: 'Installed app', unknown: 'Unknown' }

// where to look for public posts that link to Wanda, per source (private apps have none)
const SITE = 'visitnaija.online'
const LOOK = {
  x: `https://x.com/search?q=${SITE}&f=live`,
  facebook: `https://www.facebook.com/search/posts/?q=${SITE}`,
  threads: `https://www.threads.net/search?q=${SITE}`,
  reddit: `https://www.reddit.com/search/?q=${SITE}`,
  linkedin: `https://www.linkedin.com/search/results/content/?keywords=${SITE}`,
  tiktok: 'https://www.tiktok.com/search?q=visitnaija',
  youtube: `https://www.youtube.com/results?search_query=${SITE}`,
  pinterest: `https://www.pinterest.com/search/pins/?q=${SITE}`,
  google: 'https://search.google.com/search-console',
}
const PRIVATE = new Set(['whatsapp', 'snapchat', 'telegram', 'instagram'])
const lookFor = (r) => LOOK[r.source] || (r.channel === 'referral' ? `https://www.google.com/search?q=${encodeURIComponent(`"${SITE}" site:${r.source}`)}` : null)

/** One source opened: its latest visits, the Wanda page each landed on and the link they came from. */
function SourceVisits({ row, days }) {
  const [list, setList] = useState(null)
  const [problem, setProblem] = useState(null)
  useEffect(() => {
    let live = true
    supabase.rpc('analytics_source_visits', { p_channel: row.channel, p_source: row.source, p_days: days }).then(({ data, error }) => {
      if (!live) return
      if (error) setProblem(/function|does not exist|PGRST202|42883/i.test(`${error.code} ${error.message}`)
        ? 'Run supabase/update-2026-12-28-source-visits.sql to open sources.' : error.message)
      else setList(data || [])
    })
    return () => { live = false }
  }, [row.channel, row.source, days])
  const look = lookFor(row)
  return (
    <div className="ua-srcv">
      <div className="ua-srcv-links">
        {row.channel === 'referral' && <a href={`https://${row.source}`} target="_blank" rel="noopener noreferrer">Open {row.source}</a>}
        {look && <a href={look} target="_blank" rel="noopener noreferrer">{row.source === 'google' ? 'Open Search Console' : 'Find posts linking to Wanda'}</a>}
        {PRIVATE.has(row.source) && <span>Shared in private chats or stories. Those links can’t be seen.</span>}
      </div>
      {problem ? <p className="ua-muted">{problem}</p> : !list ? <p className="ua-muted">Loading…</p> : !list.length ? <p className="ua-empty">No visits</p> : (
        <ul className="ua-srcv-list">
          {list.map((v, i) => (
            <li key={i}>
              <small>{new Date(v.at).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}{v.city ? ` · ${v.city}` : ''}{v.guest ? ' · guest' : ''}</small>
              <span>Landed on <a href={v.landing || '/'} target="_blank" rel="noopener noreferrer">{v.landing || '/'}</a></span>
              {v.ref && <span>From <a href={v.ref} target="_blank" rel="noopener noreferrer">{v.ref.replace(/^https?:\/\/(www\.)?/, '')}</a></span>}
              {v.campaign && <span>Campaign {v.campaign}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Where visits come from: search, social apps, other sites, campaign links, direct, the installed app. */
function TrafficSources({ days, refresh }) {
  const [rows, setRows] = useState(null)
  const [problem, setProblem] = useState(null)
  const [open, setOpen] = useState(null)
  useEffect(() => {
    let live = true
    supabase.rpc('analytics_sources', { p_days: days }).then(({ data, error }) => {
      if (!live) return
      if (error) setProblem(/function|does not exist|PGRST202|42883/i.test(`${error.code} ${error.message}`)
        ? 'Run supabase/update-2026-11-30-traffic-sources.sql in Supabase to see where visitors come from.' : error.message)
      else { setProblem(null); setRows(data || []) }
    })
    return () => { live = false }
  }, [days, refresh])
  const total = (rows || []).reduce((n, r) => n + Number(r.visits), 0)
  const guests = (rows || []).reduce((n, r) => n + Number(r.guest_visits), 0)
  const byChannel = Object.entries((rows || []).reduce((m, r) => ({ ...m, [r.channel]: (m[r.channel] || 0) + Number(r.visits) }), {})).sort((a, b) => b[1] - a[1])
  const top = byChannel[0]?.[1] || 1
  return (
    <section className="ua-card ua-wide" id="ua-sources">
      <h3>Where visitors come from <span>last {days} days{total ? ` · ${fmt(total)} visits, ${fmt(guests)} by guests` : ''}</span></h3>
      {problem ? <p className="ua-muted">{problem}</p> : !rows ? <p className="ua-muted">Loading…</p> : !rows.length ? <p className="ua-empty">No visits recorded yet. Sources are counted from 30 November 2026.</p> : (
        <div className="ua-src">
          <div className="ua-bars">
            {byChannel.map(([ch, n]) => (
              <div className="ua-bar" key={ch}>
                <span className="ua-bar-label">{CHANNELS[ch] || ch}</span>
                <span className="ua-bar-track"><i style={{ width: `${(n / top) * 100}%` }} /></span>
                <b>{fmt(n)}</b>
              </div>
            ))}
          </div>
          <table className="ua-src-table">
            <thead><tr><th>Source</th><th>Visits</th><th>Guests</th><th>Devices</th></tr></thead>
            <tbody>
              {rows.map((r) => {
                const k = `${r.channel}-${r.source}`
                return (
                  <Fragment key={k}>
                    <tr className={`ua-src-row ${open === k ? 'on' : ''}`} onClick={() => setOpen(open === k ? null : k)}>
                      <td><button type="button" className="ua-src-btn" aria-expanded={open === k}><b>{r.source}</b> <small>{CHANNELS[r.channel] || r.channel}</small></button></td>
                      <td>{fmt(r.visits)}</td><td>{fmt(r.guest_visits)}</td><td>{fmt(r.devices)}</td>
                    </tr>
                    {open === k && <tr className="ua-src-open"><td colSpan={4}><SourceVisits row={r} days={days} /></td></tr>}
                  </Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default function UsageAnalytics() {
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [devices, setDevices] = useState([])
  const [log, setLog] = useState([])
  const [device, setDevice] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [refresh, setRefresh] = useState(0)
  // more people than the first 100, and a search
  const [extra, setExtra] = useState([])
  const [moreBusy, setMoreBusy] = useState(false)
  const [q, setQ] = useState('')
  const [found, setFound] = useState(null)
  const people = found || [...devices, ...extra]
  async function morePeople() {
    const last = people[people.length - 1]
    if (!last) return
    setMoreBusy(true)
    const { data: rows } = await supabase.rpc('analytics_devices_page', { p_limit: 100, p_before: last.last_seen, p_q: found ? q : null })
    if (found) setFound((f) => [...f, ...(rows || [])]); else setExtra((x) => [...x, ...(rows || [])])
    setMoreBusy(false)
  }
  async function search(e) {
    e.preventDefault()
    if (!q.trim()) { setFound(null); return }
    const { data: rows, error: err } = await supabase.rpc('analytics_devices_page', { p_limit: 100, p_q: q.trim() })
    setFound(err ? [] : rows || [])
  }

  useEffect(() => {
    let live = true
    fetchUsage(days, device).then((r) => {
      if (!live) return
      if (r.error) setError(r.error)
      else { setError(null); setData(r.summary); setDevices(r.devices); setLog(r.log) }
      setLoading(false)
    })
    return () => { live = false }
  }, [days, device, refresh])

  const load = useCallback(() => { setLoading(true); setRefresh((n) => n + 1) }, [])

  if (error) return <div className="ua"><div className="ua-setup">{error}</div></div>

  const t = data?.totals || {}
  const kpis = [
    ['Active devices', fmt(t.devices), `${fmt(t.new_devices)} new`],
    ['App installs', fmt(t.installs), `${fmt(t.installed_all)} installed in total`],
    ['Signed-in users', fmt(t.signed_in), 'with an account'],
    ['Visits', fmt(t.sessions), `${fmt(t.page_views)} page views`],
    ['Time spent', minutes(t.active_minutes), t.sessions ? `${(t.active_minutes / t.sessions).toFixed(1)} min per visit` : '-'],
    ['Daily / weekly / monthly', `${fmt(t.dau)} / ${fmt(t.wau)} / ${fmt(t.mau)}`, 'active devices'],
    ['Errors', fmt(t.errors), 'reported by browsers'],
  ]

  return (
    <div className="ua">
      <header className="ua-head">
        <div>
          <h2>Usage</h2>
          <p>Installs, visits, time spent, regions and features, first-party, no IP addresses stored.</p>
        </div>
        <div className="ua-range" role="tablist">
          {RANGES.map(([d, l]) => <button key={d} role="tab" aria-selected={days === d} className={days === d ? 'on' : ''} onClick={() => { setLoading(true); setDays(d) }}>{l}</button>)}
          <button onClick={load} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</button>
        </div>
      </header>

      <LiveNow />

      <div className="ua-kpis">
        {kpis.map(([label, value, sub]) => (
          label === 'Errors'
            ? <a className="ua-kpi ua-kpi--link" key={label} href="#ua-errors"><small>{label}</small><b>{value}</b><span>tap to see them</span></a>
            : <div className="ua-kpi" key={label}><small>{label}</small><b>{value}</b><span>{sub}</span></div>
        ))}
      </div>

      <TrafficSources days={days} refresh={refresh} />

      <FirstVisits days={days} refresh={refresh} />

      <ErrorReport days={days} refresh={refresh} />

      <section className="ua-card ua-wide"><h3>Daily activity</h3><DailyChart days={data?.daily || []} /></section>

      <div className="ua-grid">
        <section className="ua-card">
          <h3>Verticals</h3>
          <Bars rows={data?.verticals || []} value={(r) => r.views} label={(r) => `${VERTICAL_NAMES[r.name] || r.name} · ${minutes(r.minutes)}`} />
        </section>
        <section className="ua-card">
          <h3>Most used features</h3>
          <Bars rows={data?.features || []} value={(r) => r.uses} label={(r) => r.name} />
        </section>
        <section className="ua-card">
          <h3>Regions</h3>
          <Bars rows={data?.regions || []} value={(r) => r.devices} label={place} />
        </section>
        <section className="ua-card">
          <h3>Top pages</h3>
          <Bars rows={data?.pages || []} value={(r) => r.views} label={(r) => r.path} />
        </section>
        <section className="ua-card">
          <h3>Devices</h3>
          <Bars rows={data?.platforms || []} value={(r) => r.devices} label={(r) => `${r.name} · ${fmt(r.installed)} installed`} />
        </section>
        <section className="ua-card">
          <h3>Busiest hours (Lagos time)</h3>
          <div className="ua-hours">
            {Array.from({ length: 24 }, (_, h) => {
              const v = data?.hours?.find((x) => x.hour === h)?.views || 0
              const max = Math.max(1, ...(data?.hours || []).map((x) => x.views))
              return <span key={h} title={`${h}:00 · ${v} views`}><i style={{ height: `${(100 * v) / max}%` }} /><small>{h % 6 === 0 ? h : ''}</small></span>
            })}
          </div>
        </section>
      </div>

      <section className="ua-card ua-wide">
        <h3>People and devices <span>last visit first</span></h3>
        <form className="ua-search" onSubmit={search}>
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setFound(null) }} placeholder="Find a person or city" aria-label="Find a person or city" />
          <button className="ua-link" type="submit">Search</button>
        </form>
        <div className="ua-table-wrap">
          <table className="ua-table">
            <thead><tr><th>Last visit</th><th>User</th><th>Where</th><th>Device</th><th>Visits</th><th>Time</th><th>Last page</th><th /></tr></thead>
            <tbody>
              {people.map((d) => (
                <tr key={d.device_id} className={device === d.device_id ? 'on' : ''}>
                  <td title={new Date(d.last_seen).toLocaleString('en-NG')}>{when(d.last_seen)}</td>
                  <td>{d.username || d.full_name || <span className="ua-muted">Guest</span>}</td>
                  <td>{place(d)}</td>
                  <td>{d.platform || '-'}{d.installed && <em className="ua-tag">App</em>}</td>
                  <td>{fmt(d.sessions)}</td>
                  <td>{ms(d.active_ms)}</td>
                  <td className="ua-path">{d.last_path}</td>
                  <td><button className="ua-link" onClick={() => { setDevice(device === d.device_id ? null : d.device_id); setTimeout(() => document.querySelector('.pa')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300) }}>{device === d.device_id ? 'All activity' : 'Activity'}</button></td>
                </tr>
              ))}
              {!people.length && <tr><td colSpan="8" className="ua-empty">{found ? 'Nobody matches that' : 'No devices yet'}</td></tr>}
            </tbody>
          </table>
        </div>
        {people.length >= 100 && <button className="ua-link pa-more" disabled={moreBusy} onClick={morePeople}>{moreBusy ? 'Loading…' : 'Show more people'}</button>}
      </section>

      {device ? <PersonActivity key={device} device={device} onClose={() => setDevice(null)} /> : (
      <section className="ua-card ua-wide">
        <h3>Activity log {device && <span>one device · <button className="ua-link" onClick={() => setDevice(null)}>show all</button></span>}</h3>
        <ol className="ua-log">
          {log.map((e) => (
            <li key={e.id} className={e.event === 'error' ? 'err' : ''}>
              <time title={new Date(e.at).toLocaleString('en-NG')}>{when(e.at)}</time>
              <span>{EVENT_NAMES[e.event] || e.event} <b>{e.feature || e.path}</b>{e.duration_ms ? ` · ${Math.round(e.duration_ms / 1000)} s` : ''}{e.event === 'error' && e.props?.message ? `: ${e.props.message}` : ''}</span>
              <small>{[e.city, e.country].filter(Boolean).join(', ')}{e.standalone ? ' · app' : ''}</small>
            </li>
          ))}
          {!log.length && <li className="ua-empty">No activity yet</li>}
        </ol>
      </section>
      )}
    </div>
  )
}
