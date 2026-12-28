import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CameraRegular, StarFilled, StarRegular, DismissRegular, CheckmarkCircleFilled, EditRegular } from '@fluentui/react-icons'
import { getMoments, saveReview, deleteReview, addPhoto, deletePhoto } from '../lib/eventMoments.js'
import { checkPostImage } from '../lib/sellerPosts.js'
import { img } from '../lib/imageOptimizer.js'
import { toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'
import { faceColour, faceInk } from '../lib/faceColour.js'
import { FullscreenViewer } from './PhotoGallery.jsx'
import './moments-ugc.css'

const EVENT_API = { get: getMoments, saveReview, deleteReview, addPhoto, deletePhoto }

const hasPic = (src) => src && /^(https?:)?\//.test(src)
function Face({ src, name }) {
  return (
    <span className="em-av" style={hasPic(src) ? undefined : { background: faceColour(name), color: faceInk(name) }}>
      {hasPic(src) ? <img src={img(src, 96)} alt="" loading="lazy" /> : (name || '?').charAt(0).toUpperCase()}
    </span>
  )
}
const Stars = ({ n, size = 16 }) => (
  <span className="em-stars" aria-label={`${n} out of 5`}>{[1, 2, 3, 4, 5].map((i) => (i <= n ? <StarFilled key={i} fontSize={size} /> : <StarRegular key={i} fontSize={size} />))}</span>
)
const when = (t) => new Date(t).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })

/**
 * Photos and reviews from the people who were there. Shows once the event has started; the morning after,
 * everyone who was going is asked to add theirs (the link opens #moments). Places use it too
 * (kind="place", api from placeReviews.js; `event` is then the place).
 */
