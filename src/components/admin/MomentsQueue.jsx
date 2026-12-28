import { useCallback, useEffect, useState } from 'react'
import { StarFilled, StarRegular, CheckmarkRegular, DeleteRegular, OpenRegular } from '@fluentui/react-icons'
import { supabase } from '../../lib/supabase.js'
import './UsageAnalytics.css'
import './moments.css'

const when = (t) => (t ? new Date(t).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' }) : '')
const missing = (e) => /event_moments_queue|event_moment_moderate|PGRST202|42883|does not exist/i.test(`${e?.code} ${e?.message}`)

/**
 * CMS → Photos and reviews: what people add to events and places, newest first. "Looks fine" takes it off the list
 * for every admin and moderator; Remove deletes it and tells the person. Edited reviews come back.
 */
export default function MomentsQueue() {
  const [kind, setKind] = useState('photos')
  const [checked, setChecked] = useState(false)
  const [data, setData] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(null)

  const load = useCallback(() => {
    setData(null)
    supabase.rpc('event_moments_queue', { p_kind: kind, p_checked: checked, p_limit: 120 }).then(({ data: d, error }) => {
      if (error) setErr(missing(error) ? 'Run supabase/update-2026-12-28b-moments-queue.sql in Supabase first.' : error.message)
      else { setErr(null); setData(d) }
    })
  }, [kind, checked])
  useEffect(() => { load() }, [load])

  async function act(item, ok) {
    if (!ok && !window.confirm(`Remove this ${kind === 'photos' ? 'photo' : 'review'}? ${item.name} gets a notice that it was taken down.`)) return
    setBusy(item.id)
    const { data: r, error } = await supabase.rpc('event_moment_moderate', { p_kind: kind, p_id: item.id, p_ok: ok })
    setBusy(null)
    if (error) { setErr(error.message); return }
    if (!r?.success && r?.reason !== 'gone') { setErr('That didn’t save. Try again.'); return }
    // off this list either way (a "gone" item was already removed by its owner)
    setData((d) => ({ ...d, waiting: Math.max(0, (d.waiting || 0) - (checked ? 0 : 1)), items: d.items.filter((x) => x.id !== item.id) }))
  }
  async function allFine() {
    const items = data?.items || []
    if (!items.length || !window.confirm(`Mark all ${items.length} ${kind} on this page as fine?`)) return
    for (const it of items) {
      setBusy(it.id)
      const { error } = await supabase.rpc('event_moment_moderate', { p_kind: kind, p_id: it.id, p_ok: true })
      if (error) { setErr(error.message); break }
    }
    setBusy(null)
    load()
  }

  const photosWaiting = kind === 'photos' ? data?.waiting : data?.photos_waiting
  const reviewsWaiting = kind === 'reviews' ? data?.waiting : data?.reviews_waiting
  const items = data?.items || []

  const who = (it) => (
    <span className="mq-who">
      {it.username ? <a href={`/u/${it.username}`} target="_blank" rel="noopener noreferrer">{it.name}</a> : <b>{it.name}</b>}
      {it.went && <span className="mq-went">Went</span>}
      <small>{when(it.at)}</small>
    </span>
  )
  const eventLink = (it) => <a className="mq-event" href={it.link || `/pass/${it.event_path}#moments`} target="_blank" rel="noopener noreferrer">{it.where || it.event_title} <OpenRegular /></a>
  const buttons = (it) => (
    <div className="mq-act">
      {!checked && <button className="qv-ok" disabled={busy === it.id} onClick={() => act(it, true)}><CheckmarkRegular /> Looks fine</button>}
      <button className="mq-remove" disabled={busy === it.id} onClick={() => act(it, false)}><DeleteRegular /> Remove</button>
    </div>
  )

  return (
    <div className="ua">
      <header className="ua-head">
        <div><h2>Photos and reviews</h2><p>What people add to events and places, newest first. Looks fine clears it for everyone. Remove deletes it and tells the person.</p></div>
        {!checked && items.length > 1 && <div className="qv-act"><button className="qv-ok" disabled={!!busy} onClick={allFine}>All {items.length} look fine</button></div>}
      </header>

      <div className="mq-tabs">
        <div className="mq-seg" role="tablist" aria-label="What to check">
          <button role="tab" aria-selected={kind === 'photos'} className={kind === 'photos' ? 'on' : ''} onClick={() => setKind('photos')}>Photos{photosWaiting ? <i>{photosWaiting}</i> : null}</button>
          <button role="tab" aria-selected={kind === 'reviews'} className={kind === 'reviews' ? 'on' : ''} onClick={() => setKind('reviews')}>Reviews{reviewsWaiting ? <i>{reviewsWaiting}</i> : null}</button>
        </div>
        <div className="mq-seg mq-seg--small" role="tablist" aria-label="Which ones">
          <button role="tab" aria-selected={!checked} className={!checked ? 'on' : ''} onClick={() => setChecked(false)}>To check</button>
          <button role="tab" aria-selected={checked} className={checked ? 'on' : ''} onClick={() => setChecked(true)}>Checked</button>
        </div>
      </div>

      {err && <p className="ua-err">{err}</p>}
      {!data && !err && <p className="ua-empty">Loading…</p>}
      {data && !items.length && <p className="ua-empty">{checked ? 'Nothing checked yet.' : `All clear. No ${kind} waiting.`}</p>}

      {data && kind === 'photos' && items.length > 0 && (
        <div className="mq-photos">
          {items.map((it) => (
            <div key={it.id} className="mq-photo">
              <a href={it.url} target="_blank" rel="noopener noreferrer" className="mq-img"><img src={it.url} alt="" loading="lazy" /></a>
              <div className="mq-meta">
                {who(it)}
                {eventLink(it)}
                {it.caption && <p className="mq-body">{it.caption}</p>}
              </div>
              {buttons(it)}
            </div>
          ))}
        </div>
      )}

      {data && kind === 'reviews' && items.length > 0 && (
        <div className="mq-reviews">
          {items.map((it) => (
            <div key={it.id} className="mq-review">
              <div className="mq-meta">
                {who(it)}
                {eventLink(it)}
                <span className="mq-stars" aria-label={`${it.rating} out of 5`}>{[1, 2, 3, 4, 5].map((i) => (i <= it.rating ? <StarFilled key={i} /> : <StarRegular key={i} />))}</span>
                {it.body ? <p className="mq-body">{it.body}</p> : <p className="mq-body mq-quiet">Stars only</p>}
              </div>
              {buttons(it)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
