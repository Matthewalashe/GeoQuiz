import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRightRegular, LightbulbRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { listExperiences } from '../lib/experiences.js'
import { listMovies } from '../lib/movies.js'
import { MovieCard } from './Movies.jsx'
import { MatchCard } from './Sports.jsx'
import { listTeams, listFixtures, upcomingOf } from '../lib/sports.js'
import { eventStatus, eventWindow, isLearning } from '../lib/events.js'
import { img } from '../lib/imageOptimizer.js'
import { GUIDES, guideBySlug } from '../data/guides.js'
import { loadPlaces } from '../lib/places.js'
import PlaceTile from './PlaceTile.jsx'
import './explore.css'
import { ExperienceCard } from './Experiences.jsx'
import { EmptyState } from './ui/index.jsx'
import SEO from './SEO.jsx'
import SourceNote from './SourceNote.jsx'
import './experiences.css'

const when = (e) => {
  const { start, end } = eventWindow(e)
  if (!start) return ''
  const f = (d) => d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' })
  return end && end.toDateString() !== start.toDateString() ? `${f(start)} to ${f(end)}` : f(start)
}

/** An event in a guide: picture, name, when and where. */
function EventRow({ e }) {
  return (
    <Link to={`/pass/${e.slug}`} className="gd-ev">
      <span className="gd-ev-img">{e.image_url && <img src={img(e.image_url, 240)} alt="" loading="lazy" />}</span>
      <span className="gd-ev-text"><b>{e.title}</b><small>{when(e)}</small><small>{e.venue_name?.split(',')[0] || ''}</small></span>
      <ChevronRightRegular aria-hidden="true" />
    </Link>
  )
}

const SITE = 'https://visitnaija.online'

/** A place in a guide: the same card Explore shows. */
function PlaceCard({ l }) {
  return (
    <Link to={l.path} className="xp-card">
      <div className="xp-card-img">
        <PlaceTile category={l.category} label={l.subcategory || l.category} />
        {l.photos?.[0] && <img src={img(l.photos[0], 320)} alt="" loading="lazy" decoding="async" />}
      </div>
      <div className="xp-card-body">
        <h3>{l.name}</h3>
        <p>{[l.subcategory, l.area, l.state !== 'Lagos' && l.state !== l.area ? (l.state === 'FCT' ? 'Abuja' : l.state) : null].filter(Boolean).join(' · ')}</p>
      </div>
    </Link>
  )
}

/** Where an item in a guide lives on Wanda, and its name. */
const itemLink = (s, x) => s.places ? [x.name, x.path] : s.movies ? [x.title, `/movies/${x.slug}`] : s.events ? [x.title, `/pass/${x.slug}`] : s.matches ? null : [x.title, `/experiences/${x.slug}`]

