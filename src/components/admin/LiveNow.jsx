import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'

const fmt = (n) => Number(n || 0).toLocaleString('en-NG')
const AREAS = { home: 'Home', explore: 'Explore', events: 'Events', games: 'Games', world: 'Wanda World', artisans: 'Businesses', business: 'Businesses', messages: 'Messages', deals: 'Deals', account: 'Account', admin: 'Admin', other: 'Other' }
const PLATFORMS = { android: 'Android', ios: 'iPhone', windows: 'Windows', mac: 'Mac', linux: 'Linux', other: 'Other' }
const time = (t) => (t ? new Date(t).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : '')

/** Who is on Wanda right now, signed in and guests, refreshed every 15 seconds. */
export default function LiveNow() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState(null)
  useEffect(() => {
    let live = true
    const load = () => supabase?.rpc('presence_now').then(({ data, error }) => {
      if (!live) return
      if (error) setErr(/presence_now/.test(error.message) ? 'Run supabase/update-2026-11-24-bank-live.sql to switch on live counts.' : error.message)
      else { setErr(null); setD(data) }
    })
    load()
    const t = setInterval(() => { if (document.visibilityState === 'visible') load() }, 15000)
    return () => { live = false; clearInterval(t) }
  }, [])
  if (err) return <section className="ua-card ua-wide ua-live"><h3>Live now</h3><p className="ua-empty">{err}</p></section>
  if (!d) return null
  const list = (rows, names) => rows.map((r) => <span key={r.k}>{names?.[r.k] || r.k} <b>{fmt(r.n)}</b></span>)
  return (
    <section className="ua-card ua-wide ua-live">
      <h3><i className="ua-dot" aria-hidden="true" />Live now <span>on Wanda in the last 2 minutes · updates every 15 s</span></h3>
      <div className="ua-live-nums">
        <div><b>{fmt(d.online)}</b><small>online now</small></div>
        <div><b>{fmt(d.signed_in)}</b><small>signed in</small></div>
        <div><b>{fmt(d.guests)}</b><small>guests</small></div>
        <div><b>{fmt(d.installed)}</b><small>in the installed app</small></div>
        <div><b>{fmt(d.last_15)}</b><small>in the last 15 min</small></div>
        <div><b>{fmt(d.peak_today)}</b><small>peak today{d.peak_at ? ` at ${time(d.peak_at)}` : ''}</small></div>
      </div>
      {d.online > 0 && (
        <div className="ua-live-split">
          <p><small>Where</small>{list(d.by_area, AREAS)}</p>
          <p><small>Pages</small>{list(d.pages)}</p>
          <p><small>Cities</small>{list(d.by_city)}</p>
          <p><small>Devices</small>{list(d.by_platform, PLATFORMS)}</p>
        </div>
      )}
    </section>
  )
}
