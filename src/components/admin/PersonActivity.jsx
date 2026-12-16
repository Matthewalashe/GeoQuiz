import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase.js'

const VERTICALS = {
  home: 'Home', explore: 'Explore', events: 'Events', games: 'Games', world: 'Wanda World', artisans: 'Businesses',
  business: 'Businesses', messages: 'Messages', deals: 'Deals', account: 'Account', admin: 'Admin', other: 'Other',
}
const fmt = (n) => Number(n || 0).toLocaleString('en-NG')
const dur = (v) => {
  const s = Math.round((v || 0) / 1000)
  if (s < 60) return `${s} s`
  if (s < 3600) return `${Math.round(s / 60)} min`
  return `${(s / 3600).toFixed(1)} h`
}
const time = (t) => new Date(t).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })
const day = (t) => new Date(t).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

/** One line of the timeline, in words. */
function line(e) {
  const where = e.path || ''
  switch (e.event) {
    case 'session_start': {
      const p = e.props || {}
      const from = p.source && p.source !== 'direct' ? ` from ${p.source}` : ''
      return [`Opened Wanda${from}`, [where && `on ${where}`, p.net && `${p.net} connection`, p.load_ms && `loaded in ${(p.load_ms / 1000).toFixed(1)} s`].filter(Boolean).join(' · ')]
    }
    case 'page_view': return ['Viewed', where]
    case 'page_time': return [`Spent ${dur(e.duration_ms)} on`, where]
    case 'feature': return ['Used', `${e.feature}${e.props?.slug ? ` · ${e.props.slug}` : ''}${where ? ` · ${where}` : ''}`]
    case 'engaged': return [`First ${e.props?.how || 'tap'} after ${dur(e.duration_ms)}`, where]
    case 'install_prompt': return ['Saw the install prompt', where]
    case 'install': return ['Installed the app', where]
    case 'launch': return ['Opened the installed app', where]
    case 'error': return ['Hit an error', `${e.props?.message || ''} · ${where}`]
    default: return [e.event, where]
  }
}

