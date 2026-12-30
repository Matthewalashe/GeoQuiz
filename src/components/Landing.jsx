import { Link, useNavigate } from 'react-router-dom'
import { useState, useEffect, useMemo, useRef } from 'react'
import { getListings, getConfig, parseStringArray } from '../lib/cms.js'
import { supabase } from '../lib/supabase.js'
import { eventStatus, isLearning, notOver, onePerSeries, soonFirst } from '../lib/events.js'
import StoriesRow from './StoriesRow.jsx'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { isLive, isVerified } from '../lib/plans.js'
import { businessKind } from '../lib/places.js'
import { dailyShuffle } from '../lib/daily.js'
import {
  ChevronRightRegular, ChevronLeftRegular, ArrowRightRegular, StarFilled, LocationRegular,
  FoodRegular, BedRegular, CameraRegular, DrinkMargaritaRegular, ShoppingBagRegular,
  StoreMicrosoftRegular, CheckmarkStarburstFilled, ComposeRegular, SparkleRegular, HeartPulseRegular, BriefcaseRegular,
  DismissRegular, CalendarAddRegular, MegaphoneRegular,
  TicketDiagonalRegular, SportSoccerRegular, GridRegular, LocationArrowRegular,
} from '@fluentui/react-icons'
import { trackFeature } from '../lib/analytics.js'
import PlaceTile from './PlaceTile.jsx'
import YearCountdown from './YearCountdown.jsx'
import { newYear } from '../lib/newYear.js'
import { ExperienceCard } from './Experiences.jsx'
import { listExperiences } from '../lib/experiences.js'
import { listMovies } from '../lib/movies.js'
import { MovieCard } from './Movies.jsx'
import { MatchCard } from './Sports.jsx'
import { listTeams, listFixtures, upcomingOf } from '../lib/sports.js'
import './home.css'
import './playday.css'
import BirthdayHome from './Birthday.jsx'
// the daily Lagos question, loaded only when Home opens (it carries the question bank)

/**
 * Featured cards when the CMS has none (CMS → Hero Page sets `hero_slides`:
 * [{ title, subtitle, cta, link, img }]). Upcoming events are added after them.
 */
const DEFAULT_FEATURED = [
  { title: 'Discover Lagos', subtitle: 'Places, food and hidden gems', cta: 'Explore', link: '/explore', img: '/images/sites/nike-art_image_1.jpg' },
  { title: 'Open a shop', subtitle: 'Get found, chat and get paid', cta: 'Get started', link: '/list-your-business', img: '/images/sites/balogun-market_image_1.jpg' },
]


const hide = (e) => { e.currentTarget.style.visibility = 'hidden' }
const DAY = 864e5
const firstName = (p) => (p?.full_name || p?.username || '').trim().split(/\s+/)[0]


function Section({ title, link, linkText = 'See all', children }) {
  return (
    <section className="ho-sec">
      <div className="ho-sec-head">
        <h2>{title}</h2>
        {link && <Link to={link}>{linkText} <ChevronRightRegular /></Link>}
      </div>
      {children}
    </section>
  )
}

/**
 * A row that scrolls sideways. Phones swipe it; on a computer it gets back and next arrows
 * (shown only while there is more to see), so nothing is left cut off at the edge.
 */
function Rail({ className, label, children }) {
  const ref = useRef(null)
  const [edge, setEdge] = useState({ start: true, end: true })
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const update = () => setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 })
    const raf = requestAnimationFrame(update)
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update); ro.observe(el)
    const mo = new MutationObserver(update); mo.observe(el, { childList: true })
    return () => { cancelAnimationFrame(raf); el.removeEventListener('scroll', update); ro.disconnect(); mo.disconnect() }
  }, [])
  const go = (dir) => { const el = ref.current; el?.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: 'smooth' }) }
  return (
    <div className="ho-rail">
      <div ref={ref} className={className} role="region" aria-label={label}>{children}</div>
      {!edge.start && <button type="button" className="ho-arrow ho-arrow--prev" aria-label={`Back: ${label}`} onClick={() => go(-1)}><ChevronLeftRegular /></button>}
      {!edge.end && <button type="button" className="ho-arrow ho-arrow--next" aria-label={`More: ${label}`} onClick={() => go(1)}><ChevronRightRegular /></button>}
    </div>
  )
}

