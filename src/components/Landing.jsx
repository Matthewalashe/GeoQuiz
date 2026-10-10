import { Link, useNavigate } from 'react-router-dom'
import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { HOME_CATEGORIES } from '../data/listings.jsx'
import { getListings, getConfig, parseStringArray } from '../lib/cms.js'
import { supabase } from '../lib/supabase.js'
import { getRecentPosts } from '../lib/sellerPosts.js'
import { thumbUrl } from '../lib/imageOptimizer.js'
import {
  ChevronRightRegular, ChevronLeftRegular,
  LocationRegular, StarRegular,
  SearchRegular, ArrowRightRegular,
  StoreMicrosoftRegular, CalendarLtrRegular,
  WrenchRegular, CompassNorthwestRegular,
  PeopleRegular, ShoppingBagRegular, TicketDiagonalRegular,
  ImageAddRegular,
} from '@fluentui/react-icons'

/* ── Scroll-reveal hook (Intersection Observer) ── */
function useScrollReveal(threshold = 0.15) {
  const ref = useRef(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect() } },
      { threshold }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [threshold])
  return [ref, visible]
}

/**
 * Default hero slides — used when CMS config `hero_slides` is not set.
 * Each slide: { title, subtitle, cta, link, img }
 *
 * You can update these from the CMS Admin → Settings → hero_slides (JSON array).
 * The `link` field supports internal routes (e.g. /explore) and full URLs.
 */
const DEFAULT_HERO_SLIDES = [
  { title: 'Discover Nigeria', subtitle: 'Find local places, products and businesses', cta: 'Start Exploring', link: '/explore', img: '/images/sites/nike-art_image_1.jpg' },
  { title: 'Events & Experiences', subtitle: 'Tours, concerts and cultural experiences near you', cta: 'Browse Events', link: '/pass', img: '/images/sites/freedom-park_image_1.jpg' },
  { title: 'Join Wanda', subtitle: 'Save your favorite places and keep track of what you love', cta: 'Join Free', link: '/auth', img: '/images/sites/lekki-conservation_image_1.jpg' },
  { title: 'Open a Shop', subtitle: 'Put your business where people can find it', cta: 'Get Started', link: '/list-your-business', img: '/images/sites/bungalow-ikoyi_image_1.jpg' },
  { title: 'Find a Service', subtitle: 'Artisans, plumbers, electricians and more', cta: 'Find Now', link: '/handymen', img: '/images/sites/craft-gourmet_image_1.jpg' },
]

const WANDA_FEATURES = [
  { id: 'naija', icon: <ShoppingBagRegular fontSize={24} />, title: 'Made in Nigeria', desc: 'We promote Nigerian-made products, local crafts, and homegrown businesses over imported alternatives.' },
  { id: 'discover', icon: <CompassNorthwestRegular fontSize={24} />, title: 'Discover Nigeria', desc: 'Find restaurants, attractions, and hidden local spots beyond Lagos. The whole country, not just one city.' },
  { id: 'connect', icon: <PeopleRegular fontSize={24} />, title: 'Support Local', desc: 'Connect directly with Nigerian artisans, handymen, and service providers. Keep money in local hands.' },
  { id: 'events', icon: <TicketDiagonalRegular fontSize={24} />, title: 'Experience Culture', desc: 'Find concerts, festivals, food markets, and cultural experiences that celebrate Nigerian identity.' },
]

