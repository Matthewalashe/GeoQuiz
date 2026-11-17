import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { StarFilled, MoviesAndTvRegular } from '@fluentui/react-icons'
import { listMovies, statusLabel, isOut } from '../lib/movies.js'
import { img } from '../lib/imageOptimizer.js'
import { EmptyState } from './ui/index.jsx'
import SEO from './SEO.jsx'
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

/** A film on a list: the still, the title, when and where, and the score. */
export function MovieCard({ m }) {
  return (
    <Link to={`/movies/${m.slug}`} className="mv-card">
      <span className="mv-card-img">
        {m.poster && <img src={img(m.poster, 720)} alt="" loading="lazy" decoding="async" />}
        <em>{statusLabel(m)}</em>
      </span>
      <span className="mv-card-text">
        <b>{m.title}</b>
        <small>{[m.genres.join(', '), m.cast_list.slice(0, 2).map((c) => c.name).join(', ')].filter(Boolean).join(' · ')}</small>
        <Score stats={m.stats} out={isOut(m)} />
      </span>
    </Link>
  )
}

const TABS = [['now', 'Out now'], ['soon', 'Coming soon'], ['all', 'All']]

/** /movies: Nollywood in cinemas and on streaming. */
export default function Movies() {
  const [all, setAll] = useState(null)
  const [tab, setTab] = useState('now')
  useEffect(() => { let live = true; listMovies().then((rows) => live && setAll(rows)); return () => { live = false } }, [])
  const shown = useMemo(() => {
    const rows = all || []
    if (tab === 'now') return rows.filter(isOut)
    if (tab === 'soon') return rows.filter((m) => !isOut(m)).sort((a, b) => String(a.release_date).localeCompare(String(b.release_date)))
    return rows
  }, [all, tab])

  return (
    <section className="mv">
      <SEO fullTitle="Nollywood Movies: In Cinemas, Coming Soon & Streaming, with Ratings | Wanda" description="Nigerian films in cinemas and on streaming: who’s in them, when they’re out, where to watch in Lagos, and what people think." />
      <header className="mv-head">
        <h1>Nollywood</h1>
        <p>Nigerian films in cinemas and on streaming: who’s in them, when they’re out, where to watch, and what people think.</p>
      </header>
      <nav className="mv-tabs" role="tablist" aria-label="Films">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}
      </nav>
      {all === null ? (
        <div className="mv-grid" aria-busy="true">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="mv-card mv-skel"><span className="mv-card-img" /><i /><i /></div>)}</div>
      ) : shown.length === 0 ? (
        <EmptyState icon={<MoviesAndTvRegular />} title={tab === 'soon' ? 'Nothing announced yet' : 'Nothing here yet'}>New Nollywood releases are added as they’re announced.</EmptyState>
      ) : (
        <div className="mv-grid">{shown.map((m) => <MovieCard key={m.id} m={m} />)}</div>
      )}
    </section>
  )
}
