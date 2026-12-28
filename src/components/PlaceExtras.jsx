/**
 * Two sections for a place page: Getaways (its festivals, seasons and shows, plus Wanda events held
 * there) and Photos and reviews (from Wanda members, with XP).
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { getawaysFor, untilLabel, rangeLabel } from '../lib/getaways.js'
import { placeMoments } from '../lib/placeReviews.js'
import EventMoments from './EventMoments.jsx'
import { haversineKm } from '../lib/places.js'
import { img } from '../lib/imageOptimizer.js'
import './place-extras.css'
import { isLearning, eventStatus } from '../lib/events.js'

/** Upcoming Wanda events at this place: same venue name, or a pin within about 300 m. */
async function eventsAt(place) {
  if (!supabase) return []
  const today = new Date().toISOString().slice(0, 10)
  const { data } = await supabase.from('events').select('id, slug, title, category, start_date, end_date, start_time, end_time, image_url, venue_name, lat, lng, status, visibility')
    .eq('status', 'published').gte('start_date', today).order('start_date').limit(300)
  const name = String(place.name || '').toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').trim()
  const lat = Number(place.lat), lng = Number(place.lng)
  return (data || []).filter((e) => e.visibility !== 'private' && !isLearning(e) && !eventStatus(e, Date.now()).ended).filter((e) => {
    const v = String(e.venue_name || '').toLowerCase()
    if (name.length > 4 && v.includes(name)) return true
    return Number.isFinite(lat) && lat && e.lat && e.lng && haversineKm(lat, lng, Number(e.lat), Number(e.lng)) < 0.3
  }).slice(0, 6)
}

const shortDate = (d) => new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })

export function PlaceGetaways({ place }) {
  const [events, setEvents] = useState([])
  const getaways = getawaysFor(place.id)
  useEffect(() => {
    let live = true
    eventsAt(place).then((l) => { if (live) setEvents(l) }).catch(() => {})
    return () => { live = false }
  }, [place])
  if (!getaways.length && !events.length) return null
  return (
    <section className="pl-sec px-getaways" aria-label="Getaways">
      <div className="px-head">
        <h3>Getaways</h3>
        <Link to="/getaways" className="px-more">All getaways <ChevronRightRegular /></Link>
      </div>
      <ul>
        {events.map((e) => (
          <li key={e.id}>
            <Link to={`/pass/${e.slug || e.id}`} className="px-card">
              <span className="px-date" aria-hidden="true"><b>{new Date(e.start_date).getDate()}</b><small>{new Date(e.start_date).toLocaleDateString('en-NG', { month: 'short' })}</small></span>
              <span className="px-text"><small className="px-tag">Event on Wanda</small><b>{e.title}</b><small>{shortDate(e.start_date)}{e.start_time ? ` · ${String(e.start_time).slice(0, 5)}` : ''}</small></span>
              {e.image_url && <img src={img(e.image_url, 160)} alt="" loading="lazy" />}
            </Link>
          </li>
        ))}
        {getaways.map((g) => (
          <li key={g.id}>
            <div className="px-card">
              <span className="px-date" aria-hidden="true">
                {g.next && g.kind !== 'weekly' && g.kind !== 'season'
                  ? <><b>{g.next.date.getDate()}</b><small>{g.next.date.toLocaleDateString('en-NG', { month: 'short' })}</small></>
                  : <CalendarRegular />}
              </span>
              <span className="px-text">
                <small className="px-tag">{g.kind === 'season' ? 'Best time to go' : g.kind === 'weekly' ? 'Every week' : g.kind === 'occasional' ? 'From time to time' : g.kind === 'countdown' ? 'Countdown' : 'Festival'}{g.next && g.kind !== 'weekly' ? ` · ${untilLabel(g.next)}` : ''}</small>
                <b>{g.title}</b>
                {g.next && <small>{rangeLabel(g, g.next)}</small>}
                <span className="px-note">{g.note}</span>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Photos and reviews from Wanda members, with XP (same section as events). */
export function PlaceReviews({ place }) {
  const [me, setMe] = useState(null)
  useEffect(() => { supabase?.auth.getSession().then(({ data }) => setMe(data?.session?.user?.id || null)) }, [])
  return <EventMoments event={place} me={me} kind="place" api={placeMoments} />
}
