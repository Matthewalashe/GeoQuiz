import { useState, useEffect, useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Experiences, { ExperienceCard } from './Experiences.jsx'
import Getaways from './Getaways.jsx'
import Movies, { MovieCard } from './Movies.jsx'
import Sports from './Sports.jsx'
import Learning from './Learning.jsx'
import { listMovies, isOut } from '../lib/movies.js'
import { listExperiences } from '../lib/experiences.js'
import { submitWaitlist, supabase } from '../lib/supabase.js'
import { img } from '../lib/imageOptimizer.js'
import {
  AddRegular, ChevronLeftRegular, ChevronRightRegular, LocationRegular, TicketDiagonalRegular, QrCodeRegular,
  CheckmarkCircleFilled, CalendarLtrRegular, VideoRegular, DataBarVerticalRegular,
  CheckmarkStarburstFilled, MoviesAndTvRegular, MusicNote2Regular, EmojiLaughRegular, DrinkMargaritaRegular, FoodRegular,
  BriefcaseRegular, PeopleCommunityRegular, ChevronDownRegular, MoneyRegular, SportSoccerRegular, PaintBrushRegular, GridRegular,
} from '@fluentui/react-icons'
import { PageHeader, EmptyState, Segmented } from './ui/index.jsx'
import Bubbles from './ui/Bubbles.jsx'
import { eventWindow, eventStatus, paysInApp, currentPrice, isLearning } from '../lib/events.js'
import { seedsOn, upcomingSeeds } from '../lib/calendarSeeds.js'
import './events.css'
import JsonLd from './JsonLd.jsx'
import { itemList } from '../lib/jsonld.js'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const QUICK = [['all', 'All'], ['today', 'Today'], ['weekend', 'This weekend'], ['week', 'Next 7 days'], ['free', 'Free']]
// what kind of event: films don't mix with conferences. Read from the organiser's category (and the title for films).
const TYPES = [
  ['movies', 'Movies', /movie|film|cinema|premiere|screening|netflix/],
  ['music', 'Music & festivals', /music|concert|festival|gig|live band|carnival/],
  ['comedy', 'Comedy & shows', /comedy|stand.?up|theatre|theater|show|play\b/],
  ['parties', 'Parties', /party|parties|nightlife|club|rave|beach day|pool|hangout|birthday/],
  ['food', 'Food & drink', /food|brunch|dinner|tasting|drink|cook|market/],
  ['business', 'Business & tech', /conference|meeting|networking|tech|business|workshop|summit|career|training|seminar|webinar|hackathon/],
  ['faith', 'Faith', /church|faith|worship|crusade|prayer|mosque|fellowship|retreat/],
  ['sports', 'Sports & fitness', /sport|fitness|run\b|marathon|football|yoga|gym|tournament/],
  ['art', 'Art & culture', /art\b|arts|culture|exhibition|craft|fashion|book|poetry/],
]
// an icon for each kind, for the Airbnb-style row of kinds
const TYPE_ICONS = { all: GridRegular, movies: MoviesAndTvRegular, music: MusicNote2Regular, comedy: EmojiLaughRegular, parties: DrinkMargaritaRegular, food: FoodRegular, business: BriefcaseRegular, faith: PeopleCommunityRegular, sports: SportSoccerRegular, art: PaintBrushRegular }
function TypeTab({ k, label, on, onPick }) {
  const Icon = TYPE_ICONS[k] || GridRegular
  return <button role="tab" aria-selected={on} className={on ? 'on' : ''} onClick={() => onPick(k)}><Icon /><span>{label}</span></button>
}
const eventType = (e) => {
  const c = String(e.category || '').toLowerCase()
  const hit = TYPES.find(([, , re]) => re.test(c)) || (/(in cinemas|on netflix)/i.test(e.title || '') ? TYPES[0] : null)
  return hit ? hit[0] : 'other'
}
// where it is, from the venue: Lagos splits into the Island and the Mainland; other cities by name
const AREAS = [
  ['island', 'Island, Lagos', /victoria island|\bv\.?i\b|ikoyi|lekki|ajah|oniru|eko atlantic|lagos island|obalende|ikate|chevron|\bvgc\b|sangotedo|epe\b|landmark|eko hotel|tafawa balewa|onikan|marina|ilubirin|ilashe|tarkwa/],
  ['mainland', 'Mainland, Lagos', /ikeja|yaba|surulere|maryland|gbagada|ogba|ojota|ikorodu|festac|apapa|agege|isolo|oshodi|ilupeju|magodo|ojodu|anthony|ketu|mushin|ebute|akoka|alausa|opebi|allen avenue|ogudu|ilasamaja|badagry|iganmu|national theatre|igando|ikotun|ojo\b|lasu/],
  ['abuja', 'Abuja', /abuja|\bfct\b|wuse|maitama|garki|asokoro|jabi|gwarinpa|utako|central business district/],
  ['ph', 'Port Harcourt', /port harcourt|rivers state|\bgra phase/],
  ['ibadan', 'Ibadan', /ibadan|oyo state/],
  ['enugu', 'Enugu', /enugu/],
  ['calabar', 'Calabar', /calabar|cross river/],
  ['benin', 'Benin City', /benin city|edo state/],
  ['kano', 'Kano', /kano/],
  ['online', 'Online', null],
]
const areaOf = (e) => {
  if (e.venue_type === 'virtual') return 'online'
  const t = `${e.venue_name || ''} ${e.venue_address || ''}`.toLowerCase()
  const hit = AREAS.find(([, , re]) => re && re.test(t))
  return hit ? hit[0] : /lagos/.test(t) ? 'lagos' : 'other'
}
const PRICES = [['any', 'Any price'], ['free', 'Free'], ['u10', 'Under ₦10k'], ['u50', '₦10k to ₦50k'], ['o50', '₦50k and up']]
const priceBand = (e) => {
  if (e.is_free) return 'free'
  const p = currentPrice(e)
  if (!(p > 0)) return null
  return p < 10000 ? 'u10' : p <= 50000 ? 'u50' : 'o50'
}

const priceLabel = (ev) => (ev.is_free ? 'Free' : currentPrice(ev) > 0 ? `${{ USD: '$', GBP: '£', EUR: '€' }[ev.currency] || '₦'}${currentPrice(ev).toLocaleString('en-NG')}` : 'Paid')

// Wanda's own type posters carry their title: the card shows only their photo part, not the text twice
const ownPoster = (ev) => ev.image_url === `/images/events/${ev.slug}.jpg`
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
/** An event as a photo card: the picture fills it, the title sits on a dark fade, a date tile and one clear action. */
function EventCard({ ev, status, going }) {
  const { start } = eventWindow(ev)
  const online = ev.venue_type === 'virtual'
  const where = online ? 'Online' : ev.venue_name ? ev.venue_name.split(',')[0] : 'Lagos'
  const price = priceLabel(ev)
  const time = ev.start_time ? start.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' }) : ''
  const action = status?.ended ? 'See what happened' : paysInApp(ev) ? 'Get tickets' : ev.is_free ? 'RSVP free' : 'See details'
  return (
    <Link to={`/pass/${ev.slug}`} className={`evc ${status?.ended ? 'is-past' : ''} ${ev.image_url ? '' : 'evc--plain'} ${ownPoster(ev) ? 'evc--poster' : ''}`}>
      {ev.image_url ? (
        <img className="evc-img" src={img(ev.image_url, 720)} alt="" loading="lazy" decoding="async" />
      ) : (
        <span className="evc-blank" aria-hidden="true" />
      )}
      <span className="evc-date" aria-hidden="true"><small>{WEEKDAYS[start.getDay()]}</small><b>{start.getDate()}</b><small>{MONTHS[start.getMonth()].slice(0, 3)}</small></span>
      {status?.label && !status.ended && <span className={`evc-when ${status.live ? 'live' : ''}`}>{status.live && <i aria-hidden="true" />}{status.label}</span>}
      {status?.ended && <span className="evc-when past">Past event</span>}
      <span className="evc-body">
        {going?.going > 0 && <span className="evc-going"><Bubbles faces={going.faces?.length ? going.faces : [{ name: ev.title }]} size={24} ring="#0f1419" /><b>{going.going} going</b></span>}
        <small className="evc-cat">{online ? <VideoRegular aria-hidden="true" /> : <LocationRegular aria-hidden="true" />}{where}</small>
        <h3>{ev.title}{ev.premium && <CheckmarkStarburstFilled className="evc-vmark" aria-label="Verified event" />}</h3>
        <span className="evc-meta">{price !== 'Paid' && <b>{price}</b>}{price !== 'Paid' && (ev.category || time) && ' · '}{[ev.category, time].filter(Boolean).join(' · ')}</span>
        <span className="evc-cta">{action}</span>
      </span>
    </Link>
  )
}

function PassTab() {
  const [form, setForm] = useState({ name: '', email: '', kind: '' })
  const [state, setState] = useState('idle')
  async function submit(e) {
    e.preventDefault()
    setState('saving')
    try {
      await submitWaitlist({ name: form.name.trim(), email: form.email.trim(), role: 'pass_interest', message: form.kind || 'Wanda Pass partner' })
      setState('done')
    } catch { setState('error') }
  }
  return (
    <div className="ev-pass">
      <div className="ev-pass-hero">
        <span className="ui-eyebrow">Coming soon</span>
        <h2>One pass. Many Lagos experiences.</h2>
        <p>Pick a handful of attractions or go all-day, show one QR code at the door, and get partner deals on food and rides in between.</p>
      </div>
      <div className="ev-steps">
        {[[<TicketDiagonalRegular key="a" />, 'Pick a pass', 'Explorer (3, 5 or 7 places) or All-Day (1 to 3 days).'],
          [<QrCodeRegular key="b" />, 'Get one QR code', 'It lives on your phone. No printing.'],
          [<CheckmarkCircleFilled key="c" />, 'Scan and enter', 'At any partner venue, at your own pace.']].map(([icon, t, d]) => (
          <div key={t} className="ev-step">{icon}<b>{t}</b><small>{d}</small></div>
        ))}
      </div>
      <div className="ev-partner">
        {state === 'done' ? (
          <EmptyState icon={<CheckmarkCircleFilled />} title="Thanks: we'll be in touch">Our partnerships team replies within two working days.</EmptyState>
        ) : (
          <form onSubmit={submit}>
            <h3>Run a venue, restaurant or tour?</h3>
            <p>Join the Wanda Pass network and get visitors who've already paid.</p>
            <input required placeholder="Business name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <input required type="email" placeholder="Business email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
              <option value="">Type of business</option>
              {['Hotel or guest house', 'Restaurant, bar or lounge', 'Tour guide or travel agency', 'Transport', 'Attraction, museum or park', 'Event venue', 'Spa or wellness', 'Other'].map((o) => <option key={o}>{o}</option>)}
            </select>
            {state === 'error' && <p className="ev-err">Something went wrong. Please try again.</p>}
            <button className="ui-btn ui-btn--primary" disabled={state === 'saving'}>{state === 'saving' ? 'Sending…' : 'Partner with Wanda Pass'}</button>
          </form>
        )}
      </div>
    </div>
  )
}

/** The next seven days, each linking to that day on the calendar page. */
function WeekStrip({ events }) {
  const days = useMemo(() => {
    const t = new Date(); t.setHours(0, 0, 0, 0)
    return Array.from({ length: 7 }, (_, i) => { const d = new Date(t); d.setDate(t.getDate() + i); return d })
  }, [])
  return (
    <Link to="/pass/calendar" className="ev-week" aria-label="Open the calendar">
      <span className="ev-week-head"><CalendarLtrRegular /><b>Calendar</b><small>Plan events and appointments</small><ChevronRightRegular /></span>
      <span className="ev-week-days">
        {days.map((d, i) => {
          const n = (events || []).filter((e) => sameDay(eventWindow(e).start, d)).length
          const seeds = seedsOn(d)
          return (
            <span key={i} className={`ev-wd ${i === 0 ? 'today' : ''} ${seeds.some((s) => s.kind === 'holiday') ? 'holiday' : ''}`}>
              <small>{i === 0 ? 'Today' : d.toLocaleDateString('en-NG', { weekday: 'short' })}</small>
              <b>{d.getDate()}</b>
              <i className={n ? 'on' : seeds.length ? 'seed' : ''} />
            </span>
          )
        })}
      </span>
    </Link>
  )
}

export default function PassLanding() {
  const [params, setParams] = useSearchParams()
  const tab = ['events', 'experiences', 'getaways', 'movies', 'sports', 'learning', 'pass'].includes(params.get('tab')) ? params.get('tab') : 'events'
  const setTab = (t) => setParams(t === 'events' ? {} : { tab: t }, { replace: true })
  // Home's planner sends ?when=today or ?when=weekend
  const [quick, setQuick] = useState(() => (['today', 'weekend', 'week', 'free'].includes(params.get('when')) ? params.get('when') : 'all'))
  const [type, setType] = useState('all')
  const [area, setArea] = useState('any')
  const [price, setPrice] = useState('any')
  const [events, setEvents] = useState(() => (supabase ? null : []))
  // who's going, for every card on the page, in one call
  const [going, setGoing] = useState({})
  useEffect(() => {
    if (!supabase || !events?.length) return
    let live = true
    supabase.rpc('events_going', { p_events: events.slice(0, 60).map((e) => e.id) }).then(({ data }) => { if (live && data) setGoing(data) })
    return () => { live = false }
  }, [events])
  const today = new Date()
  const [month, setMonth] = useState({ y: today.getFullYear(), m: today.getMonth() })
  const [films, setFilms] = useState([])
  const [outings, setOutings] = useState([])
  useEffect(() => {
    let live = true
    // pictures for the rest of the page: films out now or soon, and things to do
    listMovies().then((rows) => live && setFilms(rows.filter((m) => m.release_date && (isOut(m) ? Date.now() - new Date(m.release_date) < 42 * 864e5 : true)).sort((a, b) => String(a.release_date).localeCompare(String(b.release_date))).slice(0, 10)))
    listExperiences().then((rows) => live && setOutings(rows.filter((x) => x.photos?.length).slice(0, 8)))
    return () => { live = false }
  }, [])

  useEffect(() => {
    let live = true
    if (!supabase) return
    supabase.from('events').select('id, slug, title, start_date, end_date, start_time, end_time, venue_name, venue_address, venue_type, image_url, is_free, price, price_change, currency, category, max_capacity, pay_in_app, premium')
      .eq('visibility', 'public').eq('status', 'published').gte('start_date', new Date(Date.now() - 120 * 864e5).toISOString()).order('start_date').limit(200)
      .then(({ data, error }) => {
        // scholarships and training have their own tab: they aren't events
        if (!error) { if (live) setEvents((data || []).filter((e) => !isLearning(e))); return }
        // before the 13 October update there is no pay_in_app column
        supabase.from('events').select('id, slug, title, start_date, end_date, start_time, end_time, venue_name, venue_type, image_url, is_free, price, currency, category, max_capacity')
          .eq('visibility', 'public').eq('status', 'published').order('start_date').limit(200)
          .then(({ data: d2 }) => { if (live) setEvents((d2 || []).filter((e) => !isLearning(e))) })
      })
    return () => { live = false }
  }, [])

  // upcoming includes events that have started and not ended yet
  const { upcoming, recent } = useMemo(() => {
    const now = new Date()
    const all = (events || []).map((e) => ({ ev: e, status: eventStatus(e, now) }))
    const t0 = new Date(now); t0.setHours(0, 0, 0, 0)
    const inDays = (e, from, to) => { const s = eventWindow(e).start; return s >= from && s < to }
    const add = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
    const dow = t0.getDay()
    const sat = add(t0, dow === 0 ? -1 : 6 - dow) // this weekend's Saturday (yesterday on a Sunday)
    const keep = {
      all: () => true,
      today: (x) => x.status.live || inDays(x.ev, t0, add(t0, 1)),
      weekend: (x) => ((dow === 0 || dow >= 5) && x.status.live) || inDays(x.ev, add(sat, -1), add(sat, 2)),
      week: (x) => x.status.live || inDays(x.ev, t0, add(t0, 7)),
      free: (x) => x.ev.is_free,
    }[quick]
    return {
      // Premium (verified) events first, then the usual order
      upcoming: all.filter((x) => !x.status.ended).filter(keep)
        .filter((x) => area === 'any' || (area === 'lagos' ? ['island', 'mainland', 'lagos'].includes(areaOf(x.ev)) : areaOf(x.ev) === area))
        .filter((x) => price === 'any' || priceBand(x.ev) === price).filter((x) => type === 'all' || eventType(x.ev) === type).sort((x, y) => Number(!!y.ev.premium) - Number(!!x.ev.premium) || Number(x.status.ongoing) - Number(y.status.ongoing)),
      recent: all.filter((x) => x.status.ended).reverse().slice(0, 6),
    }
  }, [events, quick, type, area, price])
  // only the kinds that have something coming up, busiest first
  const types = useMemo(() => {
    const n = {}
    for (const e of events || []) if (!eventStatus(e, new Date()).ended) { const t = eventType(e); n[t] = (n[t] || 0) + 1 }
    return TYPES.filter(([k]) => n[k]).sort((a, b) => n[b[0]] - n[a[0]])
  }, [events])

  // only the places and prices that have something coming up
  const areas = useMemo(() => {
    const live = (events || []).filter((e) => !eventStatus(e, new Date()).ended).map(areaOf)
    const lagos = live.filter((a) => ['island', 'mainland', 'lagos'].includes(a)).length
    return [['lagos', 'All of Lagos', lagos], ...AREAS.map(([k, l]) => [k, l, live.filter((a) => a === k).length])].filter(([, , n]) => n > 0)
  }, [events])
  const prices = useMemo(() => {
    const live = (events || []).filter((e) => !eventStatus(e, new Date()).ended).map(priceBand)
    return PRICES.filter(([k]) => k === 'any' || live.includes(k))
  }, [events])

  const cells = useMemo(() => {
    const first = new Date(month.y, month.m, 1).getDay()
    const days = new Date(month.y, month.m + 1, 0).getDate()
    return [...Array(first).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  }, [month])
  const shift = (n) => setMonth(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() } })
  const seeds = useMemo(() => upcomingSeeds(new Date(), 4), [])

  const todayKey = new Date().toISOString().slice(0, 10)
  return (
    <section className="ev">
      <JsonLd data={itemList('Events in Lagos and across Nigeria', (events || []).filter((e) => String(e.end_date || e.start_date || '').slice(0, 10) >= todayKey).map((e) => ({ url: `/pass/${e.slug}`, name: e.title, image: e.image_url })), 60)} />
      <PageHeader title="Events" subtitle="Concerts, festivals, food fairs and meetups across Nigeria."
        actions={<>
          <Link to="/dashboard?tab=events" className="ui-btn"><DataBarVerticalRegular /> My events</Link>
          <Link to="/pass/create" className="ui-btn ui-btn--primary"><AddRegular /> Create event</Link>
        </>} />
      <Segmented value={tab} onChange={setTab} label="Events, experiences, getaways, movies, sports, learning or Wanda Pass" options={[['events', 'Events'], ['experiences', 'Experiences'], ['getaways', 'Getaways'], ['movies', 'Movies'], ['sports', 'Sports'], ['learning', 'Learning'], ['pass', 'Pass']]} />

      {tab === 'pass' ? <PassTab /> : tab === 'getaways' ? <Getaways embedded /> : tab === 'experiences' ? <Experiences embedded /> : tab === 'movies' ? <Movies embedded /> : tab === 'sports' ? <Sports embedded /> : tab === 'learning' ? <Learning embedded /> : (
        <div className="ev-layout">
          <div className="ev-main">
            <WeekStrip events={events} />
            <div className="ev-quick" role="tablist" aria-label="When">
              {QUICK.map(([k, l]) => <button key={k} role="tab" aria-selected={quick === k} className={quick === k ? 'on' : ''} onClick={() => setQuick(k)}>{l}</button>)}
            </div>
            {types.length > 1 && (
              <div className="ev-quick ev-types" role="tablist" aria-label="Kind of event">
                <TypeTab k="all" label="All" on={type === 'all'} onPick={setType} />
                {types.map(([k, l]) => <TypeTab key={k} k={k} label={l} on={type === k} onPick={setType} />)}
              </div>
            )}
            {(areas.length > 1 || prices.length > 2) && (
              <div className="ev-filters">
                {areas.length > 1 && (
                  <label className={`ev-select ${area !== 'any' ? 'on' : ''}`}>
                    <LocationRegular aria-hidden="true" />
                    <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Area">
                      <option value="any">Anywhere</option>
                      {areas.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                    <ChevronDownRegular aria-hidden="true" />
                  </label>
                )}
                {prices.length > 2 && (
                  <label className={`ev-select ${price !== 'any' ? 'on' : ''}`}>
                    <MoneyRegular aria-hidden="true" />
                    <select value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Price">
                      {prices.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                    <ChevronDownRegular aria-hidden="true" />
                  </label>
                )}
                {(area !== 'any' || price !== 'any') && <button type="button" className="ev-clear" onClick={() => { setArea('any'); setPrice('any') }}>Clear</button>}
              </div>
            )}
            {!events ? (
              <div className="ev-grid">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="evc ev-skel"><div className="evc-media" /><div className="evc-body"><i /><i /><i /></div></div>)}</div>
            ) : upcoming.length === 0 ? (
              <EmptyState icon={<TicketDiagonalRegular />} title={quick === 'all' && type === 'all' && area === 'any' && price === 'any' ? 'No upcoming events yet' : 'Nothing listed for that'} action={<Link to="/pass/create" className="ui-btn ui-btn--primary">Create an event</Link>}>
                {quick === 'all' ? 'Hosting something? Publish it on Wanda, collect RSVPs and sell tickets in minutes.' : 'Try another filter, or put your own event on the map.'}
              </EmptyState>
            ) : (
              <div className="ev-grid">{upcoming.map(({ ev, status }) => <EventCard key={ev.id} ev={ev} status={status} going={going[ev.id]} />)}</div>
            )}

            {films.length > 0 && (
              <>
                <div className="ev-h-row"><h2 className="ev-h">In cinemas and on screen</h2><button type="button" className="ev-more" onClick={() => setTab('movies')}>All films <ChevronRightRegular /></button></div>
                <div className="mv-row ev-films">{films.map((m) => <MovieCard key={m.id} m={m} />)}</div>
              </>
            )}

            {outings.length > 0 && (
              <>
                <div className="ev-h-row"><h2 className="ev-h">Things to do any day</h2><button type="button" className="ev-more" onClick={() => setTab('experiences')}>All experiences <ChevronRightRegular /></button></div>
                <div className="xq-rail ev-outings">{outings.map((x) => <ExperienceCard key={x.id} x={x} />)}</div>
              </>
            )}

            {seeds.length > 0 && (
              <>
                <h2 className="ev-h">On the calendar</h2>
                <div className="ev-seeds">
                  {seeds.map((s) => (
                    <Link key={s.id} to={`/pass/calendar?d=${dayKey(s.date)}`} className={`ev-seed ${s.kind}`}>
                      <span className="ev-seed-date"><small>{MONTHS[s.date.getMonth()].slice(0, 3)}</small><b>{s.date.getDate()}</b></span>
                      <span><b>{s.title}</b><small>{s.kind === 'holiday' ? 'Public holiday' : s.place || 'Nationwide'}</small></span>
                    </Link>
                  ))}
                </div>
              </>
            )}

            {quick === 'all' && upcoming.length < 3 && recent.length > 0 && (
              <>
                <h2 className="ev-h">Recent events</h2>
                <div className="ev-grid">{recent.map(({ ev, status }) => <EventCard key={ev.id} ev={ev} status={status} going={going[ev.id]} />)}</div>
              </>
            )}
          </div>

          <aside className="ev-cal">
            <div className="ev-cal-head">
              <button onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeftRegular /></button>
              <b>{MONTHS[month.m]} {month.y}</b>
              <button onClick={() => shift(1)} aria-label="Next month"><ChevronRightRegular /></button>
            </div>
            <div className="ev-cal-grid">
              {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="ev-cal-wd">{d}</span>)}
              {cells.map((day, i) => {
                if (!day) return <span key={`x${i}`} />
                const date = new Date(month.y, month.m, day)
                const n = (events || []).filter((e) => sameDay(eventWindow(e).start, date)).length
                const sd = seedsOn(date)
                return (
                  <Link key={day} to={`/pass/calendar?d=${dayKey(date)}`} className={`ev-day ${sameDay(date, today) ? 'ev-day--today' : ''} ${sd.some((s) => s.kind === 'holiday') ? 'ev-day--holiday' : ''}`}
                    aria-label={`${day} ${MONTHS[month.m]}${n ? `, ${n} events` : ''}${sd.length ? `, ${sd.map((s) => s.title).join(', ')}` : ''}`}>
                    {day}
                    <span className="ev-marks">{n > 0 && <i className="ev-mark" />}{sd.some((s) => s.kind !== 'holiday') && <i className="ev-mark ev-mark--seed" />}</span>
                  </Link>
                )
              })}
            </div>
            <div className="ev-legend"><span><i className="ev-mark" /> Events</span><span><i className="ev-mark ev-mark--seed" /> Festivals</span><span><i className="ev-swatch" /> Holiday</span></div>
            <Link to="/pass/calendar" className="ui-btn ev-cal-open"><CalendarLtrRegular /> Open full calendar</Link>
          </aside>
        </div>
      )}
    </section>
  )
}