const Skeletons = ({ n = 3, className }) => Array.from({ length: n }, (_, i) => <div key={i} className={`${className} ho-skel`} aria-hidden="true" />)

/** A place, event or shop picture card. */
function Card({ to, image, title, meta, badge, category, logo = false }) {
  return (
    <Link to={to} className="ho-card">
      <div className={`ho-card-img ${logo ? 'ho-card-img--logo' : ''}`}>
        {category ? <PlaceTile category={category} /> : !image && <PlaceTile category="shopping" />}
        {image && <img src={img(image, 480)} alt="" loading="lazy" decoding="async" onError={hide} />}
        {badge}
      </div>
      <b>{title}</b>
      {meta && <small>{meta}</small>}
    </Link>
  )
}

/** A business as a picture card: their first photo, else their logo. */
function ShopCard({ s: l }) {
  const photos = parseStringArray(l.photos).filter(isImageUrl)
  const pic = photos[0] || (isImageUrl(l.logo_url) ? l.logo_url : null)
  const brand = l.verified_brand && l.brand_slug
  const what = businessKind(l)
  return (
    <Card to={brand ? `/brand/${l.brand_slug}` : `/business/${l.id}`} image={pic} category={l.category || 'shop'} logo={!photos[0] && !!pic}
      title={<>{l.name}{isVerified(l) && <CheckmarkStarburstFilled className="ho-verified" aria-label="Verified" />}</>}
      meta={[what, l.area].filter(Boolean).join(' · ')} />
  )
}


// the compose button: tap it and three buttons of the same kind rise above it (share an update,
// sell on Wanda, create an event); tap again, the backdrop or Esc to close
const COMPOSE = [
  { label: 'Share an update', to: '/updates?new=1', icon: <MegaphoneRegular />, auth: true },
  { label: 'Sell on Wanda', to: '/list-your-business', icon: <StoreMicrosoftRegular /> },
  { label: 'Create an event', to: '/pass/create', icon: <CalendarAddRegular />, auth: true },
]
function ComposeFab({ session }) {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  const go = (o) => { setOpen(false); navigate(o.auth && !session ? `/auth?redirect=${encodeURIComponent(o.to)}` : o.to) }
  return (
    <>
      <div className={`ho-fab-scrim ${open ? 'open' : ''}`} onClick={() => setOpen(false)} aria-hidden="true" />
      <div className={`ho-fab-menu ${open ? 'open' : ''}`} role="menu" aria-label="Create" inert={!open}>
        {COMPOSE.map((o, i) => (
          <button key={o.to} type="button" role="menuitem" className="ho-fab-opt" style={{ '--i': COMPOSE.length - 1 - i }} onClick={() => go(o)}>
            <span className="ho-fab-label">{o.label}</span>
            <span className="ho-fab-mini" aria-hidden="true">{o.icon}</span>
          </button>
        ))}
      </div>
      <button type="button" className={`ho-fab ${open ? 'open' : ''}`} aria-label={open ? 'Close' : 'Create'} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? <DismissRegular /> : <ComposeRegular />}
      </button>
    </>
  )
}

// an event that started before today and is still running shows "On now", not its old start date
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }
const onNow = (e) => new Date(e.start_date) < today0()

// the planner under the hero: pick what you're after, then when or where, then go
const PLAN = [
  { id: 'food', label: 'Food', icon: <FoodRegular />, to: '/explore?category=food', ask: 'where' },
  { id: 'see', label: 'Things to do', icon: <CameraRegular />, to: '/explore?category=see', ask: 'where' },
  { id: 'events', label: 'Events', icon: <TicketDiagonalRegular />, to: '/pass', ask: 'when' },
  { id: 'football', label: 'Football', icon: <SportSoccerRegular />, to: '/pass?tab=sports' },
  { id: 'night', label: 'Nightlife', icon: <DrinkMargaritaRegular />, to: '/explore?category=night', ask: 'where' },
  { id: 'stay', label: 'Stay', icon: <BedRegular />, to: '/explore?category=stay', ask: 'where' },
  { id: 'shop', label: 'Shopping', icon: <ShoppingBagRegular />, to: '/explore?category=shop', ask: 'where' },
  { id: 'more', label: 'More', icon: <GridRegular /> },
  { id: 'market', label: 'Marketplace', icon: <StoreMicrosoftRegular />, to: '/market', extra: true },
  { id: 'brands', label: 'Brands', icon: <CheckmarkStarburstFilled />, to: '/explore?category=brands', extra: true },
  { id: 'beauty', label: 'Fashion & beauty', icon: <SparkleRegular />, to: '/explore?category=beauty', ask: 'where', extra: true },
  { id: 'health', label: 'Health', icon: <HeartPulseRegular />, to: '/explore?category=health', ask: 'where', extra: true },
  { id: 'services', label: 'Services', icon: <BriefcaseRegular />, to: '/market?tab=services', ask: 'where', extra: true },
]
const ASK = {
  when: { label: 'When?', options: [['today', 'Today'], ['weekend', 'This weekend'], ['all', 'Any time']], go: (to, v) => (v === 'all' ? to : `${to}?when=${v}`) },
  where: { label: 'Where?', options: [['near', 'Near me'], ['all', 'Anywhere']], go: (to, v) => (v === 'near' ? `${to}&near=1` : to) },
}

