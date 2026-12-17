/**
 * Two sections for a place page: Getaways (its festivals, seasons and shows, plus Wanda events held
 * there) and Reviews (stars and comments from Wanda members).
 */
import { useEffect, useState, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { StarFilled, StarRegular, DismissRegular, CalendarRegular, DeleteRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { getawaysFor, untilLabel, rangeLabel } from '../lib/getaways.js'
import { placeReviews, savePlaceReview, deletePlaceReview } from '../lib/placeReviews.js'
import { haversineKm } from '../lib/places.js'
import { img } from '../lib/imageOptimizer.js'
import { toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'
import { timeAgo } from '../lib/sellerPosts.js'
import './movies.css'
import './place-extras.css'
import { isLearning, eventStatus } from '../lib/events.js'

/** Upcoming Wanda events at this place: same venue name, or a pin within about 300 m. */
async function eventsAt(place) {
  if (!supabase) return []
  const today = new Date().toISOString().slice(0, 10)
  const { data } = await supabase.from('events').select('id, slug, title, category, start_date, end_date, start_time, end_time, image_url, venue_name, lat, lng, status, visibility')
    .eq('status', 'published').gte('start_date', today).order('start_date').limit(300)
  const name = String(place.name || '').toLowerCase().replace(/\s*\(.*?\)\s*/g, ' ').trim()
  const lat = Number(place.lat), lng = Number(place.lng)
  return (data || []).filter((e) => e.visibility !== 'private' && !isLearning(e) && !eventStatus(e, Date.now()).ended).filter((e) => {
    const v = String(e.venue_name || '').toLowerCase()
    if (name.length > 4 && v.includes(name)) return true
    return Number.isFinite(lat) && lat && e.lat && e.lng && haversineKm(lat, lng, Number(e.lat), Number(e.lng)) < 0.3
  }).slice(0, 6)
}

const shortDate = (d) => new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })

export function PlaceGetaways({ place }) {
  const [events, setEvents] = useState([])
  const getaways = getawaysFor(place.id)
  useEffect(() => {
    let live = true
    eventsAt(place).then((l) => { if (live) setEvents(l) }).catch(() => {})
    return () => { live = false }
  }, [place])
  if (!getaways.length && !events.length) return null
  return (
    <section className="pl-sec px-getaways" aria-label="Getaways">
      <div className="px-head">
        <h3>Getaways</h3>
        <Link to="/getaways" className="px-more">All getaways <ChevronRightRegular /></Link>
      </div>
      <ul>
        {events.map((e) => (
          <li key={e.id}>
            <Link to={`/pass/${e.slug || e.id}`} className="px-card">
              <span className="px-date" aria-hidden="true"><b>{new Date(e.start_date).getDate()}</b><small>{new Date(e.start_date).toLocaleDateString('en-NG', { month: 'short' })}</small></span>
              <span className="px-text"><small className="px-tag">Event on Wanda</small><b>{e.title}</b><small>{shortDate(e.start_date)}{e.start_time ? ` · ${String(e.start_time).slice(0, 5)}` : ''}</small></span>
              {e.image_url && <img src={img(e.image_url, 160)} alt="" loading="lazy" />}
            </Link>
          </li>
        ))}
        {getaways.map((g) => (
          <li key={g.id}>
            <div className="px-card">
              <span className="px-date" aria-hidden="true">
                {g.next && g.kind !== 'weekly' && g.kind !== 'season'
                  ? <><b>{g.next.date.getDate()}</b><small>{g.next.date.toLocaleDateString('en-NG', { month: 'short' })}</small></>
                  : <CalendarRegular />}
              </span>
              <span className="px-text">
                <small className="px-tag">{g.kind === 'season' ? 'Best time to go' : g.kind === 'weekly' ? 'Every week' : g.kind === 'occasional' ? 'From time to time' : g.kind === 'countdown' ? 'Countdown' : 'Festival'}{g.next && g.kind !== 'weekly' ? ` · ${untilLabel(g.next)}` : ''}</small>
                <b>{g.title}</b>
                {g.next && <small>{rangeLabel(g, g.next)}</small>}
                <span className="px-note">{g.note}</span>
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Stars({ value, onPick, size = 36 }) {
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

const WORDS = ['', 'Not worth it', 'It was okay', 'Good', 'Really good', 'Loved it']

function ReviewSheet({ place, mine, me, onClose, onSaved }) {
  const [rating, setRating] = useState(mine?.rating || 0)
  const [body, setBody] = useState(mine?.body || '')
  const [busy, setBusy] = useState(false)
  async function save() {
    if (!rating) { toast('Pick a rating first'); return }
    setBusy(true)
    try { await savePlaceReview(place.id, me, { rating, body }); trackFeature('place.review', { rating }); toast(mine ? 'Review updated' : 'Thanks for your review'); onSaved() } catch (e) { toast(e.message) }
    setBusy(false)
  }
  return (
    <div className="mv-sheet-back" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="mv-sheet" role="dialog" aria-modal="true" aria-label={`Rate ${place.name}`}>
        <header><b>Rate {place.name}</b><button type="button" className="mv-x" aria-label="Close" onClick={onClose}><DismissRegular /></button></header>
        <Stars value={rating} onPick={setRating} size={40} />
        <p className="mv-word">{WORDS[rating] || 'Tap a star'}</p>
        <label className="mv-field"><span>Your comment (optional)</span>
          <textarea rows={4} maxLength={1000} value={body} placeholder="What was it like? Worth the trip, best time to go, tips for others…" onChange={(e) => setBody(e.target.value)} />
        </label>
        <button type="button" className="ui-btn ui-btn--gold mv-save" disabled={busy || !rating} onClick={save}>{busy ? 'Saving…' : mine ? 'Update review' : 'Post review'}</button>
      </div>
    </div>
  )
}

export function PlaceReviews({ place }) {
  const navigate = useNavigate()
  const [me, setMe] = useState(null)
  const [state, setState] = useState({ reviews: [], average: null, count: 0, loaded: false })
  const [open, setOpen] = useState(false)
  const load = useCallback(() => placeReviews(place.id).then((r) => setState({ ...r, loaded: true })), [place.id])
  useEffect(() => { load() }, [load])
  useEffect(() => { supabase?.auth.getSession().then(({ data }) => setMe(data?.session?.user?.id || null)) }, [])
  if (state.missing) return null
  const mine = state.reviews.find((r) => r.user_id === me)
  const rate = () => (me ? setOpen(true) : navigate(`/auth?redirect=${encodeURIComponent(`/explore/${place.id}`)}`))
  async function remove(id) {
    if (!window.confirm('Delete your review?')) return
    try { await deletePlaceReview(id); toast('Review deleted'); load() } catch (e) { toast(e.message) }
  }
  return (
    <section className="pl-sec px-reviews" aria-label="Ratings and reviews">
      <div className="px-head"><h3>Ratings and reviews</h3></div>
      <div className="px-summary">
        <div className="px-score">
          <b>{state.average != null ? state.average.toFixed(1) : '–'}</b>
          <span className="px-stars-row" aria-hidden="true">{[1, 2, 3, 4, 5].map((n) => (n <= Math.round(state.average || 0) ? <StarFilled key={n} /> : <StarRegular key={n} />))}</span>
          <small>{state.count ? `${state.count} ${state.count === 1 ? 'review' : 'reviews'}` : 'No reviews yet'}</small>
        </div>
        <button type="button" className="ui-btn ui-btn--primary" onClick={rate}>{mine ? 'Edit your review' : 'Rate this place'}</button>
      </div>
      {state.reviews.length > 0 && (
        <ul className="px-review-list">
          {state.reviews.slice(0, 20).map((r) => {
            const who = r.profiles?.full_name || r.profiles?.username || 'Wanda member'
            return (
              <li key={r.id} className="px-review">
                <div className="px-review-top">
                  <span className="px-avatar" aria-hidden="true">{r.profiles?.avatar_url ? <img src={img(r.profiles.avatar_url, 80)} alt="" /> : who.charAt(0).toUpperCase()}</span>
                  <span className="px-who"><b>{who}</b><small>{timeAgo(r.created_at)}</small></span>
                  <span className="px-review-stars" aria-label={`${r.rating} out of 5`}>{[1, 2, 3, 4, 5].map((n) => (n <= r.rating ? <StarFilled key={n} /> : <StarRegular key={n} />))}</span>
                  {r.user_id === me && <button type="button" className="px-del" aria-label="Delete your review" onClick={() => remove(r.id)}><DeleteRegular /></button>}
                </div>
                {r.body && <p>{r.body}</p>}
              </li>
            )
          })}
        </ul>
      )}
      {open && <ReviewSheet place={place} mine={mine} me={me} onClose={() => setOpen(false)} onSaved={() => { setOpen(false); load() }} />}
    </section>
  )
}
