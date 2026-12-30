import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FoodRegular, CameraRegular, TicketDiagonalRegular, SportSoccerRegular, DrinkMargaritaRegular, BedRegular,
  ShoppingBagRegular, MoviesAndTvRegular, ArrowTrendingRegular, StarFilled,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { getListings } from '../lib/cms.js'
import { img } from '../lib/imageOptimizer.js'
import './searchDiscover.css'
import { isLearning, eventStatus, notOver, onePerSeries, soonFirst } from '../lib/events.js'

// what people look for most; tapping one runs the search
const TRENDING = ['Detty December', 'Beach', 'Brunch', 'Suya', 'Cinemas', 'Art galleries', 'Hotels in Lekki', 'Live music', 'Spa', 'Football']
const LOGO = /logo|\/images\/places\/(genesis-cinemas|ebonylife-cinemas|filmhouse-cinemas|21st-century|cchub|silverbird-cinemas)\.jpg/i
const SKIP = new Set(['datacentre', 'hub', 'coworking', 'headquarters', 'industry', 'dealership', 'charity', 'library', 'airport'])
const BROWSE = [
  ['Food', <FoodRegular key="i" />, '/explore?category=food'],
  ['Things to do', <CameraRegular key="i" />, '/explore?category=see'],
  ['Events', <TicketDiagonalRegular key="i" />, '/pass'],
  ['Nightlife', <DrinkMargaritaRegular key="i" />, '/explore?category=night'],
  ['Stay', <BedRegular key="i" />, '/explore?category=stay'],
  ['Shopping', <ShoppingBagRegular key="i" />, '/explore?category=shop'],
  ['Football', <SportSoccerRegular key="i" />, '/pass?tab=sports'],
  ['Films', <MoviesAndTvRegular key="i" />, '/movies'],
]

/** Search before anything is typed: trending searches, categories, what's on soon and top places. */
export default function SearchDiscover({ onPick }) {
  const [events, setEvents] = useState([])
  const [places, setPlaces] = useState([])
  useEffect(() => {
    let live = true
    supabase?.from('events').select('slug, title, category, image_url, start_date, end_date, start_time, end_time, venue_name')
      .eq('visibility', 'public').eq('status', 'published').or(notOver()).not('image_url', 'is', null)
      .order('start_date').limit(40)
      .then(({ data }) => { if (live) setEvents((data || []).filter((e) => !isLearning(e) && !eventStatus(e, Date.now()).ended).filter(onePerSeries).sort(soonFirst()).slice(0, 6).map((e) => ({ ...e, on: Date.now() - new Date(e.start_date) > 864e5 }))) })
    getListings().then((res) => {
      if (!live) return
      const rows = Array.isArray(res) ? res : res?.data
      // places people go out to, with a real photo (not a logo tile)
      const top = (rows || []).filter((l) => l.photos?.length && !LOGO.test(l.photos[0]) && !SKIP.has(l.category) && Number(l.rating) >= 4)
        .sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0) || Number(b.rating) - Number(a.rating)).slice(0, 8)
      setPlaces(top)
    }).catch(() => {})
    return () => { live = false }
  }, [])

  return (
    <div className="sd">
      <section className="sd-sec">
        <h3><ArrowTrendingRegular /> Trending</h3>
        <div className="sd-chips">{TRENDING.map((t) => <button key={t} type="button" onClick={() => onPick(t)}>{t}</button>)}</div>
      </section>

      <section className="sd-sec">
        <h3>Browse</h3>
        <div className="sd-browse">
          {BROWSE.map(([label, icon, to]) => <Link key={label} to={to}><span>{icon}</span>{label}</Link>)}
        </div>
      </section>

      {events.length > 0 && (
        <section className="sd-sec">
          <h3>Coming up <Link to="/pass">See all</Link></h3>
          <div className="sd-rail">
            {events.map((e) => {
              const d = new Date(e.start_date)
              return (
                <Link key={e.slug} to={`/pass/${e.slug}`} className="sd-ev">
                  <img src={img(e.image_url, 480)} alt="" loading="lazy" />
                  <span className="sd-ev-date">{e.on ? <><b>Now</b>on</> : <><b>{d.getUTCDate()}</b>{d.toLocaleDateString('en-NG', { month: 'short', timeZone: 'UTC' })}</>}</span>
                  <span className="sd-ev-text"><b>{e.title}</b><small>{(e.venue_name || '').split(',')[0]}</small></span>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {places.length > 0 && (
        <section className="sd-sec">
          <h3>Popular places <Link to="/explore">See all</Link></h3>
          <div className="sd-places">
            {places.map((p) => (
              <Link key={p.id} to={`/explore/${p.id}`} className="sd-place">
                <img src={img(p.photos[0], 160)} alt="" loading="lazy" />
                <span><b>{p.name}</b><small>{[p.subcategory || p.category, p.area].filter(Boolean).join(' · ')}</small></span>
                <em><StarFilled /> {Number(p.rating).toFixed(1)}</em>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