/**
 * The top of Home, one hero only: the CMS slides (and the next events) as a slow photo slideshow
 * with its headline set on the photo like a magazine cover, and a planner card over its foot that takes you straight there.
 */
function HomeHero({ slides, onNewYear }) {
  const navigate = useNavigate()
  const [i, setI] = useState(0)
  const [pick, setPick] = useState('see')
  const [more, setMore] = useState(false)
  const [ans, setAns] = useState({ when: 'all', where: 'all' })
  const touch = useRef(null)
  const n = slides?.length || 0
  const s = n ? slides[i % n] : null

  useEffect(() => {
    if (n < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    // the New Year clock stays up longer, and doesn't leave in the last ten minutes
    const at = slides[i % n].countdown?.at
    const t = setInterval(() => { if (document.visibilityState === 'visible' && !(at && at - Date.now() < 6e5)) setI((x) => (x + 1) % n) }, at ? 15000 : 6500)
    return () => clearInterval(t)
  }, [n, i, slides])
  // the last ten minutes: every phone on Home comes back to the clock
  const clock = slides?.findIndex((x) => x.countdown) ?? -1
  const clockAt = clock < 0 ? 0 : slides[clock].countdown.at
  useEffect(() => {
    const wait = clockAt - 6e5 - Date.now()
    if (!clockAt || wait > 864e5) return undefined
    const t = setTimeout(() => setI(clock), Math.max(0, wait))
    return () => clearTimeout(t)
  }, [clock, clockAt])

  const item = PLAN.find((p) => p.id === pick)
  const ask = item?.ask && ASK[item.ask]
  function choose(p) {
    if (p.id === 'more') { setMore((v) => !v); return }
    setPick(p.id)
  }
  function go() {
    if (!item?.to) return
    trackFeature('home.plan', { what: item.id, ...(ask ? { [item.ask]: ans[item.ask] } : {}) })
    navigate(ask ? ask.go(item.to, ans[item.ask]) : item.to)
  }
  const swipe = {
    // a swipe from the screen edge is the menu, not the slideshow
    onTouchStart: (e) => { touch.current = e.touches[0].clientX < 24 ? null : e.touches[0].clientX },
    onTouchEnd: (e) => {
      if (touch.current == null) return
      const dx = e.changedTouches[0].clientX - touch.current
      if (n > 1 && Math.abs(dx) > 40) setI((x) => (x + (dx < 0 ? 1 : n - 1)) % n)
      touch.current = null
    },
  }
  const external = /^https?:/.test(s?.link || '')

  return (
    <div className="ho-hero-wrap">
      <header className="ho-hero" {...swipe} data-no-swipe>
        {slides?.map((x, k) => (
          <img key={k} src={img(x.img, 1600)} alt="" className={k === i % n ? 'on' : ''}
            loading={k === 0 ? 'eager' : 'lazy'} fetchPriority={k === 0 ? 'high' : 'auto'} onError={hide} />
        ))}
        <span className="ho-hero-shade" aria-hidden="true" />
        {s && (
          <div className="ho-glass" key={i % n}>
            <span className="ho-eyebrow">{s.eyebrow || 'Featured'}</span>
            <p className="ho-hero-line">{s.title}</p>
            {s.countdown && <YearCountdown {...s.countdown} onDone={onNewYear} />}
            {s.subtitle && <p className="ho-hero-sub">{s.subtitle}</p>}
            {s.link && (external
              ? <a className="ho-glass-cta" href={s.link} target="_blank" rel="noopener noreferrer">{s.cta || 'Open'} <ArrowRightRegular /></a>
              : <Link className="ho-glass-cta" to={s.link}>{s.cta || 'Open'} <ArrowRightRegular /></Link>)}
          </div>
        )}
        {n > 1 && (
          <div className="ho-dots" role="tablist" aria-label="Featured">
            {slides.map((x, k) => <button key={k} type="button" role="tab" aria-selected={k === i % n} aria-label={x.title} className={k === i % n ? 'on' : ''} onClick={() => setI(k)} />)}
          </div>
        )}
      </header>

      <section className="ho-plan" aria-label="Plan your day">
        <p className="ho-plan-q">What are you after?</p>
        <div className="ho-plan-grid" role="radiogroup" aria-label="What are you after?">
          {PLAN.filter((p) => !p.extra || more).map((p) => (
            <button key={p.id} type="button" role={p.id === 'more' ? undefined : 'radio'} aria-checked={p.id === 'more' ? undefined : pick === p.id}
              aria-expanded={p.id === 'more' ? more : undefined}
              className={`ho-plan-opt ${pick === p.id ? 'on' : ''} ${p.id === 'more' && more ? 'open' : ''}`} onClick={() => choose(p)}>
              <span>{p.icon}</span>{p.id === 'more' && more ? 'Less' : p.label}
            </button>
          ))}
        </div>
        {ask && (
          <>
            <p className="ho-plan-q">{ask.label}</p>
            <div className="ho-plan-seg" role="radiogroup" aria-label={ask.label}>
              {ask.options.map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={ans[item.ask] === v} className={ans[item.ask] === v ? 'on' : ''}
                  onClick={() => setAns((a) => ({ ...a, [item.ask]: v }))}>
                  {v === 'near' && <LocationArrowRegular />}{l}
                </button>
              ))}
            </div>
          </>
        )}
        <button type="button" className="ho-plan-go" onClick={go}>Show me {item?.label.toLowerCase()} <ArrowRightRegular /></button>
      </section>
    </div>
  )
}