export default function EventMoments({ event, me, onOpen, kind = 'event', api = EVENT_API }) {
  const [m, setM] = useState(undefined)
  const [form, setForm] = useState(false)
  const [rating, setRating] = useState(0)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [at, setAt] = useState(null)
  const file = useRef(null)
  const box = useRef(null)
  const signIn = `/auth?redirect=${encodeURIComponent(`${window.location.pathname}#moments`)}`

  const load = useCallback(() => api.get(event.id).then(setM).catch(() => setM(null)), [event.id, api])
  useEffect(() => { load() }, [load])
  useEffect(() => { onOpen?.(!!m?.open) }, [m, onOpen])
  // arriving from "How was it?": bring this section into view once it has loaded
  useEffect(() => {
    if (m && window.location.hash === '#moments') setTimeout(() => box.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
  }, [m])

  if (!m) return null
  const mine = m.reviews.find((r) => r.mine)
  const reviews = m.reviews
  const photos = m.photos

  function openForm() {
    setRating(mine?.rating || 0)
    setBody(mine?.body || '')
    setForm(true)
  }
  async function submit(e) {
    e.preventDefault()
    if (!rating || busy) return
    setBusy(true)
    try {
      const xp = await api.saveReview(event.id, rating, body.trim())
      trackFeature(`${kind}.review`, { [kind]: event.slug || event.id })
      toast(xp ? `Thanks for your review. +${xp} XP` : 'Review saved')
      setForm(false)
      load()
    } catch (err) { toast(err.message) } finally { setBusy(false) }
  }
  async function removeReview() {
    if (!window.confirm('Delete your review?')) return
    try { await api.deleteReview(event.id, me); setForm(false); load() } catch (err) { toast(err.message) }
  }
  async function pick(e) {
    const list = [...(e.target.files || [])].slice(0, 10)
    e.target.value = ''
    if (!list.length) return
    let xp = 0, added = 0
    setUploading(list.length)
    for (const f of list) {
      const bad = await checkPostImage(f)
      if (bad) { toast(bad); setUploading((n) => n - 1); continue }
      try { xp += await api.addPhoto(event.id, me, f); added++ } catch (err) { toast(err.message); setUploading(0); break }
      setUploading((n) => n - 1)
    }
    setUploading(0)
    if (added) {
      trackFeature(`${kind}.photos`, { [kind]: event.slug || event.id, count: added })
      toast(xp ? `${added === 1 ? 'Photo' : `${added} photos`} added. +${xp} XP` : `${added === 1 ? 'Photo' : `${added} photos`} added`)
      load()
    }
  }
  async function removePhoto(id) {
    if (!window.confirm('Delete this photo?')) return
    try { await api.deletePhoto(id); load() } catch (err) { toast(err.message) }
  }

  // nothing yet and nobody can add (an upcoming event): stay out of the way
  if (!m.open && !reviews.length && !photos.length) return null

  return (
    <section className={kind === 'place' ? 'pl-sec em' : 'ed-sec em'} id="moments" ref={box}>
      <div className="em-head">
        {kind === 'place' ? <h3>Photos and reviews</h3> : <h2>Photos and reviews</h2>}
        {m.count > 0 && <span className="em-avg"><StarFilled /> <b>{Number(m.rating).toFixed(1)}</b> · {m.count} {m.count === 1 ? 'review' : 'reviews'}</span>}
      </div>

      {m.open && (
        <div className="em-actions">
          {me ? (
            <>
              <button type="button" className="ui-btn ui-btn--primary" onClick={() => file.current?.click()} disabled={uploading > 0}>
                <CameraRegular /> {uploading ? `Adding ${uploading}…` : 'Add photos'}
              </button>
              <button type="button" className="ui-btn" onClick={openForm}>{mine ? <><EditRegular /> Edit your review</> : <><StarRegular /> Write a review</>}</button>
              <input ref={file} type="file" accept="image/*" multiple hidden onChange={pick} />
            </>
          ) : (
            <>
              <Link className="ui-btn ui-btn--primary" to={signIn}><CameraRegular /> Add photos</Link>
              <Link className="ui-btn" to={signIn}><StarRegular /> Write a review</Link>
            </>
          )}
        </div>
      )}

      {form && (
        <form className="em-form" onSubmit={submit}>
          <div className="em-pick" role="radiogroup" aria-label="Your rating">
            {[1, 2, 3, 4, 5].map((i) => (
              <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i} star${i > 1 ? 's' : ''}`} className={i <= rating ? 'on' : ''} onClick={() => setRating(i)}>
                {i <= rating ? <StarFilled /> : <StarRegular />}
              </button>
            ))}
          </div>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={600} rows={3} placeholder="What was it like?" aria-label="Your review" />
          <p className="em-rules">Keep it honest and kind. <Link to="/guidelines">Guidelines</Link></p>
          <div className="em-form-row">
            {mine && <button type="button" className="em-del" onClick={removeReview}>Delete</button>}
            <span />
            <button type="button" className="ui-btn" onClick={() => setForm(false)}>Cancel</button>
            <button type="submit" className="ui-btn ui-btn--primary" disabled={!rating || busy}>{busy ? 'Saving…' : 'Post'}</button>
          </div>
        </form>
      )}

      {photos.length > 0 ? (
        <div className="em-grid">
          {photos.slice(0, 12).map((p, i) => (
            <div key={p.id} className="em-photo">
              <button type="button" onClick={() => setAt(i)} aria-label={`Photo by ${p.name}`}><img src={img(p.url, 480)} alt="" loading="lazy" /></button>
              {p.mine && <button type="button" className="em-x" aria-label="Delete your photo" onClick={() => removePhoto(p.id)}><DismissRegular /></button>}
              {i === 11 && photos.length > 12 && <button type="button" className="em-more" onClick={() => setAt(11)}>+{photos.length - 12}</button>}
            </div>
          ))}
        </div>
      ) : m.open && !reviews.length && <p className="em-empty">{kind === 'place' ? 'No photos yet. Been here?' : 'No photos yet. Were you there?'}</p>}

      {reviews.length > 0 && (
        <ul className="em-reviews">
          {reviews.map((r) => (
            <li key={r.user_id} className="em-review">
              <Face src={r.avatar_url} name={r.name} />
              <div>
                <p className="em-who">
                  {r.username ? <Link to={`/u/${r.username}`}>{r.name}</Link> : <b>{r.name}</b>}
                  {r.went && <span className="em-went"><CheckmarkCircleFilled /> Went</span>}
                  <small>{when(r.at)}</small>
                </p>
                <Stars n={r.rating} />
                {r.body && <p className="em-body">{r.body}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {at !== null && <FullscreenViewer images={photos.map((p) => img(p.url, 1600))} startIndex={at} onClose={() => setAt(null)} />}
    </section>
  )
}
