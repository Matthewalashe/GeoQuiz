import { Link, useNavigate } from 'react-router-dom'
import { useState, useEffect, useMemo, useRef } from 'react'
import { getListings, getConfig, parseStringArray } from '../lib/cms.js'
import { supabase } from '../lib/supabase.js'
import { eventStatus, isLearning } from '../lib/events.js'
import { getRecentPosts } from '../lib/sellerPosts.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { isLive, isVerified } from '../lib/plans.js'
import { dailyShuffle } from '../lib/daily.js'
import {
  ChevronRightRegular, ChevronLeftRegular, ArrowRightRegular, StarFilled, LocationRegular, AddRegular,
  FoodRegular, BedRegular, CameraRegular, DrinkMargaritaRegular, ShoppingBagRegular, WrenchRegular,
  StoreMicrosoftRegular, CheckmarkStarburstFilled, ComposeRegular, SparkleRegular, HeartPulseRegular, BriefcaseRegular,
  DismissRegular, CalendarAddRegular, CalendarClockRegular, MegaphoneRegular,
  TicketDiagonalRegular, SportSoccerRegular, GridRegular, LocationArrowRegular,
} from '@fluentui/react-icons'
import { trackFeature } from '../lib/analytics.js'
import PlaceTile from './PlaceTile.jsx'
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

/** A shop or artisan as a picture card: their first photo, else their logo. */
function ShopCard({ s: l }) {
  const photos = parseStringArray(l.photos).filter(isImageUrl)
  const pic = photos[0] || (isImageUrl(l.logo_url) ? l.logo_url : null)
  const brand = l.verified_brand && l.brand_slug
  const what = l.listing_type === 'handyman' ? (l.trade ? l.trade.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase()) : 'Artisan') : l.subcategory || l.category
  return (
    <Card to={brand ? `/brand/${l.brand_slug}` : `/business/${l.id}`} image={pic} category={l.category || 'shop'} logo={!photos[0] && !!pic}
      title={<>{l.name}{isVerified(l) && <CheckmarkStarburstFilled className="ho-verified" aria-label="Verified" />}</>}
      meta={[what, l.area].filter(Boolean).join(' · ')} />
  )
}

const STORY_TONES = [
  { background: '#0f1419', color: '#fff' }, { background: '#F5C518', color: '#0f1419' }, { background: '#14532d', color: '#fff' },
  { background: '#7c2d12', color: '#fff' }, { background: '#1e3a8a', color: '#fff' }, { background: '#581c87', color: '#fff' },
]

// the compose button: tap it and four buttons of the same kind rise above it (share an update,
// open a shop, create an event, book an appointment); tap again, the backdrop or Esc to close
const COMPOSE = [
  { label: 'Share an update', to: '/updates?new=1', icon: <MegaphoneRegular />, auth: true },
  { label: 'Open a shop', to: '/list-your-business', icon: <StoreMicrosoftRegular /> },
  { label: 'Create an event', to: '/pass/create', icon: <CalendarAddRegular />, auth: true },
  { label: 'Book an appointment', to: '/handymen', icon: <CalendarClockRegular /> },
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
  { id: 'services', label: 'Services', icon: <BriefcaseRegular />, to: '/explore?category=services', ask: 'where', extra: true },
  { id: 'artisans', label: 'Artisans', icon: <WrenchRegular />, to: '/explore?category=artisans', ask: 'where', extra: true },
]
const ASK = {
  when: { label: 'When?', options: [['today', 'Today'], ['weekend', 'This weekend'], ['all', 'Any time']], go: (to, v) => (v === 'all' ? to : `${to}?when=${v}`) },
  where: { label: 'Where?', options: [['near', 'Near me'], ['all', 'Anywhere']], go: (to, v) => (v === 'near' ? `${to}&near=1` : to) },
}

/**
 * The top of Home, one hero only: the CMS slides (and the next events) as a slow photo slideshow
 * with a glass headline card, and a planner card over its foot that takes you straight there.
 */