/** Wide screens: the hero fills the top under a clear bar; the full bar, search and categories slide in once you scroll past it. */
function useHomeTopBar() {
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('is-home')
    const check = () => {
      const hero = document.querySelector('.ho-hero')
      root.classList.toggle('home-scrolled', !hero || hero.getBoundingClientRect().bottom < 90)
    }
    check()
    window.addEventListener('scroll', check, { passive: true })
    window.addEventListener('resize', check)
    return () => {
      window.removeEventListener('scroll', check)
      window.removeEventListener('resize', check)
      root.classList.remove('is-home', 'home-scrolled')
    }
  }, [])
}

export default function Landing({ session, profile }) {
  useHomeTopBar()
  const [places, setPlaces] = useState(null)
  const [experiences, setExperiences] = useState([])
  const [movies, setMovies] = useState([])
  const [football, setFootball] = useState(null)
  const [slides, setSlides] = useState(null)
  // Christmas week leads with the Christmas story (20 Dec to 1 Jan)
  const [xmas] = useState(() => { const d = new Date(); return (d.getMonth() === 11 && d.getDate() >= 20) || (d.getMonth() === 0 && d.getDate() <= 1) })
  // the New Year: a clock from 26 December, the welcome on 1 January
  const [ny, setNy] = useState(() => newYear())
  const [mag, setMag] = useState(null) // { stories, Card }: the Magazine loads after the page itself
  useEffect(() => {
    let live = true
    Promise.all([import('../data/stories.js'), import('./Story.jsx')]).then(([d, v]) => { if (live) setMag({ stories: d.STORIES.slice(0, 6), Card: v.StoryCard }) }, () => {})
    return () => { live = false }
  }, [])
  const [events, setEvents] = useState(supabase ? null : [])
  const [shops, setShops] = useState(supabase ? null : [])

  useEffect(() => {
    getListings().then(({ data }) => setPlaces(data || [])).catch(() => setPlaces([]))
    getConfig('hero_slides')
      .then((v) => setSlides(Array.isArray(v) && v.length ? v : DEFAULT_FEATURED))
      .catch(() => setSlides(DEFAULT_FEATURED))
    if (!supabase) return
    listExperiences().then((rows) => setExperiences(rows.slice(0, 8)))
    // the next matches involving a Lagos club
    Promise.all([listTeams(), listFixtures()]).then(([teams, fx]) => setFootball({ teams, next: upcomingOf(fx).filter((f) => teams[f.home]?.lagos || teams[f.away]?.lagos).slice(0, 6) })).catch(() => {})
    // films out in the last six weeks or coming, soonest first
    listMovies().then((rows) => setMovies(rows.filter((m) => m.release_date && Date.now() - new Date(m.release_date) < 42 * DAY).sort((a, b) => String(a.release_date).localeCompare(String(b.release_date))).slice(0, 10)))

    supabase.from('events')
      .select('id, title, slug, start_date, end_date, start_time, end_time, image_url, venue_name, is_free, price, category, premium')
      .eq('visibility', 'public').eq('status', 'published')
      .or(notOver())
      .order('start_date').limit(80)
      // only events that haven't finished (multi-day events that started earlier still count)
      .then(({ data }) => setEvents((data || []).filter((e) => !isLearning(e) && !eventStatus(e, Date.now()).ended).sort((a, b) => Number(!!b.premium) - Number(!!a.premium) || soonFirst()(a, b))
        // one event at several venues shows once here; its page has them all
        .filter(onePerSeries)), () => setEvents([]))

  }, [])

  // "New on Wanda" is the newest businesses their owners opened or claimed, newest first,
  // so a business shows up as soon as it's approved.
  // It loads again whenever you come back to the page.
  useEffect(() => {
    if (!supabase) return undefined
    let live = true
    const load = () => supabase.from('business_listings').select('*').eq('status', 'approved')
      .order('created_at', { ascending: false }).limit(200)
      .then(({ data }) => {
        if (!live) return
        const ok = (data || []).filter(isLive).map((d) => ({ ...d, photos: parseStringArray(d.photos) }))
        setShops(ok.filter((d) => d.submitted_by).slice(0, 10))
      }, () => { if (live) setShops([]) })
    load()
    const again = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', again)
    return () => { live = false; document.removeEventListener('visibilitychange', again) }
  }, [])

  // popular places: a fresh pick from the well-rated ones every day
  const popular = useMemo(() => {
    if (!places) return null
    // only places with a photo make the front page
    const pictured = places.filter((p) => parseStringArray(p.photos).length)
    const good = pictured.filter((p) => (p.rating || 0) >= 4)
    const pool = good.length >= 20 ? good : [...pictured].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 60)
    return dailyShuffle(pool, 'places').slice(0, 10)
  }, [places])

  // the hero's slides: a welcome on the first CMS photo, the other CMS slides (sign-up ones hidden
  // once you're signed in), then the next two events with a photo
  const heroSlides = useMemo(() => {
    if (!slides) return null
    const welcome = { title: 'Find what’s good near you', subtitle: 'Places, events, experiences and Nigerian-made shops across Nigeria, in one place.', img: '/images/home/lagos-civic-centre.jpg' } // Civic Towers on the Victoria Island waterfront (Forbes Africa, 2023): always this, whatever the CMS's first photo is
    const cms = slides.slice(1)
      .filter((s) => s.img && !(session && /^\/auth/.test(s.link || '')))
      .map((s) => ({ ...s, title: s.title === 'List Your Business' ? 'Open a shop' : s.title, eyebrow: 'Featured' }))
    const ev = (events || []).filter((e) => e.image_url).slice(0, 2).map((e) => ({
      title: e.title, img: e.image_url, link: `/pass/${e.slug || e.id}`, cta: 'View event', eyebrow: 'Coming up',
      subtitle: (onNow(e) ? 'On now' : new Date(e.start_date).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' })) + (e.venue_name ? ` · ${e.venue_name.split(',')[0]}` : ''),
    }))
    const party = (events || []).find((e) => /countdown/i.test(e.title))
    const year = ny ? [ny.done
      ? { title: `Happy New Year, Nigeria`, subtitle: `Welcome to ${ny.year}. Where will you go first?`, link: '/explore', cta: 'Explore Nigeria', img: '/images/places/see-link-bridge.jpg', eyebrow: `Hello ${ny.year}` }
      : { title: `Counting down to ${ny.year}`, countdown: { at: ny.at, year: ny.year }, link: party ? `/pass/${party.slug || party.id}` : '/pass', cta: party ? 'Where to count down in Lagos' : 'See what’s on', img: '/images/places/see-link-bridge.jpg', eyebrow: 'New Year' }] : []
    const christmas = xmas && !ny ? [{ title: 'Merry Christmas', subtitle: 'Surprising truths about Christmas in Nigeria', link: '/things-to-do/surprising-truths-christmas-nigeria', cta: 'Read the story', img: '/images/events/past/calabar-carnival-2.jpg', eyebrow: 'Wanda Magazine' }] : []
    return [...year, ...christmas, welcome, ...cms, ...ev].slice(0, 6)
  }, [slides, events, session, xmas, ny])

  const name = firstName(profile)

  // a guest sees what's on first: the clearest answer to "what is this?"
  const comingUp = (events === null || events.length > 0) && (
    <Section title="Coming up" link="/pass">
      <Rail className="ho-row" label="Coming up">
        {events === null ? <Skeletons className="ho-card" />
          : events.slice(0, 8).map((e) => {
            const d = new Date(e.start_date)
            return (
              <Card key={e.id} to={`/pass/${e.slug || e.id}`} image={e.image_url} title={e.title}
                meta={<><LocationRegular /> {e.venue_name ? e.venue_name.split(',')[0] : 'Online'}</>}
                badge={onNow(e) ? <span className="ho-date"><b>Now</b>on</span> : <span className="ho-date"><b>{d.getDate()}</b>{d.toLocaleDateString('en-NG', { month: 'short' })}</span>} />
            )
          })}
      </Rail>
    </Section>
  )

  const updates = (
    <Section title="Updates" link="/updates">
      <StoriesRow session={session} profile={profile} />
    </Section>
  )

  return (
    <div className="ho">
      {/* no greeting: Home opens on what's on. The heading is for screen readers and search engines. */}
      <h1 className="sr-only">Wanda: places, events and Nigerian-made shops across Nigeria</h1>
      <HomeHero slides={heroSlides} onNewYear={() => setNy(newYear())} />

      {session?.user?.id && <BirthdayHome uid={session.user.id} name={name} />}

      {!session && comingUp}

      {session && updates}

      <Section title="Popular places" link="/explore">
        <Rail className="ho-row" label="Popular places">
          {popular === null ? <Skeletons className="ho-card" />
            : popular.map((l) => (
              <Card key={l.id} to={`/explore/${l.id}`} image={l.photos?.[0]} title={l.name} category={l.category}
                meta={[l.subcategory || l.category, l.area].filter(Boolean).join(' · ')}
                badge={l.rating > 0 && <span className="ho-badge"><StarFilled /> {Number(l.rating).toFixed(1)}</span>} />
            ))}
        </Rail>
      </Section>

      {mag && (
        <Section title="Magazine" link="/magazine">
          <div className="st-cards">{mag.stories.map((s) => <mag.Card key={s.slug} s={s} />)}</div>
        </Section>
      )}

      {!session && updates}

      {experiences.length > 0 && (
        <Section title="Experiences" link="/experiences">
          <div className="xq-rail">{experiences.map((x) => <ExperienceCard key={x.id} x={x} />)}</div>
        </Section>
      )}

      {movies.length > 0 && (
        <Section title="Nollywood" link="/pass?tab=movies">
          <div className="mv-row ho-films">{movies.map((m) => <MovieCard key={m.id} m={m} />)}</div>
        </Section>
      )}

      {football?.next.length > 0 && (
        <Section title="Football in Lagos" link="/pass?tab=sports">
          <div className="sp-row ho-football">{football.next.map((f) => <MatchCard key={f.id} f={f} teams={football.teams} />)}</div>
        </Section>
      )}

      {session && comingUp}

      {(shops === null || shops.length > 0) && (
        <Section title="New on Wanda" link="/explore?category=shop">
          <Rail className="ho-row" label="New on Wanda">
            {shops === null ? <Skeletons className="ho-card" /> : shops.map((s) => <ShopCard key={s.id} s={s} />)}
          </Rail>
        </Section>
      )}

      <Link to="/list-your-business" className="ho-sell">
        <StoreMicrosoftRegular />
        <span><b>Sell on Wanda</b><small>Businesses, experiences and events. Get found and get paid.</small></span>
        <ChevronRightRegular />
      </Link>

      {/* post an update from Home, the same button as on Updates */}
      <ComposeFab session={session} />
    </div>
  )
}