/** CMS → Usage → a person's Activity: everything they did on every device, and what they're into. */
export default function PersonActivity({ device, onClose }) {
  const [data, setData] = useState(null)
  const [older, setOlder] = useState([])
  const [more, setMore] = useState(true)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState(null)
  const [hidePageTime, setHidePageTime] = useState(true)

  useEffect(() => {
    let live = true
    supabase.rpc('analytics_person', { p_device: device, p_limit: 400 }).then(({ data: d, error }) => {
      if (!live) return
      if (error) { setProblem(/function|does not exist|PGRST202/i.test(`${error.code} ${error.message}`) ? 'Run supabase/update-2026-12-10-analytics.sql to see a person’s full activity.' : error.message); return }
      setData(d); setOlder([]); setMore((d?.events || []).length >= 400)
    })
    return () => { live = false }
  }, [device])

  const events = useMemo(() => [...(data?.events || []), ...older], [data, older])
  async function loadOlder() {
    const last = events[events.length - 1]
    if (!last) return
    setBusy(true)
    const { data: d } = await supabase.rpc('analytics_person', { p_device: device, p_limit: 400, p_before: last.at })
    const rows = d?.events || []
    setOlder((o) => [...o, ...rows]); setMore(rows.length >= 400); setBusy(false)
  }

  // the timeline, a day at a time, newest first
  const days = useMemo(() => {
    const out = []
    for (const e of events) {
      if (hidePageTime && e.event === 'page_time') continue
      const k = day(e.at)
      if (!out.length || out[out.length - 1].k !== k) out.push({ k, rows: [] })
      out[out.length - 1].rows.push(e)
    }
    return out
  }, [events, hidePageTime])

  if (problem) return <section className="ua-card ua-wide pa"><div className="pa-head"><h3>Activity</h3><button className="ua-link" onClick={onClose}>Close</button></div><p className="ua-empty">{problem}</p></section>
  if (!data) return <section className="ua-card ua-wide pa"><p className="ua-empty">Loading activity…</p></section>

  const p = data.person, s = data.summary || {}, devs = data.devices || []
  const name = p ? (p.full_name || p.username || 'Member') : 'Guest'
  const where = devs[0] ? [devs[0].city, devs[0].region, devs[0].country].filter((x) => x && x !== '?').join(', ') : ''
  const sections = (data.sections || []).filter((x) => x.ms > 0 || x.views > 0)
  const topSection = Math.max(1, ...sections.map((x) => Number(x.ms) || 0))

  return (
    <section className="ua-card ua-wide pa">
      <div className="pa-head">
        <div>
          <h3>{name}{p?.username && p.full_name ? <span> @{p.username}</span> : null}</h3>
          <p className="pa-sub">{[where, `${devs.length} ${devs.length === 1 ? 'device' : 'devices'}`, devs.map((d) => `${d.platform || 'unknown'}${d.installed ? ' (app)' : ''}`).join(', '), p?.joined && `joined ${day(p.joined)}`].filter(Boolean).join(' · ')}</p>
        </div>
        <button className="ua-link" onClick={onClose}>Close</button>
      </div>

      <div className="pa-kpis">
        <div><small>First seen</small><b>{s.first_seen ? day(s.first_seen) : '-'}</b></div>
        <div><small>Last seen</small><b>{s.last_seen ? `${day(s.last_seen)}, ${time(s.last_seen)}` : '-'}</b></div>
        <div><small>Visits</small><b>{fmt(s.sessions)}</b></div>
        <div><small>Pages viewed</small><b>{fmt(s.page_views)}</b></div>
        <div><small>Time on Wanda</small><b>{dur(s.active_ms)}</b></div>
        <div><small>Things used</small><b>{fmt(s.features)}</b></div>
      </div>

      <div className="pa-cols">
        <div>
          <h4>Interested in</h4>
          {sections.length ? sections.map((x) => (
            <div className="ua-bar" key={x.vertical}>
              <span className="ua-bar-label">{VERTICALS[x.vertical] || x.vertical}</span>
              <span className="ua-bar-track"><i style={{ width: `${(100 * (Number(x.ms) || 0)) / topSection}%` }} /></span>
              <b>{dur(x.ms)}</b>
            </div>
          )) : <p className="ua-empty">Nothing yet</p>}
        </div>
        <div>
          <h4>Pages they open most</h4>
          <ol className="pa-list">{(data.pages || []).slice(0, 12).map((x) => <li key={x.path}><span>{x.path}</span><small>{fmt(x.views)} views · {dur(x.ms)}</small></li>)}</ol>
        </div>
        <div>
          <h4>What they used</h4>
          {(data.used || []).length ? <ol className="pa-list">{data.used.slice(0, 12).map((x) => <li key={x.feature}><span>{x.feature}</span><small>{fmt(x.n)}×</small></li>)}</ol> : <p className="ua-empty">Only browsing so far</p>}
        </div>
      </div>

      <div className="pa-tl-head">
        <h4>Everything they did <span>{fmt(events.length)} loaded</span></h4>
        <label className="pa-check"><input type="checkbox" checked={hidePageTime} onChange={(e) => setHidePageTime(e.target.checked)} /> Hide time-on-page lines</label>
      </div>
      {days.map((d) => (
        <div key={d.k} className="pa-day">
          <h5>{d.k}</h5>
          <ol className="ua-log">
            {d.rows.map((e) => {
              const [what, detail] = line(e)
              return (
                <li key={e.id} className={e.event === 'error' ? 'err' : e.event === 'session_start' ? 'pa-open' : ''}>
                  <time>{time(e.at)}</time>
                  <span>{what} <b>{detail}</b></span>
                  <small>{devs.length > 1 ? `${e.platform || ''}${e.standalone ? ' · app' : ''}` : e.standalone ? 'app' : ''}</small>
                </li>
              )
            })}
          </ol>
        </div>
      ))}
      {!events.length && <p className="ua-empty">No activity recorded.</p>}
      {more && <button className="ua-link pa-more" disabled={busy} onClick={loadOlder}>{busy ? 'Loading…' : 'Load older activity'}</button>}
    </section>
  )
}
