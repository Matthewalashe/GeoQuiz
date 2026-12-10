import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'

const fmt = (n) => Number(n || 0).toLocaleString('en-NG')
const pct = (a, b) => (b ? `${Math.round((100 * (a || 0)) / b)}%` : '-')
const secs = (ms) => (ms == null ? '-' : `${(ms / 1000).toFixed(1)} s`)

/**
 * CMS → Usage → Why guests leave. Each new device's first visit: did they do anything (tap, type, scroll),
 * how long they stayed, how long the page took, by landing page, source, connection and screen.
 */
export default function FirstVisits({ days, refresh }) {
  const [d, setD] = useState(null)
  const [problem, setProblem] = useState(null)
  useEffect(() => {
    let live = true
    supabase.rpc('analytics_first_visits', { p_days: Math.max(days, 7) }).then(({ data, error }) => {
      if (!live) return
      if (error) setProblem(/function|does not exist|PGRST202/i.test(`${error.code} ${error.message}`) ? 'Run supabase/update-2026-12-10-analytics.sql to see why guests leave.' : error.message)
      else { setProblem(null); setD(data) }
    })
    return () => { live = false }
  }, [days, refresh])

  if (problem) return <section className="ua-card ua-wide"><h3>Why guests leave</h3><p className="ua-empty">{problem}</p></section>
  if (!d) return <section className="ua-card ua-wide"><h3>Why guests leave</h3><p className="ua-empty">Loading…</p></section>

  const o = d.overall || {}, st = d.stayed || {}
  const stayed = [['Under 5 s', st.under_5s], ['5 to 15 s', st.s5_15], ['15 s to 1 min', st.s15_60], ['1 to 3 min', st.m1_3], ['Over 3 min', st.over_3m]]
  const top = Math.max(1, ...stayed.map(([, n]) => n || 0))

  return (
    <section className="ua-card ua-wide fv">
      <h3>Why guests leave <span>first visits by new devices, last {Math.max(days, 7)} days</span></h3>
      <div className="pa-kpis">
        <div><small>First visits</small><b>{fmt(o.visits)}</b></div>
        <div><small>Left without doing anything</small><b>{pct(o.left_at_once, o.visits)}</b><span>{fmt(o.left_at_once)} visits</span></div>
        <div><small>Tapped or scrolled</small><b>{pct(o.engaged, o.measured)}</b><span>median {secs((o.median_engage_s || 0) * 1000)} to first tap</span></div>
        <div><small>Median time</small><b>{secs((o.median_s || 0) * 1000)}</b></div>
        <div><small>Median page load</small><b>{o.median_load_ms != null ? secs(o.median_load_ms) : '-'}</b><span>{fmt(o.slow_loads)} took over 4 s</span></div>
        <div><small>Came back later</small><b>{pct(o.came_back, o.visits)}</b></div>
        <div><small>Hit an error</small><b>{pct(o.with_errors, o.visits)}</b></div>
      </div>

      <div className="pa-cols">
        <div>
          <h4>How long they stayed</h4>
          {stayed.map(([l, n]) => (
            <div className="ua-bar" key={l}><span className="ua-bar-label">{l}</span><span className="ua-bar-track"><i style={{ width: `${(100 * (n || 0)) / top}%` }} /></span><b>{fmt(n)}</b></div>
          ))}
        </div>
        <div>
          <h4>By connection</h4>
          <table className="ua-src-table"><thead><tr><th>Network</th><th>Visits</th><th>Left at once</th><th>Load</th></tr></thead>
            <tbody>{(d.networks || []).map((r) => <tr key={r.net}><td>{r.net}</td><td>{fmt(r.visits)}</td><td>{pct(r.left_at_once, r.visits)}</td><td>{r.median_load_ms != null ? secs(r.median_load_ms) : '-'}</td></tr>)}</tbody>
          </table>
        </div>
        <div>
          <h4>By screen</h4>
          <table className="ua-src-table"><thead><tr><th>Screen</th><th>Visits</th><th>Left at once</th><th>Median</th></tr></thead>
            <tbody>{(d.screens || []).map((r) => <tr key={r.screen}><td>{r.screen}</td><td>{fmt(r.visits)}</td><td>{pct(r.left_at_once, r.visits)}</td><td>{secs((r.median_s || 0) * 1000)}</td></tr>)}</tbody>
          </table>
        </div>
      </div>

      <div className="pa-cols pa-cols--2">
        <div>
          <h4>Where they landed</h4>
          <table className="ua-src-table"><thead><tr><th>Page</th><th>Visits</th><th>Left at once</th><th>Median</th><th>Load</th></tr></thead>
            <tbody>{(d.landing || []).map((r) => <tr key={r.page}><td className="ua-path">{r.page}</td><td>{fmt(r.visits)}</td><td>{pct(r.left_at_once, r.visits)}</td><td>{secs((r.median_s || 0) * 1000)}</td><td>{r.median_load_ms != null ? secs(r.median_load_ms) : '-'}</td></tr>)}</tbody>
          </table>
        </div>
        <div>
          <h4>Where they came from</h4>
          <table className="ua-src-table"><thead><tr><th>Source</th><th>Visits</th><th>Left at once</th><th>Median</th></tr></thead>
            <tbody>{(d.sources || []).map((r) => <tr key={`${r.channel}-${r.source}`}><td><b>{r.source}</b> <small>{r.channel}</small></td><td>{fmt(r.visits)}</td><td>{pct(r.left_at_once, r.visits)}</td><td>{secs((r.median_s || 0) * 1000)}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
      <p className="ua-note">Robots (search engines, link previews, test browsers) are left out from 10 December 2026; visits before that include them. Taps and load times are recorded from 10 December 2026.</p>
    </section>
  )
}
