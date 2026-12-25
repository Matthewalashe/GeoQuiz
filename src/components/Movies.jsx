import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { StarFilled, PlayFilled, MoviesAndTvRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { listMovies, statusLabel, isOut, releaseKey, peopleFor, personSlug, personPhoto, platformLogo } from '../lib/movies.js'
import { img } from '../lib/imageOptimizer.js'
import { EmptyState } from './ui/index.jsx'
import SEO from './SEO.jsx'
import JsonLd from './JsonLd.jsx'
import { itemList } from '../lib/jsonld.js'
import './movies.css'

/** The score as people see it everywhere: stars out of 5 and how many rated, or "Not rated yet". */
export function Score({ stats, out, big = false }) {
  if (!stats?.ratings) return <span className={`mv-score ${big ? 'big' : ''} none`}>{out ? 'Not rated yet' : 'Rate it when it’s out'}</span>
  return (
    <span className={`mv-score ${big ? 'big' : ''}`}>
      <StarFilled aria-hidden="true" /><b>{Number(stats.average).toFixed(1)}</b><small>/5 · {stats.ratings} {stats.ratings === 1 ? 'rating' : 'ratings'}</small>
    </span>
  )
}

const shortDate = (m) => new Date(`${m.release_date}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })

/** A film as a poster: the picture does the talking; the score or the date sits on it. */
export function MovieCard({ m }) {
  const out = isOut(m)
  return (
    <Link to={`/movies/${m.slug}`} className="mv-poster">
      <span className="mv-poster-img">
        {m.poster ? <img src={img(m.poster, 480)} alt="" loading="lazy" decoding="async" style={m.focus ? { objectPosition: m.focus } : undefined} />
          : <span className="mv-poster-type" aria-hidden="true"><small>First look soon</small><b>{m.title}</b></span>}
        {out && m.stats?.ratings ? <em className="mv-badge"><StarFilled aria-hidden="true" /> {Number(m.stats.average).toFixed(1)}</em>
          : !out && m.release_date ? <em className="mv-badge mv-badge--date">{shortDate(m)}</em>
          : !out && m.release_window ? <em className="mv-badge mv-badge--date">{m.release_window.replace(/\b([A-Z][a-z]{2})[a-z]+/g, '$1')}</em> : null}
        {m.watch_url ? <em className="mv-badge mv-badge--free"><PlayFilled aria-hidden="true" /> Free</em>
          : m.release_type === 'streaming' && m.platform && (platformLogo(m.platform) ? <em className="mv-badge mv-badge--logo"><img src={platformLogo(m.platform)} alt={m.platform} /></em> : <em className="mv-badge mv-badge--where">{m.platform}</em>)}
      </span>
      <b>{m.title}</b>
      <small>{m.watch_url && m.release_date ? `${m.release_date.slice(0, 4)} · ` : ''}{m.genres.slice(0, 2).join(', ')}</small>
    </Link>
  )
}

/** Big, swipeable: one film per slide, the picture filling the screen. */
function Hero({ films }) {
  const [at, setAt] = useState(0)
  const ref = useRef(null)
  const onScroll = () => { const el = ref.current; if (el) setAt(Math.round(el.scrollLeft / el.clientWidth)) }
  const go = (i) => ref.current?.scrollTo({ left: i * ref.current.clientWidth, behavior: 'smooth' })
  return (
    <div className="mv-hero">
      <div className="mv-hero-track" ref={ref} onScroll={onScroll} data-no-swipe>
        {films.map((m, i) => (
          <Link key={m.id} to={`/movies/${m.slug}`} className="mv-hero-slide" aria-label={m.title}>
            {m.poster && <img src={img(m.poster, 1400)} alt="" loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : 'auto'} style={m.focus ? { objectPosition: m.focus } : undefined} />}
            <span className="mv-hero-shade" aria-hidden="true" />
            <span className="mv-hero-text">
              <em>{statusLabel(m)}</em>
              <strong>{m.title}</strong>
              <small>{m.cast_list.slice(0, 3).map((c) => c.name.replace(/\s*\(.*?\)/, '')).join(' · ')}</small>
              <span className="mv-hero-go">See the film <ChevronRightRegular /></span>
            </span>
          </Link>
        ))}
      </div>
      {films.length > 1 && (
        <div className="mv-hero-dots" role="tablist" aria-label="Films">
          {films.map((m, i) => <button key={m.id} type="button" role="tab" aria-selected={i === at} aria-label={m.title} className={i === at ? 'on' : ''} onClick={() => go(i)} />)}
        </div>
      )}
    </div>
  )
}

function Row({ title, children }) {
  return (
    <section className="mv-sec">
      <h2>{title}</h2>
      <div className="mv-row">{children}</div>
    </section>
  )
}

/** /movies, and the Movies tab on Events (`embedded`): Nollywood in cinemas and on streaming. */
// The film that opens the hero in Christmas week.
const XMAS_PIN = 'a-very-dirty-christmas'

export default function Movies({ embedded = false }) {
  const [all, setAll] = useState(null)
  const [people, setPeople] = useState({})
  const [fresh] = useState(() => Date.now() - 42 * 864e5)
  // Throwback: free films more than eight years old
  const [oldCut] = useState(() => `${new Date().getFullYear() - 8}-01-01`)
  // Christmas week (18 Dec to 1 Jan): Christmas films lead the hero, free-to-watch first
  const [xmas] = useState(() => { const d = new Date(); return (d.getMonth() === 11 && d.getDate() >= 18) || (d.getMonth() === 0 && d.getDate() === 1) })
  useEffect(() => {
    let live = true
    listMovies().then((rows) => {
      if (!live) return
      setAll(rows)
      peopleFor(rows.flatMap((m) => m.cast_list.map((c) => c.name))).then((p) => live && setPeople(p))
    })
    return () => { live = false }
  }, [])

  const { hero, free, throwback, now, soon, streaming, stars } = useMemo(() => {
    const rows = all || []
    const old = (m) => !!m.watch_url && !!m.release_date && m.release_date < oldCut
    const out = rows.filter((m) => isOut(m) && !old(m)), notYet = rows.filter((m) => !isOut(m)).sort((a, b) => releaseKey(a).localeCompare(releaseKey(b)))
    // the hero: what's just out (the last six weeks, newest first), then what's next; a film doesn't sit there for months
    const recent = out.filter((m) => m.poster && m.release_date && new Date(`${m.release_date}T12:00:00`).getTime() >= fresh)
      .sort((a, b) => String(b.release_date).localeCompare(String(a.release_date)))
    const ranked = recent.length >= 2 ? recent : [...recent, ...[...out].filter((m) => m.poster && !recent.includes(m)).sort((a, b) => String(b.release_date).localeCompare(String(a.release_date)))]
    const pin = (m) => Number(m.slug === XMAS_PIN)
    const lead = xmas ? out.filter((m) => m.poster && /christmas|xmas/i.test(m.title)).sort((a, b) => pin(b) - pin(a) || Number(!!b.watch_url) - Number(!!a.watch_url)) : []
    const seen = new Set()
    const faces = rows.flatMap((m) => m.cast_list.map((c) => ({ ...people[personSlug(c.name)], film: m.title }))).filter((p) => p.photo && !seen.has(p.slug) && seen.add(p.slug))
    return {
      hero: [...new Set([...lead.slice(0, 2), ...ranked.slice(0, 3), ...notYet.filter((m) => m.poster).slice(0, 2)])].slice(0, 5),
      now: out.filter((m) => m.release_type !== 'streaming'),
      soon: notYet.filter((m) => m.release_type !== 'streaming'),
      free: rows.filter((m) => m.watch_url && !old(m)),
      throwback: rows.filter(old).sort((a, b) => String(a.release_date).localeCompare(String(b.release_date))),
      streaming: rows.filter((m) => m.release_type !== 'cinema' && !m.watch_url),
      stars: faces,
    }
  }, [all, people, fresh, xmas, oldCut])

  return (
    <section className={`mv ${embedded ? 'mv--embedded' : ''}`}>
      {!embedded && <SEO fullTitle="Nollywood Movies: In Cinemas, Coming Soon & Streaming, with Ratings | Wanda" description="Nigerian films in cinemas and on streaming: who’s in them, when they’re out, where to watch in Lagos, and what people think." />}
      {!embedded && <h1 className="sr-only">Nollywood movies in cinemas, coming soon and on streaming</h1>}
      {!embedded && <JsonLd data={itemList('Nollywood movies on Wanda', (all || []).map((m) => ({ url: `/movies/${m.slug}`, name: m.title, image: m.poster })), 60)} />}
      {all === null ? (
        <div className="mv-hero mv-skel" aria-busy="true" />
      ) : all.length === 0 ? (
        <EmptyState icon={<MoviesAndTvRegular />} title="Nollywood is on its way">New Nigerian releases are added as they’re announced.</EmptyState>
      ) : (
        <>
          <Hero films={hero} />
          {free.length > 0 && <Row title="Watch free on Wanda">{free.map((m) => <MovieCard key={m.id} m={m} />)}</Row>}
          {throwback.length > 0 && <Row title="Throwback">{throwback.map((m) => <MovieCard key={m.id} m={m} />)}</Row>}
          {now.length > 0 && <Row title="In cinemas now">{now.map((m) => <MovieCard key={m.id} m={m} />)}</Row>}
          {soon.length > 0 && <Row title="Coming soon">{soon.map((m) => <MovieCard key={m.id} m={m} />)}</Row>}
          {streaming.length > 0 && <Row title="On streaming">{streaming.map((m) => <MovieCard key={m.id} m={m} />)}</Row>}
          {stars.length > 0 && (
            <section className="mv-sec">
              <h2>The stars</h2>
              <div className="mv-row mv-faces">
                {stars.map((p) => (
                  <Link key={p.slug} to={`/movies/people/${p.slug}`} className="mv-face">
                    <img src={personPhoto(p.photo)} alt="" loading="lazy" />
                    <b>{p.name}</b>
                    <small>{p.film}</small>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </section>
  )
}
