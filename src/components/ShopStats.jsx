import { useEffect, useState } from 'react'
import { getStats, naira } from '../lib/plans.js'
import { Segmented } from './ui/index.jsx'

const ACTIONS = [
  ['business.message', 'Messages'], ['business.pay_open', 'Pay taps'], ['business.call', 'Calls'],
  ['business.directions', 'Directions'], ['business.whatsapp', 'WhatsApp'],
]

/** Shop stats for verified owners: views, visitors, actions, orders and where visitors are. */
export default function ShopStats({ listingId }) {
  const [days, setDays] = useState(30)
  const [stats, setStats] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let live = true
    getStats(listingId, days).then((s) => { if (live) { setStats(s); setError(null) } }).catch((e) => { if (live) setError(e.message) })
    return () => { live = false }
  }, [listingId, days])

  if (error) return <p className="bz-err">{error}</p>
  if (!stats) return <div className="bz-skel" style={{ height: 160 }} />
  if (stats.locked) return null

  const max = Math.max(1, ...(stats.daily || []).map((d) => d.views))
  return (
    <section className="sst">
      <Segmented value={days} onChange={setDays} label="Period" options={[[7, '7 days'], [30, '30 days'], [90, '90 days']]} />
      <div className="st-kpis">
        <div><b>{stats.views}</b><small>Page views</small></div>
        <div><b>{stats.visitors}</b><small>People</small></div>
        <div><b>{stats.orders}</b><small>Paid orders</small></div>
        <div><b>{naira(stats.revenue)}</b><small>Earned</small></div>
      </div>
      {stats.daily?.length > 0 && (
        <div className="st-chart" aria-label="Views per day">
          {stats.daily.map((d) => <i key={d.day} style={{ height: `${(100 * d.views) / max}%` }} title={`${d.day}: ${d.views} views`} />)}
        </div>
      )}
      <div className="st-cols">
        <div>
          <h4>What people did</h4>
          {ACTIONS.map(([k, label]) => <p key={k}><span>{label}</span><b>{stats.actions?.[k] || 0}</b></p>)}
        </div>
        <div>
          <h4>Where they are</h4>
          {(stats.regions || []).length ? stats.regions.map((r) => <p key={r.city}><span>{r.city}</span><b>{r.visitors}</b></p>) : <p className="bz-muted">Not enough visits yet</p>}
        </div>
      </div>
    </section>
  )
}
