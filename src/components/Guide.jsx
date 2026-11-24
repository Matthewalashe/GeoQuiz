import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRightRegular, LightbulbRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { listExperiences } from '../lib/experiences.js'
import { listMovies } from '../lib/movies.js'
import { MovieCard } from './Movies.jsx'
import { MatchCard } from './Sports.jsx'
import { listTeams, listFixtures, upcomingOf } from '../lib/sports.js'
import { eventStatus, eventWindow } from '../lib/events.js'
import { img } from '../lib/imageOptimizer.js'
import { GUIDES, guideBySlug } from '../data/guides.js'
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

/** /guide: every guide. */
export function GuideIndex() {
  return (
    <article className="gd">
      <SEO fullTitle="Lagos Guides: Detty December, This Weekend, Beaches, Culture & Free Things to Do | Wanda" description="Guides to Lagos built from real events and places: Detty December, what’s on this weekend, beaches, culture and free things to do." />
      <header className="gd-head"><h1>Lagos guides</h1><p>What’s on and where to go, kept up to date from Wanda’s events and experiences.</p></header>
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
  const range = useMemo(() => guide?.range?.() || null, [guide])
  const needsEvents = !!guide?.sections.some((s) => s.events)
  const needsMovies = !!guide?.sections.some((s) => s.movies)
  const needsMatches = !!guide?.sections.some((s) => s.matches)

  useEffect(() => {
    if (!guide) return undefined
    let live = true
    listExperiences().then((rows) => { if (live) setExperiences(rows) })
    if (needsMovies) listMovies().then((rows) => { if (live) setMovies(rows) })
    if (needsMatches) Promise.all([listTeams(), listFixtures()]).then(([teams, fx]) => { if (live) setFootball({ teams, fixtures: upcomingOf(fx) }) }).catch(() => { if (live) setFootball({ teams: {}, fixtures: [] }) })
    if (needsEvents && supabase && range) {
      const from = range.from.toISOString(), to = range.to.toISOString()
      supabase.from('events').select('id, slug, title, category, start_date, end_date, start_time, end_time, venue_name, image_url, is_free, price, premium')
        .eq('visibility', 'public').eq('status', 'published').lte('start_date', to)
        .or(`end_date.gte.${from},and(end_date.is.null,start_date.gte.${from})`)
        .order('start_date').limit(120)
        // only things that start in (or just before) the guide's dates: a months-long listing isn't news
        .then(({ data }) => { if (live) setEvents((data || []).filter((e) => !eventStatus(e, Date.now()).ended && new Date(e.start_date) >= new Date(range.from.getTime() - 31 * 864e5))) }, () => { if (live) setEvents([]) })
    }
    return () => { live = false }
  }, [guide, needsEvents, needsMovies, needsMatches, range])

  if (!guide) return <EmptyState mark title="We couldn’t find that guide" action={<Link to="/guide" className="ui-btn ui-btn--primary">See all guides</Link>} />

  const loading = experiences === null || (needsEvents && events === null) || (needsMovies && movies === null) || (needsMatches && football === null)
  const sections = guide.sections.map((s) => ({
    ...s,
    items: s.matches ? (football?.fixtures || []).filter((f) => range && s.matches(f, range, football.teams)) : s.movies ? (movies || []).filter((m) => s.movies(m, range)) : s.events ? (events || []).filter(s.events) : (experiences || []).filter(s.experiences).slice(0, s.limit || 40),
  }))
  const shown = sections.filter((s) => s.items.length || s.empty)
  const others = GUIDES.filter((g) => g.slug !== guide.slug).slice(0, 4)

  return (
    <article className="gd">
      <SEO fullTitle={`${guide.seoTitle} | Wanda`} description={guide.description} />
      <nav className="gd-crumbs" aria-label="Breadcrumb"><Link to="/guide">Lagos guides</Link></nav>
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

      <SourceNote label="About these listings"><p>We keep prices, dates and opening times up to date and recheck them regularly. Every listing says where its details come from.</p></SourceNote>

      <section className="gd-sec">
        <h2>More guides</h2>
        <div className="gd-list">{others.map((g) => <Link key={g.slug} to={`/guide/${g.slug}`} className="gd-item"><span><b>{g.title}</b></span><ChevronRightRegular aria-hidden="true" /></Link>)}</div>
      </section>
    </article>
  )
}