export default function Landing({ session, profile }) {
  const navigate = useNavigate()

  const [listings, setListings] = useState([])
  const [heroSlides, setHeroSlides] = useState(DEFAULT_HERO_SLIDES)
  const [latestShops, setLatestShops] = useState([])
  const [sellerPosts, setSellerPosts] = useState([])
  const [upcomingEvents, setUpcomingEvents] = useState([])
  const [handymen, setHandymen] = useState([])

  useEffect(() => {
    getListings()
      .then(({ data }) => setListings(data || []))
      .catch(console.error)

    // Load hero slides from CMS config (if set)
    getConfig('hero_slides')
      .then(val => {
        if (val && Array.isArray(val) && val.length > 0) {
          // Patch old 'List Your Business' text to 'Open a Shop'
          const patched = val.map(s => ({
            ...s,
            title: s.title === 'List Your Business' ? 'Open a Shop' : s.title
          }))
          setHeroSlides(patched)
        }
      })
      .catch(() => {}) // Silently fall back to defaults

    // Load upcoming public events and add as hero slides
    supabase?.from('events')
      .select('*')
      .eq('visibility', 'public')
      .eq('status', 'published')
      .gte('start_date', new Date().toISOString())
      .order('start_date')
      .limit(4)
      .then(({ data }) => {
        if (data && data.length > 0) {
          const eventSlides = data.map(ev => ({
            title: ev.title,
            subtitle: `${ev.category} · ${new Date(ev.start_date).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}${ev.is_free ? ' · Free' : (ev.price ? ` · ₦${Number(ev.price).toLocaleString()}` : '')}`,
            cta: 'RSVP Now',
            link: `/pass/${ev.slug}`,
            img: ev.image_url || '/images/sites/freedom-park_image_1.jpg',
          }))
          setHeroSlides(prev => [...prev, ...eventSlides])
        }
      })
      .catch(() => {})

    // Fetch latest shops (newest approved business listings)
    supabase?.from('business_listings')
      .select('id, name, category, subcategory, area, logo_url, photos, listing_type, trade, created_at')
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(8)
      .then(({ data }) => {
        if (data) {
          // Parse photos arrays from Postgres format
          const parsed = data.map(d => ({ ...d, photos: parseStringArray(d.photos) }))
          setLatestShops(parsed)
        }
      })
      .catch(() => {})

    getRecentPosts(6).then(posts => setSellerPosts(posts)).catch(() => {})

    // Fetch upcoming events for landing section
    supabase?.from('events')
      .select('id, title, slug, start_date, image_url, venue, visibility, status')
      .eq('visibility', 'public')
      .eq('status', 'published')
      .gte('start_date', new Date().toISOString())
      .order('start_date')
      .limit(4)
      .then(({ data }) => { if (data) setUpcomingEvents(data) })
      .catch(() => {})

    // Fetch handymen/service providers
    supabase?.from('business_listings')
      .select('id, name, trade, area, logo_url, photos, listing_type')
      .eq('status', 'approved')
      .eq('listing_type', 'handyman')
      .order('created_at', { ascending: false })
      .limit(6)
      .then(({ data }) => {
        if (data) setHandymen(data.map(d => ({ ...d, photos: parseStringArray(d.photos) })))
      })
      .catch(() => {})
  }, [])

  // Popular listings (sorted by rating)
  const popularListings = useMemo(() => {
    return [...listings].sort((a, b) => b.rating - a.rating).slice(0, 8)
  }, [listings])

  // ── Hero Carousel state ──
  const [currentSlide, setCurrentSlide] = useState(0)
  const [paused, setPaused] = useState(false)
  const [touchStartX, setTouchStartX] = useState(null)

  const nextSlide = useCallback(() => {
    setCurrentSlide(p => (p + 1) % heroSlides.length)
  }, [heroSlides.length])

  const prevSlide = useCallback(() => {
    setCurrentSlide(p => (p - 1 + heroSlides.length) % heroSlides.length)
  }, [heroSlides.length])

  // Auto-advance — pauses on hover/touch
  useEffect(() => {
    if (paused || heroSlides.length === 0) return
    const timer = setInterval(nextSlide, 5000)
    return () => clearInterval(timer)
  }, [paused, nextSlide, heroSlides.length])

  function handleTouchStart(e) {
    setTouchStartX(e.touches[0].clientX)
    setPaused(true)
  }
  function handleTouchEnd(e) {
    if (touchStartX === null) return
    const diff = touchStartX - e.changedTouches[0].clientX
    if (Math.abs(diff) > 50) {
      if (diff > 0) nextSlide()
      else prevSlide()
    }
    setTouchStartX(null)
    setPaused(false)
  }

  const slide = heroSlides[currentSlide] || heroSlides[0]

  /** Navigate hero CTA — supports internal paths and external URLs */
  function handleHeroCTA(link) {
    if (!link) return
    if (link.startsWith('http')) {
      window.open(link, '_blank', 'noopener')
    } else {
      navigate(link)
    }
  }

  // Scroll reveal refs
  const [catsRef, catsVisible] = useScrollReveal(0.2)
  const [listingsRef, listingsVisible] = useScrollReveal(0.1)
  const [updatesRef, updatesVisible] = useScrollReveal(0.1)
  const [eventsRef, eventsVisible] = useScrollReveal(0.1)
  const [servicesRef, servicesVisible] = useScrollReveal(0.1)
  const [featRef, featVisible] = useScrollReveal(0.15)
  const [ctaRef, ctaVisible] = useScrollReveal(0.2)
  const [shopsRef, shopsVisible] = useScrollReveal(0.1)

  return (
    <section className="lp">

      {/* ── HERO ── */}
      <div
        className="lp-hero"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Background images with Ken Burns */}
        {heroSlides.map((s, i) => (
          <div
            key={i}
            className={`lp-hero-bg ${i === currentSlide ? 'active' : ''}`}
            style={{ backgroundImage: `url(${s.img})` }}
          />
        ))}

        <div className="lp-hero-overlay" />

        {/* Floating search */}
        <div className="lp-hero-search" onClick={() => navigate('/search')}>
          <SearchRegular fontSize={18} />
          <span>Search places, shops, events, services...</span>
        </div>

        {/* Content — centered */}
        {slide && (
          <div className="lp-hero-content" key={currentSlide}>
            <h1 className="lp-hero-title">{slide.title}</h1>
            <p className="lp-hero-sub">{slide.subtitle}</p>
            <button className="lp-hero-cta" onClick={() => handleHeroCTA(slide.link)}>
              {slide.cta} <ArrowRightRegular fontSize={16} />
            </button>
          </div>
        )}

        {/* Nav arrows */}
        <button className="lp-hero-nav lp-hero-nav--prev" onClick={prevSlide} aria-label="Previous">
          <ChevronLeftRegular fontSize={22} />
        </button>
        <button className="lp-hero-nav lp-hero-nav--next" onClick={nextSlide} aria-label="Next">
          <ChevronRightRegular fontSize={22} />
        </button>

        {/* Dots */}
        <div className="lp-hero-dots">
          {heroSlides.map((_, i) => (
            <button
              key={i}
              className={`lp-hero-dot ${i === currentSlide ? 'active' : ''}`}
              onClick={() => setCurrentSlide(i)}
              aria-label={`Slide ${i + 1}`}
            />
          ))}
        </div>
      </div>

      {/* ── CATEGORY PILLS ── */}
      <div ref={catsRef} className={`lp-section lp-reveal ${catsVisible ? 'in-view' : ''}`}>
        <div className="lp-cats">
          {HOME_CATEGORIES.map(cat => (
            <Link key={cat.id} to={cat.path} className="lp-cat-pill" style={{ '--cat': cat.color }}>
              {cat.icon}
              <span>{cat.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* ── WANDA WORLD: play the city ── */}
      <div className="lp-section">
        <Link to="/world" className="home-world">
          <img src="/images/world-cover.jpg" alt="" loading="lazy" />
          <div>
            <b>Play real Lagos in 3D</b>
            <p>Drive a danfo, hear the stories behind the landmarks, collect postcards — and find Wanda businesses on every street.</p>
          </div>
          <span className="btn-gold">Enter Wanda World</span>
        </Link>
      </div>

      {/* ── POPULAR LISTINGS ── */}
      <div ref={listingsRef} className={`lp-section lp-reveal ${listingsVisible ? 'in-view' : ''}`}>
        <div className="lp-section-head">
          <h2>Popular Places</h2>
          <Link to="/explore" className="lp-see-all">See all <ChevronRightRegular fontSize={14} /></Link>
        </div>
        <div className="lp-cards-scroll">
          {popularListings.map((l, i) => (
            <Link
              key={l.id}
              to={`/explore/${l.id}`}
              className="lp-card"
              style={{ '--delay': `${i * 60}ms` }}
            >
              <div className="lp-card-img">
                <img
                  src={l.photos?.[0] || ''}
                  alt={l.name}
                  loading="lazy"
                  decoding="async"
                  onError={e => { e.target.src = '' }}
                />
                {l.rating > 0 && (
                  <span className="lp-card-badge">
                    <StarRegular fontSize={11} /> {l.rating}
                  </span>
                )}
              </div>
              <div className="lp-card-info">
                <strong>{l.name}</strong>
                <span className="lp-card-meta">
                  <LocationRegular fontSize={12} />
                  {l.subcategory || l.category} · {l.area}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* What's New - Updates Feed */}
      <section className="lp-section" ref={updatesRef} style={{ opacity: updatesVisible ? 1 : 0, transform: updatesVisible ? 'none' : 'translateY(30px)', transition: 'all 0.6s ease' }}>
        <div className="lp-section-head">
          <div>
            <h2>Updates</h2>
            <p className="lp-section-sub" style={{ marginTop: '0.2rem' }}>See what people are sharing</p>
          </div>
          <Link
            to={session ? '/dashboard' : '/auth'}
            onClick={() => { if (session) setTimeout(() => window.dispatchEvent(new CustomEvent('dashboard-tab', { detail: 'posts' })), 150) }}
            className="lp-section-link"
          >
            {session ? 'Latest Updates' : 'Sign In'}
          </Link>
        </div>

        {/* Compact status bubbles - WhatsApp style */}
        <div className="lp-status-row">
          {/* Composer bubble — always first */}
          <Link to={session ? '/dashboard' : '/auth'} onClick={() => { if (session) setTimeout(() => window.dispatchEvent(new CustomEvent('dashboard-tab', { detail: 'posts' })), 150) }} className="lp-status-bubble">
            <div className="lp-status-avatar lp-status-avatar-add">
              <img src={profile?.avatar_url || ''} alt="" onError={e => { e.target.src = '' }} />
              <span className="lp-status-plus">+</span>
            </div>
            <span className="lp-status-name">Your update</span>
          </Link>

          {/* Other users' status bubbles */}
          {sellerPosts.map((post, idx) => {
            const biz = post.business_listings || {}
            const seller = post.profiles || {}
            const displayName = (biz.name || seller.full_name || seller.username || 'Someone').split(' ')[0]
            const updatesLink = session ? '/dashboard' : '/auth'
            const goToUpdates = () => { if (session) setTimeout(() => window.dispatchEvent(new CustomEvent('dashboard-tab', { detail: 'posts' })), 150) }
            const hasImage = !!post.image_url
            const thumb = post.image_url || ''
            const ringColors = ['#0F1419', '#10b981', '#0078D4', '#E53935', '#8B5CF6', '#F59E0B']
            const ringColor = ringColors[idx % ringColors.length]
            return (
              <Link key={post.id} to={updatesLink} onClick={goToUpdates} className="lp-status-bubble">
                <div className="lp-status-avatar" style={{ '--ring-color': ringColor }}>
                  {hasImage ? (
                    <img src={thumb} alt="" onError={e => { e.target.src = '' }} />
                  ) : (
                    <span className="lp-status-text-thumb">{(post.body || '').slice(0, 50)}</span>
                  )}
                </div>
                <span className="lp-status-name">{displayName}</span>
              </Link>
            )
          })}

          {/* Empty state placeholders */}
          {sellerPosts.length === 0 && [1, 2, 3].map(i => (
            <div key={i} className="lp-status-bubble">
              <div className="lp-status-avatar lp-skeleton-pulse" />
              <span className="lp-skeleton-line" style={{ width: 40, height: 8 }}>&nbsp;</span>
            </div>
          ))}
        </div>
      </section>

      {/* ── LATEST SHOPS ── */}
      <div ref={shopsRef} className={`lp-section lp-reveal ${shopsVisible ? 'in-view' : ''}`}>
        <div className="lp-section-head">
          <h2>Latest Shops</h2>
          <Link to="/list-your-business" className="lp-see-all">Open yours <ChevronRightRegular fontSize={14} /></Link>
        </div>
        {latestShops.length > 0 ? (
          <div className="lp-cards-scroll">
            {latestShops.map((shop, i) => (
              <Link
                key={shop.id}
                to={`/business/${shop.id}`}
                className="lp-card"
                style={{ '--delay': `${i * 60}ms` }}
              >
                <div className="lp-card-img">
                  <img
                    src={(shop.logo_url && shop.logo_url.length > 5 ? shop.logo_url : null) || (Array.isArray(shop.photos) && shop.photos.length > 0 ? shop.photos[0] : null) || ''}
                    alt={shop.name}
                    loading="lazy"
                    decoding="async"
                    onError={e => { e.target.src = '' }}
                  />
                  <span className="lp-card-badge" style={{ background: 'var(--primary)' }}>
                    New
                  </span>
                </div>
                <div className="lp-card-info">
                  <strong>{shop.name}</strong>
                  <span className="lp-card-meta">
                    <LocationRegular fontSize={12} />
                    {shop.listing_type === 'handyman' ? (shop.trade || 'Handyman') : (shop.subcategory || shop.category)} · {shop.area}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div style={{ background: 'var(--surface)', border: '1px dashed var(--border)', borderRadius: '16px', padding: '2rem 1.5rem', textAlign: 'center' }}>
            <div style={{ marginBottom: '0.75rem', color: 'var(--text-secondary)' }}><StoreMicrosoftRegular fontSize={32} /></div>
            <p style={{ fontWeight: 600, marginBottom: '0.5rem' }}>Be the first to open a shop!</p>
            <p style={{ color: 'var(--text-sub)', fontSize: '0.85rem', marginBottom: '1rem' }}>List your business or service for free</p>
            <Link to="/list-your-business" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
              Open a Shop <ArrowRightRegular fontSize={14} />
            </Link>
          </div>
        )}
      </div>

      {/* ── UPCOMING EVENTS ── */}
      <div ref={eventsRef} className={`lp-section lp-reveal ${eventsVisible ? 'in-view' : ''}`}>
        <div className="lp-section-head">
          <h2>Events</h2>
          <Link to="/pass" className="lp-see-all">See all <ChevronRightRegular fontSize={14} /></Link>
        </div>
        {upcomingEvents.length > 0 ? (
          <div className="lp-cards-scroll">
            {upcomingEvents.map(ev => {
              const evDate = new Date(ev.start_date)
              const day = evDate.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
              return (
                <Link key={ev.id} to={`/pass/${ev.slug || ev.id}`} className="lp-card">
                  <div className="lp-card-img">
                    <img src={ev.image_url || ''} alt={ev.title} loading="lazy" onError={e => { e.target.src = '' }} />
                    <span className="lp-card-badge">{day}</span>
                  </div>
                  <div className="lp-card-info">
                    <strong>{ev.title}</strong>
                    <span className="lp-card-meta">
                      <LocationRegular fontSize={12} />
                      {ev.venue || 'TBA'}
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        ) : (
          <div style={{ background: 'var(--surface)', border: '1px dashed var(--border)', borderRadius: '16px', padding: '1.5rem', textAlign: 'center' }}>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>No upcoming events yet. <Link to="/pass/create" style={{ color: 'var(--primary)' }}>Create one</Link></p>
          </div>
        )}
      </div>

      {/* ── FIND A PRO ── */}
      {handymen.length > 0 && (
        <div ref={servicesRef} className={`lp-section lp-reveal ${servicesVisible ? 'in-view' : ''}`}>
          <div className="lp-section-head">
            <h2>Find a Pro</h2>
            <Link to="/handymen" className="lp-see-all">Browse all <ChevronRightRegular fontSize={14} /></Link>
          </div>
          <div className="lp-cards-scroll">
            {handymen.map(h => (
              <Link key={h.id} to={`/business/${h.id}`} className="lp-card">
                <div className="lp-card-img">
                  {(h.photos?.[0] || h.logo_url) ? (
                    <img src={h.photos?.[0] || h.logo_url} alt={h.name} loading="lazy" onError={e => { e.target.src = '' }} />
                  ) : (
                    <div className="lp-card-placeholder"><WrenchRegular fontSize={28} /></div>
                  )}
                </div>
                <div className="lp-card-info">
                  <strong>{h.name}</strong>
                  <span className="lp-card-meta">
                    <LocationRegular fontSize={12} />
                    {h.trade || 'Service'} · {h.area}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}


      {/* ── CTA BANNER ── */}
      <div ref={ctaRef} className={`lp-section lp-reveal ${ctaVisible ? 'in-view' : ''}`}>
        <div className="lp-cta-banner">
          <div className="lp-cta-circle lp-cta-circle--1" />
          <div className="lp-cta-circle lp-cta-circle--2" />
          <div className="lp-cta-circle lp-cta-circle--3" />
          <div className="lp-cta-content">
            <h3>Got a business or skill?</h3>
            <p>Put your business on Wanda. It's free.</p>
            <div className="lp-cta-buttons">
              <Link to="/list-your-business" className="lp-cta-btn lp-cta-btn--primary">
                Open a Shop <ArrowRightRegular fontSize={14} />
              </Link>
              <Link to="/handymen" className="lp-cta-btn lp-cta-btn--outline">
                Find a Pro <ArrowRightRegular fontSize={14} />
              </Link>
            </div>
          </div>
        </div>
      </div>

    </section>
  )
}
