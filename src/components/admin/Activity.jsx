import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'

const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`
const GROUPS = [
  ['all', 'Everything'], ['money', 'Money'], ['shops', 'Shops'], ['people', 'Sign-ups'],
  ['community', 'Updates'], ['events', 'Events'], ['games', 'Games'],
]
function ago(at) {
  const m = Math.floor((Date.now() - new Date(at).getTime()) / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m}m ago`
  if (m < 1440) return `${Math.floor(m / 60)}h ago`
  return new Date(at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
}

/** CMS → Activity: totals and a live feed of what people are doing on Wanda. */
export default function Activity() {
  const [summary, setSummary] = useState(null)
  const [feed, setFeed] = useState(null)
  const [group, setGroup] = useState('all')
  const [error, setError] = useState(null)

  const load = useCallback(() => Promise.all([
    supabase.rpc('admin_summary'),
    supabase.rpc('admin_activity', { p_limit: 300 }),
  ]).then(([s, a]) => {
    const e = s.error || a.error
    if (e) { setError(/function|does not exist/i.test(e.message) ? 'Run supabase/update-2026-10-11.sql to switch this on.' : e.message); return }
    setSummary(s.data || {})
    setFeed(a.data || [])
    setError(null)
  }), [])

  useEffect(() => {
    load()
    const t = setInterval(load, 60000) // refresh every minute
    return () => clearInterval(t)
  }, [load])

  if (error) return <p className="admin-empty">{error}</p>
  if (!summary) return <p className="admin-empty">Loading…</p>

  const cards = [
    ['People', summary.users, `${summary.users_7d || 0} new this week`],
    ['Money added', naira(summary.topups), `${naira(summary.topups_30d)} in 30 days`],
    ['Plans and billboards', naira(summary.plans), `Coins sold: ${naira(summary.coins_sold)}`],
    ['Shop orders', summary.orders ?? 0, `${naira(summary.order_value)} paid · ${naira(summary.commission)} commission`],
    ['Shops', summary.shops_live ?? 0, `${summary.shops_pending || 0} waiting · ${summary.brands_pending || 0} brands to review`],
    ['Games today', summary.games_today ?? 0, `${(summary.xp_today || 0).toLocaleString('en-NG')} XP earned today`],
  ]
  const rows = (feed || []).filter((e) => group === 'all' || e.grp === group)

  return (
    <div className="act">
      <div className="act-cards">
        {cards.map(([label, value, sub]) => (
          <div key={label} className="admin-card act-card"><small>{label}</small><b>{value ?? 0}</b><span>{sub}</span></div>
        ))}
      </div>
      <div className="br-tabs" role="tablist">
        {GROUPS.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={group === id} className={group === id ? 'on' : ''} onClick={() => setGroup(id)}>{label}</button>
        ))}
      </div>
      {rows.length === 0 ? <p className="admin-empty">Nothing here yet.</p> : (
        <div className="act-feed">
          {rows.map((e, i) => (
            <div key={i} className={`act-row act-${e.kind}`}>
              <span className="act-dot" aria-hidden="true" />
              <span className="act-text"><b>{e.who}</b> {e.text}</span>
              {e.amount != null && <span className={`act-amount ${e.amount < 0 ? 'out' : ''}`}>{naira(Math.abs(e.amount))}</span>}
              {e.link ? <a href={e.link} target="_blank" rel="noreferrer" className="act-time">{ago(e.at)}</a> : <span className="act-time">{ago(e.at)}</span>}
            </div>
          ))}
        </div>
      )}
      <p className="br-hint">Usage (visits, devices, pages) is under Usage. This feed refreshes every minute.</p>
    </div>
  )
}