/** /guide: every guide. */
export function GuideIndex() {
  return (
    <article className="gd">
      <SEO fullTitle="Guides to Nigeria: Things to Do, Places to Visit, Events and Films | Wanda" jsonLd={{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Guides to Nigeria', itemListElement: GUIDES.map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title, url: `${SITE}/guide/${g.slug}` })) }} description="Guides to Nigeria built from real places and events: tourist attractions, things to do in Lagos, Abuja, Ibadan and Abeokuta, waterfalls, beaches, history, nature, hotels, restaurants, concerts, Nollywood and Detty December. Also: what’s on this weekend, beaches, culture and free things to do." />
      <header className="gd-head"><h1>Guides to Nigeria</h1><p>Where to go and what’s on, kept up to date from Wanda’s places, events and films.</p></header>
      <div className="gd-list">
        {GUIDES.map((g) => (
          <Link key={g.slug} to={`/guide/${g.slug}`} className="gd-item"><span><b>{g.title}</b><small>{g.description}</small></span><ChevronRightRegular aria-hidden="true" /></Link>
        ))}
      </div>
    </article>
  )
}

/** /guide/:slug */
export default function Guide() {
  const { slug } = useParams()
  const guide = guideBySlug(slug)
  const [events, setEvents] = useState(null)
  const [experiences, setExperiences] = useState(null)
  const [movies, setMovies] = useState(null)
  const [football, setFootball] = useState(null)
  const [places, setPlaces] = useState(null)
  const range = useMemo(() => guide?.range?.() || null, [guide])
  const needsEvents = !!guide?.sections.some((s) => s.events)
  const needsMovies = !!guide?.sections.some((s) => s.movies)
  const needsMatches = !!guide?.sections.some((s) => s.matches)
  const needsPlaces = !!guide?.sections.some((s) => s.places)

  useEffect(() => {
    if (!guide) return undefined
    let live = true
    listExperiences().then((rows) => { if (live) setExperiences(rows) })
    // the best-documented places first (the most photos), so each guide opens with pictures
    if (needsPlaces) loadPlaces().then((rows) => { if (live) setPlaces(rows.filter((l) => !l.isBusiness).sort((a, b) => (b.photos?.length || 0) - (a.photos?.length || 0))) }).catch(() => { if (live) setPlaces([]) })
    if (needsMovies) listMovies().then((rows) => { if (live) setMovies(rows) })
    if (needsMatches) Promise.all([listTeams(), listFixtures()]).then(([teams, fx]) => { if (live) setFootball({ teams, fixtures: upcomingOf(fx) }) }).catch(() => { if (live) setFootball({ teams: {}, fixtures: [] }) })
    if (needsEvents && supabase && range) {
      const from = range.from.toISOString(), to = range.to.toISOString()
      supabase.from('events').select('id, slug, title, category, start_date, end_date, start_time, end_time, venue_name, image_url, is_free, price, premium')
        .eq('visibility', 'public').eq('status', 'published').lte('start_date', to)
        .or(`end_date.gte.${from},and(end_date.is.null,start_date.gte.${from})`)
        .order('start_date').limit(120)
        // only things that start in (or just before) the guide's dates: a months-long listing isn't news
        .then(({ data }) => { if (live) setEvents((data || []).filter((e) => !isLearning(e) && !eventStatus(e, Date.now()).ended && new Date(e.start_date) >= new Date(range.from.getTime() - 31 * 864e5))) }, () => { if (live) setEvents([]) })
    }
    return () => { live = false }
  }, [guide, needsEvents, needsMovies, needsMatches, needsPlaces, range])

  if (!guide) return <EmptyState mark title="We couldn’t find that guide" action={<Link to="/guide" className="ui-btn ui-btn--primary">See all guides</Link>} />

  const loading = experiences === null || (needsEvents && events === null) || (needsMovies && movies === null) || (needsMatches && football === null) || (needsPlaces && places === null)
  const sections = guide.sections.map((s) => ({
    ...s,
    items: s.places ? (places || []).filter(s.places).slice(0, s.limit || 24) : s.matches ? (football?.fixtures || []).filter((f) => range && s.matches(f, range, football.teams)) : s.movies ? (movies || []).filter((m) => s.movies(m, range)) : s.events ? (events || []).filter(s.events) : (experiences || []).filter(s.experiences).slice(0, s.limit || 40),
  }))
  const shown = sections.filter((s) => s.items.length || s.empty)
  const all = sections.flatMap((s) => s.items)
  // questions people ask, answered from the guide's own listings where the answer names places
  const faq = loading ? [] : (guide.faq || []).map(({ q, a }) => ({ q, a: typeof a === 'function' ? a(all) : a })).filter((f) => f.a && !/include \.$|: \.$/.test(f.a))
  const links = sections.flatMap((s) => s.items.map((x) => itemLink(s, x)).filter(Boolean))
  const jsonLd = [
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Guides', '/guide'], [guide.title, `/guide/${guide.slug}`]].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${path}` })) },
    ...(links.length ? [{ '@context': 'https://schema.org', '@type': 'ItemList', name: guide.title, numberOfItems: links.length, itemListElement: links.slice(0, 50).map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, url: `${SITE}${path}` })) }] : []),
    ...(faq.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
  ]
  const others = GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 4)

  return (
    <article className="gd">
      <SEO fullTitle={`${guide.seoTitle} | Wanda`} description={guide.description} jsonLd={jsonLd} />
      <nav className="gd-crumbs" aria-label="Breadcrumb"><Link to="/guide">Guides</Link></nav>
      <header className="gd-head">
        <h1>{guide.title}</h1>
        <p>{guide.intro}</p>
        {range && (needsEvents || needsMovies) && <small className="gd-range">{range.from.toLocaleDateString('en-NG', { day: 'numeric', month: 'long' })} to {new Date(range.to.getTime() - 864e5).toLocaleDateString('en-NG', { day: 'numeric', month: 'long', year: 'numeric' })}</small>}
      </header>

      {loading ? (
        <div className="xq-grid" aria-busy="true">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="xq-card xq-skel"><span className="xq-card-img" /><i /><i /></div>)}</div>
      ) : shown.length === 0 ? (
        <p className="gd-empty">Nothing here right now. Check back soon: this guide fills itself as events and places are added.</p>
      ) : shown.map((s) => (
        <section key={s.title} className="gd-sec">
          <h2>{s.title}</h2>
          {s.items.length === 0 ? <p className="gd-empty">{s.empty}</p>
            : s.places ? <div className="xp-grid">{s.items.map((l) => <PlaceCard key={l.id} l={l} />)}</div>
            : s.matches ? <div className="sp-row gd-matches">{s.items.map((f) => <MatchCard key={f.id} f={f} teams={football.teams} />)}</div>
            : s.movies ? <div className="gd-films">{s.items.map((m) => <MovieCard key={m.id} m={m} />)}</div>
            : s.events ? <div className="gd-evs">{s.items.map((e) => <EventRow key={e.id} e={e} />)}</div>
              : <div className="xq-grid">{s.items.map((x) => <ExperienceCard key={x.id} x={x} />)}</div>}
        </section>
      ))}

      {guide.tips?.length > 0 && (
        <section className="gd-sec">
          <h2>Good to know</h2>
          <ul className="gd-tips">{guide.tips.map((t) => <li key={t}><LightbulbRegular aria-hidden="true" /> <span>{t}</span></li>)}</ul>
        </section>
      )}

      {faq.length > 0 && (
        <section className="gd-sec gd-faq">
          <h2>Questions people ask</h2>
          {faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </section>
      )}

      <SourceNote label="About these listings"><p>We keep prices, dates and opening times up to date and recheck them regularly. Every listing says where its details come from.</p></SourceNote>

      <section className="gd-sec">
        <h2>More guides</h2>
        <div className="gd-list">{others.map((g) => <Link key={g.slug} to={`/guide/${g.slug}`} className="gd-item"><span><b>{g.title}</b></span><ChevronRightRegular aria-hidden="true" /></Link>)}</div>
      </section>
    </article>
  )
}
