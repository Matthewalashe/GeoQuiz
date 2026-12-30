import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeftRegular, ShareRegular, StarFilled, StarRegular, TrophyFilled, LocationRegular, OpenRegular,
  DismissRegular, DeleteRegular, CommentRegular, ChevronRightRegular, PlayFilled, VideoClipRegular, CalendarLtrRegular,
  AlertRegular, AlertOnRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { getMovie, lagosCinemas, saveReview, deleteReview, isOut, releaseLabel, releaseYear, statusLabel, peopleFor, personSlug, initials, personPhoto, platformLogo, cinemaChains } from '../lib/movies.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { shareLink, toast } from '../lib/share.js'
import { goBack } from '../lib/nav.js'
import { trackFeature } from '../lib/analytics.js'
import { EmptyState } from './ui/index.jsx'
import PlaceTile from './PlaceTile.jsx'
import SEO from './SEO.jsx'
import SourceNote from './SourceNote.jsx'
import TrailerPlayer from './TrailerPlayer.jsx'
import './movies.css'

const ago = (d) => {
  const s = (Date.now() - new Date(d)) / 1000
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m`
  if (s < 86400) return `${Math.round(s / 3600)}h`
  if (s < 604800) return `${Math.round(s / 86400)}d`
  return new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
}
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, '') } catch { return u } }

/** A ring that fills to a share, with the number in the middle (like a Tomatometer). */
function Ring({ value, max, label, children, tone = 'gold' }) {
  const r = 26, c = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, value / max))
  return (
    <div className="mvd-ring">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r={r} className="mvd-ring-track" />
        <circle cx="32" cy="32" r={r} className={`mvd-ring-fill mvd-ring-fill--${tone}`} strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <span className="mvd-ring-num">{children}</span>
      <small>{label}</small>
    </div>
  )
}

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

function ReviewSheet({ movie, mine, onClose, onSaved, me, write = false }) {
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
          <textarea rows={4} maxLength={1000} autoFocus={write} value={body} placeholder="What did you think? Acting, story, the ending…" onChange={(e) => setBody(e.target.value)} />
        </label>
        <label className="mv-check"><input type="checkbox" checked={spoiler} onChange={(e) => setSpoiler(e.target.checked)} /> It gives away the story</label>
        <button type="button" className="ui-btn ui-btn--gold mv-save" disabled={busy || !rating} onClick={save}>{busy ? 'Saving…' : mine ? 'Update review' : 'Post review'}</button>
      </div>
    </div>
  )
}

/** A face: their photo when we have a free one, else their initials on gold. */
export function Face({ person, name, className = '' }) {
  return person?.photo
    ? <img className={className} src={personPhoto(person.photo)} alt="" loading="lazy" />
    : <span className={`${className} mvd-mono`} aria-hidden="true">{initials(name)}</span>
}

const youtubeId = (u) => String(u || '').match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/)?.[1] || null

/** The trailer on the page: its still with a gold play button, then the video itself. */
function Trailer({ url, title, play, onPlay, label = 'Watch the trailer', film = false, actions, children }) {
  const id = youtubeId(url)
  if (!id) return <a className="mvd-cta mvd-cta--line" href={url} target="_blank" rel="noopener noreferrer"><PlayFilled /> {label}</a>
  return (
    <div className={`mvd-trailer ${film ? 'mvd-trailer--film' : ''}`}>
      {play
        ? <TrailerPlayer id={id} title={title} film={film} actions={actions}>{children}</TrailerPlayer>
        : (
          <button type="button" onClick={onPlay} aria-label={`${label}: ${title}`}>
            <img src={`https://i.ytimg.com/vi/${id}/${film ? 'maxresdefault' : 'hqdefault'}.jpg`} alt="" loading="lazy" />
            <span className="mvd-trailer-play" aria-hidden="true"><PlayFilled /></span>
            <span className="mvd-trailer-cap"><b>{label}</b><small>{title}</small></span>
          </button>
        )}
    </div>
  )
}

/** "Director · Writers · Stars", the quick credits under the title. */
function Credit({ label, names }) {
  if (!names.length) return null
  return (
    <div className="mvd-credit">
      <dt>{label}</dt>
      <dd>{names.map((n, i) => <span key={n}>{i > 0 && <i aria-hidden="true"> · </i>}<Link to={`/movies/people/${personSlug(n)}`}>{n.replace(/\s*\(.*?\)\s*$/, '')}</Link></span>)}</dd>
    </div>
  )
}