function HomeHero({ slides }) {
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
    const t = setInterval(() => { if (document.visibilityState === 'visible') setI((x) => (x + 1) % n) }, 6500)
    return () => clearInterval(t)
  }, [n, i])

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
            <span className="ho-eyebrow"><i aria-hidden="true"><LocationRegular /></i>{s.eyebrow || 'Nigeria, on Wanda'}</span>
            <p className="ho-hero-line">{s.title}</p>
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

export default function Landing({ session, profile }) {
  const [places, setPlaces] = useState(null)
  const [experiences, setExperiences] = useState([])
  const [movies, setMovies] = useState([])
  const [football, setFootball] = useState(null)
  const [slides, setSlides] = useState(null)
  const [events, setEvents] = useState(supabase ? null : [])
  const [shops, setShops] = useState(supabase ? null : [])
  const [pros, setPros] = useState(supabase ? null : [])
  const [posts, setPosts] = useState(null)

  useEffect(() => {
    getListings().then(({ data }) => setPlaces(data || [])).catch(() => setPlaces([]))
    getConfig('hero_slides')
      .then((v) => setSlides(Array.isArray(v) && v.length ? v : DEFAULT_FEATURED))
      .catch(() => setSlides(DEFAULT_FEATURED))
    // one story per person or shop: their latest update
    getRecentPosts(30)
      .then((ps) => {
        const now = Date.now(), seen = new Set()
        setPosts(ps.filter((p) => { const k = p.listing_id || p.user_id; if (seen.has(k)) return false; seen.add(k); return true })
          .slice(0, 12).map((p) => ({ ...p, fresh: now - new Date(p.created_at).getTime() < DAY })))
      })
      .catch(() => setPosts([]))
    if (!supabase) return
    listExperiences().then((rows) => setExperiences(rows.slice(0, 8)))
    // the next matches involving a Lagos club
    Promise.all([listTeams(), listFixtures()]).then(([teams, fx]) => setFootball({ teams, next: upcomingOf(fx).filter((f) => teams[f.home]?.lagos || teams[f.away]?.lagos).slice(0, 6) })).catch(() => {})
    // films out in the last six weeks or coming, soonest first
    listMovies().then((rows) => setMovies(rows.filter((m) => m.release_date && Date.now() - new Date(m.release_date) < 42 * DAY).sort((a, b) => String(a.release_date).localeCompare(String(b.release_date))).slice(0, 10)))

    supabase.from('events')
      .select('id, title, slug, start_date, end_date, start_time, end_time, image_url, venue_name, is_free, price, category, premium')
      .eq('visibility', 'public').eq('status', 'published')
      .gte('start_date', new Date(Date.now() - 30 * DAY).toISOString())
      .order('start_date').limit(30)
      // only events that haven't finished (multi-day events that started earlier still count)
      .then(({ data }) => setEvents((data || []).filter((e) => !isLearning(e) && !eventStatus(e, Date.now()).ended).sort((a, b) => Number(!!b.premium) - Number(!!a.premium)).slice(0, 8)), () => setEvents([]))

  }, [])

  // shops and artisans: "New on Wanda" is the newest shops their owners opened or claimed, newest
  // first, so a shop shows up as soon as it's approved; artisans rotate daily so each gets a turn.
  // It loads again whenever you come back to the page.
  useEffect(() => {
    if (!supabase) return undefined
    let live = true
    const load = () => supabase.from('business_listings').select('*').eq('status', 'approved')
      .order('created_at', { ascending: false }).limit(200)
      .then(({ data }) => {
        if (!live) return
        const ok = (data || []).filter(isLive).map((d) => ({ ...d, photos: parseStringArray(d.photos) }))
        setShops(ok.filter((d) => d.listing_type !== 'handyman' && d.submitted_by).slice(0, 10))
        setPros(dailyShuffle(ok.filter((d) => d.listing_type === 'handyman'), 'pros').slice(0, 8))
      }, () => { if (live) { setShops([]); setPros([]) } })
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
      subtitle: new Date(e.start_date).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }) + (e.venue_name ? ` · ${e.venue_name.split(',')[0]}` : ''),
    }))
    return [welcome, ...cms, ...ev].slice(0, 6)
  }, [slides, events, session])

  const name = firstName(profile)

  // a guest sees what's on first: the clearest answer to "what is this?"
  const comingUp = (events === null || events.length > 0) && (
    <Section title="Coming up" link="/pass">
      <Rail className="ho-row" label="Coming up">
        {events === null ? <Skeletons className="ho-card" />
          : events.map((e) => {
            const d = new Date(e.start_date)
            return (
              <Card key={e.id} to={`/pass/${e.slug || e.id}`} image={e.image_url} title={e.title}
                meta={<><LocationRegular /> {e.venue_name ? e.venue_name.split(',')[0] : 'Online'}</>}
                badge={<span className="ho-date"><b>{d.getDate()}</b>{d.toLocaleDateString('en-NG', { month: 'short' })}</span>} />
            )
          })}
      </Rail>
    </Section>
  )

  const updates = (
    <Section title="Updates" link="/updates">
      <div className="ho-stories">
        <Link to={session ? '/updates?new=1' : '/auth?redirect=%2Fupdates%3Fnew%3D1'} className="ho-story">
          <span className="ho-story-ring ho-story-ring--add">
            {isImageUrl(profile?.avatar_url) ? <img src={img(profile.avatar_url, 96)} alt="" onError={hide} /> : <span>{name ? name.charAt(0) : ''}</span>}
            <i aria-hidden="true"><AddRegular /></i>
          </span>
          <small>You</small>
        </Link>
        {posts === null ? <Skeletons n={4} className="ho-story" />
          : posts.map((p) => {
            const shop = p.business_listings?.id ? p.business_listings : null
            const who = shop?.name || p.profiles?.full_name || p.profiles?.username || 'Someone'
            // like a WhatsApp status: the photo that was posted, or the words on a colour
            const hash = [...p.id].reduce((n, c) => n + c.charCodeAt(0), 0)
            const tone = STORY_TONES[hash % STORY_TONES.length]
            // each person keeps their own ring colour (by who posted), like a set of coloured beads
            const ringNo = [...String(p.listing_id || p.user_id || p.id)].reduce((n, c) => n + c.charCodeAt(0), 0) % 6
            return (
              <Link key={p.id} to={`/updates/${p.id}`} className="ho-story" aria-label={`Update from ${who}`}>
                <span className={`ho-story-ring ring-${ringNo} ${p.fresh ? 'fresh' : ''}`}>
                  {isImageUrl(p.image_url)
                    ? <img src={img(p.image_url, 360)} alt="" loading="lazy" onError={hide} />
                    : <span className="ho-story-text" style={tone}><i>{(p.body || '').trim().slice(0, 60) || who}</i></span>}
                </span>
                <small>{who.split(' ')[0]}</small>
              </Link>
            )
          })}
      </div>
    </Section>
  )

  return (
    <div className="ho">
      {/* no greeting: Home opens on what's on. The heading is for screen readers and search engines. */}
      <h1 className="sr-only">Wanda: places, events and Nigerian-made shops across Nigeria</h1>
      {session?.user?.id && <BirthdayHome uid={session.user.id} name={name} />}

      <HomeHero slides={heroSlides} />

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

      {pros?.length > 0 && (
        <Section title="Artisans near you" link="/handymen">
          <Rail className="ho-row" label="Artisans near you">{pros.map((s) => <ShopCard key={s.id} s={s} />)}</Rail>
        </Section>
      )}

      <Link to="/list-your-business" className="ho-sell">
        <StoreMicrosoftRegular />
        <span><b>Run a business or a trade?</b><small>Open a shop on Wanda: get found, chat with customers and get paid.</small></span>
        <ChevronRightRegular />
      </Link>

      {/* post an update from Home, the same button as on Updates */}
      <ComposeFab session={session} />
    </div>
  )
}
