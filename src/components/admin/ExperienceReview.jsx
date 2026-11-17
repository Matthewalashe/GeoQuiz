import { useCallback, useEffect, useState } from 'react'
import { experiencesToReview, reviewExperience, naira, durationLabel, categoryLabel } from '../../lib/experiences.js'
import { img } from '../../lib/imageOptimizer.js'

const FILTERS = [
  { id: 'pending', label: 'Waiting' },
  { id: 'published', label: 'Live' },
  { id: 'paused', label: 'Paused' },
  { id: 'rejected', label: 'Declined' },
]

/**
 * CMS → Experiences. Every new experience waits here. Check the photos are real, the price and
 * meeting point make sense, and the host is who they say; then approve, or decline with a reason.
 */
export default function ExperienceReview({ onToast }) {
  const [filter, setFilter] = useState('pending')
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState(null)

  const load = useCallback(() => { experiencesToReview().then(setRows).catch(() => setRows([])) }, [])
  useEffect(() => { load() }, [load])

  async function review(x, approve) {
    let note = ''
    if (!approve) {
      note = window.prompt(`What should ${x.title} change? The host sees this.`, x.review_note || '')
      if (note === null) return
    }
    setBusy(x.id)
    try { await reviewExperience(x.id, approve, note); onToast?.(approve ? `${x.title} is live` : `${x.title} declined`, 'success'); load() } catch (e) { onToast?.(e.message, 'error') }
    setBusy(null)
  }

  const shown = (rows || []).filter((x) => x.status === filter)
  const waiting = (rows || []).filter((x) => x.status === 'pending').length

  return (
    <div className="br">
      <p className="br-hint">Approve an experience only when the photos are the host’s own, the price and meeting point are clear, and you’d be happy to send a visitor there.</p>
      <div className="br-tabs" role="tablist">
        {FILTERS.map((f) => (
          <button key={f.id} role="tab" aria-selected={filter === f.id} className={filter === f.id ? 'on' : ''} onClick={() => setFilter(f.id)}>{f.label}{f.id === 'pending' && waiting > 0 ? ` (${waiting})` : ''}</button>
        ))}
      </div>
      {rows === null ? <p className="admin-empty">Loading…</p>
        : shown.length === 0 ? <p className="admin-empty">{filter === 'pending' ? 'Nothing waiting for review.' : 'Nothing here yet.'}</p>
          : (
            <div className="br-list">
              {shown.map((x) => (
                <article className="admin-card br-card" key={x.id}>
                  <header>
                    {x.photos[0] ? <img src={img(x.photos[0], 96)} alt="" /> : <span className="br-logo">{x.title[0]}</span>}
                    <div>
                      <b>{x.title}</b>
                      <small>{[categoryLabel(x.category), x.area, durationLabel(x.duration_min)].filter(Boolean).join(' · ')}</small>
                    </div>
                    <a href={`/experiences/${x.slug}`} target="_blank" rel="noreferrer" className="admin-btn">Open page</a>
                  </header>
                  <dl>
                    <div><dt>Price</dt><dd>{naira(x.price)} per person · up to {x.group_size} guests</dd></div>
                    <div><dt>Meet at</dt><dd>{x.meeting_point || 'Not given'}</dd></div>
                    <div><dt>Photos</dt><dd>{x.photos.length}</dd></div>
                    <div><dt>Host</dt><dd><a href={`/profile/${x.operator_id}`} target="_blank" rel="noreferrer">Open profile</a></dd></div>
                    {x.description && <div><dt>About</dt><dd>{x.description.slice(0, 400)}{x.description.length > 400 ? '…' : ''}</dd></div>}
                    {x.review_note && <div><dt>Note to host</dt><dd>{x.review_note}</dd></div>}
                  </dl>
                  <footer>
                    {x.status !== 'published' && <button type="button" className="admin-btn admin-btn-primary" disabled={busy === x.id} onClick={() => review(x, true)}>Approve</button>}
                    {x.status !== 'rejected' && <button type="button" className="admin-btn" disabled={busy === x.id} onClick={() => review(x, false)}>{x.status === 'pending' ? 'Decline' : 'Take down'}</button>}
                  </footer>
                </article>
              ))}
            </div>
          )}
    </div>
  )
}