/** /movies/:slug: one Nollywood film. */
export default function MovieDetail() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [m, setM] = useState(undefined)
  const [wide, setWide] = useState(null) // landscape artwork (free films use the maker's own), known once it loads
  const [me, setMe] = useState(undefined) // undefined while we check who's signed in
  const [people, setPeople] = useState({})
  const [cinemas, setCinemas] = useState([])
  const [sheet, setSheet] = useState(false)
  const [more, setMore] = useState(false)
  const [play, setPlay] = useState(false)
  const [watching, setWatching] = useState(false)
  const [shown, setShown] = useState({}) // spoilers someone chose to read
  const [reminded, setReminded] = useState(false) // asked for a note on release day
  const [reminding, setReminding] = useState(false)

  const load = useCallback(() => getMovie(slug).then((row) => {
    setM(row)
    if (row) peopleFor([...row.cast_list.map((c) => c.name), ...row.directors, ...row.writers, ...row.producers]).then(setPeople)
  }), [slug])
  useEffect(() => {
    load()
    supabase?.auth.getSession().then(({ data }) => {
      const id = data?.session?.user?.id || null
      setMe(id)
      // back from signing in to watch: start the film
      if (id && new URLSearchParams(window.location.search).get('watch') === '1') {
        window.history.replaceState(window.history.state, '', window.location.pathname) // once, not on every reload
        setWatching(true)
        setTimeout(() => document.getElementById('film')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 400)
      }
    })
    lagosCinemas().then(setCinemas)
  }, [load])
  useEffect(() => {
    if (!me || !supabase) return
    supabase.from('movie_reminders').select('movie_slug').eq('user_id', me).eq('movie_slug', slug).maybeSingle()
      .then(({ data }) => setReminded(!!data), () => {})
  }, [me, slug])

  if (m === undefined) return <div className="mvd"><div className="mvd-top mv-skel" /></div>
  if (!m) return <EmptyState noIndex mark title="We couldn’t find this film" action={<Link to="/movies" className="ui-btn ui-btn--primary">See Nollywood films</Link>} />

  const out = isOut(m)
  const mine = m.reviews.find((r) => r.user_id === me)
  const cinema = m.release_type !== 'streaming'
  const focus = m.focus ? { objectPosition: m.focus } : undefined
  const share = () => { trackFeature('movie.share'); shareLink({ title: m.title, text: `${m.title}: ${statusLabel(m)}. On Wanda:`, url: `https://visitnaija.online/movies/${m.slug}` }) }
  const reviewSheet = <ReviewSheet movie={m} mine={mine} me={me} write={sheet === 'write'} onClose={() => setSheet(false)} onSaved={() => { setSheet(false); load() }} />
  const rate = (write = false) => {
    if (me === undefined) return // still checking
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(`/movies/${m.slug}`)}`); return }
    if (!out) { toast(`You can rate it from ${releaseLabel(m)}`); return }
    setSheet(write ? 'write' : true)
  }
  const remind = async () => {
    if (me === undefined || reminding) return
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(`/movies/${m.slug}`)}`); return }
    setReminding(true)
    const q = reminded
      ? supabase.from('movie_reminders').delete().eq('user_id', me).eq('movie_slug', m.slug)
      : supabase.from('movie_reminders').upsert({ user_id: me, movie_slug: m.slug }, { onConflict: 'user_id,movie_slug', ignoreDuplicates: true })
    const { error } = await q
    setReminding(false)
    if (error) { toast('Please try again in a moment.'); return }
    if (!reminded) trackFeature('movie.remind')
    setReminded(!reminded)
    toast(reminded ? 'Reminder off' : m.release_date ? `We’ll remind you on ${releaseLabel(m, { year: undefined })}` : 'We’ll remind you when it’s out')
  }
  const person = (n) => people[personSlug(n)]
  // one card per person behind the film, with every job they did
  const bare = (n) => n.replace(/\s*\(executive producer\)/i, '')
  const crewCards = [...new Set([...m.directors, ...m.writers, ...m.producers].map(bare))].map((name) => {
    const produced = m.producers.find((p) => bare(p) === name)
    return { name, jobs: [m.directors.includes(name) && 'Director', m.writers.includes(name) && 'Writer', produced && (/executive/i.test(produced) ? 'Executive producer' : 'Producer')].filter(Boolean) }
  })
  const runtime = m.runtime_min && `${Math.floor(m.runtime_min / 60)}h ${m.runtime_min % 60}m`
  const facts = [
    [m.watch_url ? 'Released' : m.release_type === 'streaming' ? `On ${m.platform || 'streaming'} from` : 'In cinemas from', releaseLabel(m)],
    ['Country of origin', 'Nigeria'],
    m.genres.length > 0 && [m.genres.length > 1 ? 'Genres' : 'Genre', m.genres.join(', ')],
    runtime && ['Runtime', runtime], m.age_rating && ['Rated', m.age_rating],
    m.studio && ['Production company', m.studio], m.distributor && ['Distributor', m.distributor],
  ].filter(Boolean)
  const watchFilm = () => {
    if (me === undefined) return // still checking
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(`/movies/${m.slug}?watch=1`)}`); return }
    setWatching(true); trackFeature('movie.watch'); document.getElementById('film')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }
  const watchTrailer = () => { setPlay(true); trackFeature('movie.trailer'); document.getElementById('trailer')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }
  const counts = [5, 4, 3, 2, 1].map((n) => [n, m.reviews.filter((r) => r.rating === n).length])
  const most = Math.max(1, ...counts.map(([, c]) => c))
  const credited = Object.values(people).filter((p) => p.photo && p.photo_credit)
  const jsonLd = {
    '@context': 'https://schema.org', '@type': 'Movie', name: m.title, image: m.poster ? `https://visitnaija.online${m.poster.startsWith('/') ? m.poster : `/${m.poster}`}` : undefined,
    dateCreated: m.release_date || undefined, genre: m.genres, description: m.synopsis || undefined,
    director: m.directors.map((name) => ({ '@type': 'Person', name })), actor: m.cast_list.map((c) => ({ '@type': 'Person', name: c.name })),
    ...(m.stats?.ratings ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: m.stats.average, bestRating: 5, ratingCount: m.stats.ratings } } : {}),
  }

  return (
    <article className="mvd">
      <SEO title={`${m.title} (${releaseYear(m) || 'Nollywood'}): cast, release and reviews`} description={(m.synopsis || `${m.title}, starring ${m.cast_list.slice(0, 3).map((c) => c.name).join(', ')}. ${statusLabel(m)}.`).slice(0, 160)} image={m.poster} jsonLd={jsonLd} />

      {/* the poster, full screen on a phone; on a computer, the poster beside the title on charcoal */}
      <section className="mvd-top">
        <button className="mvd-round mvd-back" aria-label="Back" onClick={() => goBack(navigate, '/movies')}><ArrowLeftRegular /></button>
        <button className="mvd-round mvd-share" aria-label="Share" onClick={share}><ShareRegular /></button>
        <div className={`mvd-top-in ${(wide ?? !!m.watch_url) ? 'is-wide' : ''}`}>
          <div className="mvd-poster">{m.poster ? <img src={img(m.poster, 900)} alt={`${m.title}`} fetchPriority="high" style={focus} onLoad={(e) => setWide(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight * 1.2)} /> : <span className="mv-poster-type"><small>First look soon</small><b>{m.title}</b></span>}</div>
          <div className="mvd-head">
            <span className="mvd-status">{statusLabel(m)}</span>
            <h1>{m.title}</h1>
            <p className="mvd-meta">{[releaseYear(m), m.genres.join(', '), runtime, m.age_rating].filter(Boolean).join(' · ')}</p>
            <dl className="mvd-credits">
              <Credit label={m.directors.length > 1 ? 'Directors' : 'Director'} names={m.directors} />
              <Credit label={m.writers.length > 1 ? 'Writers' : 'Writer'} names={m.writers} />
              <Credit label="Stars" names={m.cast_list.slice(0, 3).map((c) => c.name)} />
            </dl>
            <div className="mvd-meters">
              {m.stats?.ratings ? (
                <>
                  <Ring value={m.stats.average} max={5} label={`${m.stats.ratings} ${m.stats.ratings === 1 ? 'rating' : 'ratings'}`}><StarFilled aria-hidden="true" />{Number(m.stats.average).toFixed(1)}</Ring>
                  <Ring value={m.stats.liked} max={100} label="liked it" tone={m.stats.liked >= 60 ? 'green' : 'red'}>{m.stats.liked}%</Ring>
                </>
              ) : (
                <div className="mvd-unrated"><StarRegular aria-hidden="true" /><span><b>{out ? 'Not rated yet' : `Out ${releaseLabel(m, { year: undefined })}`}</b><small>{out ? 'Seen it? Be the first.' : 'Ratings open on release day'}</small></span></div>
              )}
            </div>
            <div className="mvd-ctas">
              {m.watch_url && <button type="button" className="mvd-cta mvd-cta--gold" onClick={watchFilm}><PlayFilled /> Watch free</button>}
              {!out && !m.watch_url
                ? <button type="button" className={`mvd-cta ${reminded ? '' : 'mvd-cta--gold'}`} aria-pressed={reminded} disabled={reminding} onClick={remind}>{reminded ? <AlertOnRegular /> : <AlertRegular />} {reminded ? 'Reminder set' : 'Remind me'}</button>
                : <button type="button" className={`mvd-cta ${m.watch_url ? '' : 'mvd-cta--gold'}`} onClick={() => rate()}><StarRegular /> {mine ? 'Your rating' : 'Rate'}</button>}
              {m.trailer_url && (youtubeId(m.trailer_url)
                ? <button type="button" className="mvd-cta" onClick={watchTrailer}><PlayFilled /> Trailer</button>
                : <a className="mvd-cta" href={m.trailer_url} target="_blank" rel="noopener noreferrer"><PlayFilled /> Trailer</a>)}
              {!m.watch_url && <a className="mvd-cta" href="#watch"><VideoClipRegular /> Where to watch</a>}
            </div>
          </div>
        </div>
      </section>

      <div className="mvd-body">
        {(m.tagline || m.synopsis) && (
          <section className="mvd-story">
            {m.tagline && <p className="mvd-tagline">{m.tagline}</p>}
            {m.synopsis && <p className={`mvd-text ${m.synopsis.length > 360 && !more ? 'clamp' : ''}`}>{m.synopsis}</p>}
            {m.synopsis?.length > 360 && <button className="mvd-link" onClick={() => setMore((v) => !v)}>{more ? 'Less' : 'More'}</button>}
          </section>
        )}

        {m.watch_url && (
          <section id="film">
            <h2>Watch the film</h2>
            <Trailer url={m.watch_url} title={m.title} label="Watch the film" film play={watching} onPlay={watchFilm}
              actions={(<>
                <button type="button" className="tp-btn" aria-label={mine ? `Your rating: ${mine.rating} of 5` : 'Rate'} onClick={() => rate()}>{mine ? <StarFilled className="tp-gold" /> : <StarRegular />}</button>
                <button type="button" className="tp-btn" aria-label="Comment" onClick={() => rate(true)}><CommentRegular /></button>
              </>)}>
              {sheet && watching && reviewSheet}
            </Trailer>
          </section>
        )}

        {m.trailer_url && (
          <section id="trailer">
            <h2>Trailer</h2>
            <Trailer url={m.trailer_url} title={m.title} play={play} onPlay={() => { setPlay(true); trackFeature('movie.trailer') }} />
          </section>
        )}

        {m.cast_list.length > 0 && (
          <section>
            <h2>Starring <small>{m.cast_list.length}</small></h2>
            <div className="mvd-cast">
              {m.cast_list.map((c) => (
                <Link key={c.name} to={`/movies/people/${personSlug(c.name)}`} className="mvd-actor">
                  <Face person={person(c.name)} name={c.name} className="mvd-actor-img" />
                  <b>{c.name}</b>
                  {c.role && <small>as {c.role}</small>}
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* wide screens: who made it and the facts sit in a column beside the story */}
        <aside className="mvd-side">
        {crewCards.length > 0 && (
          <section>
            <h2>Made by</h2>
            <div className="mvd-crew">
              {crewCards.map((c) => (
                <Link key={c.name} to={`/movies/people/${personSlug(c.name)}`} className="mvd-crewcard">
                  <Face person={person(c.name)} name={c.name} className="mvd-crew-img" />
                  <span><b>{c.name}</b><small>{c.jobs.join(', ')}</small></span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2>Details</h2>
          <dl className="mvd-details">
            {facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </section>

        {(m.premiere || m.awards.length > 0) && (
          <section className="mvd-honours">
            {m.premiere && <div className="mvd-honour"><CalendarLtrRegular aria-hidden="true" /><span><small>Premiere</small><b>{m.premiere}</b></span></div>}
            {m.awards.map((a) => <div key={a} className="mvd-honour mvd-honour--award"><TrophyFilled aria-hidden="true" /><span><small>Award</small><b>{a}</b></span></div>)}
          </section>
        )}
        </aside>

        <section id="watch">
          <h2>Where to watch</h2>
          {m.watch_url && (
            <button type="button" className="mvd-stream" onClick={watchFilm}>
              <span className="mvd-stream-logo mvd-stream-logo--wanda"><PlayFilled /></span>
              <span><b>Free on Wanda</b><small>Watch the full film</small></span>
              <ChevronRightRegular aria-hidden="true" />
            </button>
          )}
          {!m.watch_url && m.release_type !== 'cinema' && m.platform && (
            <a className="mvd-stream" href={m.platform_url || '#'} target="_blank" rel="noopener noreferrer">
              <span className={`mvd-stream-logo ${platformLogo(m.platform) ? 'mvd-stream-logo--img' : ''}`}>{platformLogo(m.platform) ? <img src={platformLogo(m.platform)} alt={m.platform} /> : m.platform}</span>
              <span><b>{out ? `Streaming now on ${m.platform}` : `On ${m.platform} from ${releaseLabel(m)}`}</b><small>Open {m.platform}</small></span>
              <OpenRegular aria-hidden="true" />
            </a>
          )}
          {cinema && (
            <>
              <p className="mvd-note">{out ? 'In cinemas now.' : `In cinemas from ${releaseLabel(m)}.`} Tap a cinema for today’s showtimes.</p>
              <div className="mvd-chains">
                {cinemaChains(cinemas).map((g) => (
                  <div key={g.key} className="mvd-chain">
                    <div className="mvd-chain-head">
                      <span className="mvd-chain-logo"><PlaceTile category="cinema" size="sm" />{g.logo && <img src={img(g.logo, 160)} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />}</span>
                      <span className="mvd-chain-name"><b>{g.name}</b><small>{g.branches.length} {g.branches.length === 1 ? 'location' : 'locations'}</small></span>
                      {g.website && <a href={g.website} target="_blank" rel="noopener noreferrer" className="mvd-cinema-go">Showtimes <ChevronRightRegular /></a>}
                    </div>
                    <ul className="mvd-branches">
                      {g.branches.map((b) => (
                        <li key={b.id}><Link to={`/explore/${b.id}`}><LocationRegular aria-hidden="true" /><span><b>{b.label}</b>{b.area && b.area !== b.label && <small>{b.area}</small>}</span><ChevronRightRegular aria-hidden="true" /></Link></li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              {cinemas.length > 0 && <p className="mvd-fine">Cinemas in Lagos that show Nigerian releases.</p>}
            </>
          )}
        </section>

        <section>
          <div className="mvd-sec-head">
            <h2>Reviews {m.reviews.length > 0 && <small>{m.reviews.length}</small>}</h2>
            <button type="button" className="mvd-link" onClick={() => rate()}>{mine ? 'Edit yours' : 'Write one'}</button>
          </div>
          {m.reviews.length > 0 && (
            <div className="mvd-bars" aria-label="How people rated it">
              {counts.map(([n, c]) => (
                <div key={n} className="mvd-bar"><span>{n}<StarFilled aria-hidden="true" /></span><i><em style={{ width: `${(c / most) * 100}%` }} /></i><small>{c}</small></div>
              ))}
            </div>
          )}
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

        <SourceNote label="Sources and photo credits">
          {m.source_urls.length > 0 && <p>Details from {m.source_urls.map((u, i) => <span key={u}>{i > 0 && ', '}<a href={u} target="_blank" rel="noopener noreferrer">{host(u)}</a></span>)}. Ratings and reviews are from Wanda members.</p>}
          {credited.length > 0 && <p>Photos: {credited.map((p, i) => <span key={p.slug}>{i > 0 && '; '}{p.name} by <a href={p.photo_source} target="_blank" rel="noopener noreferrer">{p.photo_credit.replace(/, via Wikimedia Commons$/, '')}</a></span>)}, via Wikimedia Commons.</p>}
        </SourceNote>
      </div>

      {sheet && !watching && reviewSheet}
    </article>
  )
}
