import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftRegular, ShareRegular, StarFilled, StarRegular, CalendarLtrRegular, TrophyRegular, LocationRegular, OpenRegular,
  DismissRegular, DeleteRegular, ChevronRightRegular, PlayRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { getMovie, lagosCinemas, saveReview, deleteReview, isOut, releaseLabel, statusLabel } from '../lib/movies.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { shareLink, toast } from '../lib/share.js'
import { goBack } from '../lib/nav.js'
import { trackFeature } from '../lib/analytics.js'
import { EmptyState } from './ui/index.jsx'
import { Score } from './Movies.jsx'
import SEO from './SEO.jsx'
import './movies.css'

const ago = (d) => {
  const s = (Date.now() - new Date(d)) / 1000
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m`
  if (s < 86400) return `${Math.round(s / 3600)}h`
  if (s < 604800) return `${Math.round(s / 86400)}d`
  return new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
}
const initials = (n) => String(n || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }

function Stars({ value, onPick, size = 32 }) {
  return (
    <div className="mv-stars" role="radiogroup" aria-label="Your rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`} onClick={() => onPick(n)} style={{ fontSize: size }}>
          {n <= value ? <StarFilled /> : <StarRegular />}
        </button>
      ))}
    </div>
  )
}

const WORDS = ['', 'Didn’t like it', 'It was okay', 'Liked it', 'Really liked it', 'Loved it']

function ReviewSheet({ movie, mine, onClose, onSaved, me }) {
  const [rating, setRating] = useState(mine?.rating || 0)
  const [body, setBody] = useState(mine?.body || '')
  const [spoiler, setSpoiler] = useState(!!mine?.spoiler)
  const [busy, setBusy] = useState(false)
  async function save() {
    if (!rating) { toast('Pick a rating first'); return }
    setBusy(true)
    try { await saveReview(movie.id, me, { rating, body, spoiler }); trackFeature('movie.review', { rating }); toast(mine ? 'Review updated' : 'Thanks for your review'); onSaved() } catch (e) { toast(e.message) }
    setBusy(false)
  }
  return (
    <div className="mv-sheet-back" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="mv-sheet" role="dialog" aria-modal="true" aria-label={`Rate ${movie.title}`}>
        <header><b>Rate {movie.title}</b><button type="button" className="mv-x" aria-label="Close" onClick={onClose}><DismissRegular /></button></header>
        <Stars value={rating} onPick={setRating} size={40} />
        <p className="mv-word">{WORDS[rating] || 'Tap a star'}</p>
        <label className="mv-field"><span>Your review (optional)</span>
          <textarea rows={4} maxLength={1000} value={body} placeholder="What did you think? Acting, story, the ending…" onChange={(e) => setBody(e.target.value)} />
        </label>
        <label className="mv-check"><input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} /> It gives away the story</label>
        <button type="button" className="ui-btn ui-btn--gold mv-save" disabled={busy || !rating} onClick={save}>{busy ? 'Saving…' : mine ? 'Update review' : 'Post review'}</button>
      </div>
    </div>
  )
}

/** /movies/:slug: one Nollywood film. */
export default function MovieDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [m, setM] = useState(undefined)
  const [me, setMe] = useState(null)
  const [cinemas, setCinemas] = useState([])
  const [sheet, setSheet] = useState(false)
  const [more, setMore] = useState(false)
  const [shown, setShown] = useState({}) // spoilers someone chose to read

  const load = useCallback(() => getMovie(slug).then(setM), [slug])
  useEffect(() => {
    load()
    supabase?.auth.getSession().then(({ data }) => setMe(data?.session?.user?.id || null))
    lagosCinemas().then(setCinemas)
  }, [load])

  if (m === undefined) return <div className="mvd"><div className="mvd-hero mv-skel" /></div>
  if (!m) return <EmptyState mark title="We couldn’t find this film" action={<Link to="/movies" className="ui-btn ui-btn--primary">See Nollywood films</Link>} />

  const out = isOut(m)
  const mine = m.reviews.find((r) => r.user_id === me)
  const cinema = m.release_type !== 'streaming'
  const share = () => { trackFeature('movie.share'); shareLink({ title: m.title, text: `${m.title}: ${statusLabel(m)}. On Wanda:`, url: `https://visitnaija.online/movies/${m.slug}` }) }
  const rate = () => {
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(`/movies/${m.slug}`)}`); return }
    if (!out) { toast(`You can rate it from ${releaseLabel(m)}`); return }
    setSheet(true)
  }
  const crew = [['Directed by', m.directors], ['Written by', m.writers], ['Produced by', m.producers]].filter(([, v]) => v.length)
  const facts = [m.studio && ['Studio', m.studio], m.distributor && ['Distributor', m.distributor], m.runtime_min && ['Runtime', `${Math.floor(m.runtime_min / 60)}h ${m.runtime_min % 60}m`], m.age_rating && ['Rated', m.age_rating]].filter(Boolean)
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Movie', name: m.title, image: m.poster ? `https://visitnaija.online${m.poster.startsWith('/') ? m.poster : `/${m.poster}`}` : undefined,
    dateCreated: m.release_date || undefined, genre: m.genres, description: m.synopsis || undefined,
    director: m.directors.map((name) => ({ '@type': 'Person', name })), actor: m.cast_list.map((c) => ({ '@type': 'Person', name: c.name })),
    ...(m.stats?.ratings ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: m.stats.average, bestRating: 5, ratingCount: m.stats.ratings } } : {}),
  }

  return (
    <article className="mvd">
      <SEO title={`${m.title} (${m.release_date?.slice(0, 4) || 'Nollywood'}): cast, release and reviews`} description={(m.synopsis || `${m.title}, starring ${m.cast_list.slice(0, 3).map((c) => c.name).join(', ')}. ${statusLabel(m)}.`).slice(0, 160)} image={m.poster} jsonLd={jsonLd} />

      <div className="mvd-hero">
        {m.poster && <img src={img(m.poster, 1280)} alt={m.title} fetchPriority="high" />}
        <span className="mvd-shade" />
        <button className="mvd-round mvd-back" aria-label="Back" onClick={() => goBack(navigate, '/movies')}><ArrowLeftRegular /></button>
        <button className="mvd-round mvd-share" aria-label="Share" onClick={share}><ShareRegular /></button>
        <div className="mvd-title">
          <p className="mvd-status">{statusLabel(m)}</p>
          <h1>{m.title}</h1>
          <p className="mvd-meta">{[m.release_date?.slice(0, 4), m.genres.join(', '), m.runtime_min && `${Math.floor(m.runtime_min / 60)}h ${m.runtime_min % 60}m`].filter(Boolean).join(' · ')}</p>
        </div>
      </div>

      <div className="mvd-body">
        <div className="mvd-scorebar">
          <Score stats={m.stats} out={out} big />
          {m.stats?.ratings > 0 && <span className="mvd-liked"><b>{m.stats.liked}%</b> liked it</span>}
          <button type="button" className="ui-btn ui-btn--gold mvd-rate" onClick={rate}><StarRegular /> {mine ? 'Your rating' : 'Rate'}</button>
        </div>

        {m.tagline && <p className="mvd-tagline">{m.tagline}</p>}
        {m.synopsis && (
          <section>
            <h2>Story</h2>
            <p className={`mvd-text ${m.synopsis.length > 360 && !more ? 'clamp' : ''}`}>{m.synopsis}</p>
            {m.synopsis.length > 360 && <button className="mvd-link" onClick={() => setMore((v) => !v)}>{more ? 'Less' : 'More'}</button>}
          </section>
        )}

        {m.cast_list.length > 0 && (
          <section>
            <h2>Starring</h2>
            <div className="mvd-cast">
              {m.cast_list.map((c) => (
                <span key={c.name} className="mvd-person">
                  <i aria-hidden="true">{initials(c.name)}</i>
                  <b>{c.name}</b>
                  {c.role && <small>as {c.role}</small>}
                </span>
              ))}
            </div>
          </section>
        )}

        {(crew.length > 0 || facts.length > 0) && (
          <section>
            <h2>Behind the film</h2>
            <dl className="mvd-facts">
              {crew.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v.join(', ')}</dd></div>)}
              {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
              <div><dt>{m.release_type === 'streaming' ? 'Streaming from' : 'In cinemas from'}</dt><dd>{releaseLabel(m)}{m.release_type === 'streaming' && m.platform ? ` on ${m.platform}` : ''}</dd></div>
            </dl>
          </section>
        )}

        {(m.premiere || m.awards.length > 0) && (
          <section>
            <h2>Premiere and awards</h2>
            <ul className="mvd-list">
              {m.premiere && <li><CalendarLtrRegular aria-hidden="true" /><span>{m.premiere}</span></li>}
              {m.awards.map((a) => <li key={a}><TrophyRegular aria-hidden="true" /><span>{a}</span></li>)}
            </ul>
          </section>
        )}

        {m.trailer_url && (
          <section>
            <h2>Trailer</h2>
            <a className="mvd-trailer" href={m.trailer_url} target="_blank" rel="noopener noreferrer"><PlayRegular /> Watch the official trailer</a>
          </section>
        )}

        <section>
          <h2>Where to watch</h2>
          {m.release_type === 'streaming' && m.platform && (
            <a className="mvd-watch" href={m.platform_url || '#'} target="_blank" rel="noopener noreferrer">
              <span><b>{m.platform}</b><small>{out ? 'Streaming now' : `From ${releaseLabel(m)}`}</small></span><OpenRegular aria-hidden="true" />
            </a>
          )}
          {cinema && (
            <>
              <p className="mvd-note">{out ? 'In cinemas now.' : `In cinemas from ${releaseLabel(m)}.`} Showtimes change daily: check the cinema’s own site or app before you go.</p>
              <div className="mvd-cinemas">
                {cinemas.map((c) => (
                  <div key={c.id} className="mvd-cinema">
                    <Link to={`/explore/${c.id}`} className="mvd-cinema-who"><b>{c.name}</b><small><LocationRegular aria-hidden="true" /> {c.area || 'Lagos'}</small></Link>
                    {c.website && <a href={c.website} target="_blank" rel="noopener noreferrer" className="mvd-cinema-go" aria-label={`Showtimes at ${c.name}`}>Showtimes <ChevronRightRegular /></a>}
                  </div>
                ))}
              </div>
              {cinemas.length > 0 && <p className="mvd-fine">Cinemas in Lagos that show Nigerian releases. Whether this film is showing at a given cinema is up to the cinema.</p>}
            </>
          )}
        </section>

        <section>
          <div className="mvd-sec-head">
            <h2>Reviews {m.reviews.length > 0 && <small>{m.reviews.length}</small>}</h2>
            <button type="button" className="mvd-link" onClick={rate}>{mine ? 'Edit yours' : 'Write one'}</button>
          </div>
          {m.reviews.length === 0 ? (
            <p className="mvd-note">{out ? 'No reviews yet. Seen it? Be the first to say what you thought.' : `Reviews open on ${releaseLabel(m)}, when the film is out.`}</p>
          ) : (
            <ul className="mvd-reviews">
              {m.reviews.map((r) => {
                const name = r.profiles?.full_name || r.profiles?.username || 'Wanda member'
                const hidden = r.spoiler && !shown[r.id]
                return (
                  <li key={r.id}>
                    <div className="mvd-rev-head">
                      <Link to={`/profile/${r.user_id}`} className="mvd-rev-face">{isImageUrl(r.profiles?.avatar_url) ? <img src={img(r.profiles.avatar_url, 80)} alt="" /> : initials(name)}</Link>
                      <span><b>{name}</b><small>{ago(r.created_at)}</small></span>
                      <span className="mvd-rev-stars" aria-label={`${r.rating} out of 5`}>{[1, 2, 3, 4, 5].map((n) => (n <= r.rating ? <StarFilled key={n} /> : <StarRegular key={n} />))}</span>
                    </div>
                    {r.body && (hidden
                      ? <button type="button" className="mvd-spoiler" onClick={() => setShown((s) => ({ ...s, [r.id]: true }))}>This review gives away the story. Tap to read.</button>
                      : <p className="mvd-rev-body">{r.body}</p>)}
                    {r.user_id === me && <button type="button" className="mvd-link mvd-del" onClick={async () => { if (!window.confirm('Delete your review?')) return; try { await deleteReview(r.id); load() } catch (e) { toast(e.message) } }}><DeleteRegular /> Delete</button>}
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {m.source_urls.length > 0 && (
          <p className="mvd-sources">Details from {m.source_urls.map((u, i) => <span key={u}>{i > 0 && ', '}<a href={u} target="_blank" rel="noopener noreferrer">{host(u)}</a></span>)}. Ratings and reviews are from Wanda members.</p>
        )}
      </div>

      {sheet && <ReviewSheet movie={m} mine={mine} me={me} onClose={() => setSheet(false)} onSaved={() => { setSheet(false); load() }} />}
    </article>
  )
}
