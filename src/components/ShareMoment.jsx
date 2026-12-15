import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { DismissRegular, ShareRegular, ArrowDownloadRegular, SendRegular } from '@fluentui/react-icons'
import { draftFor, momentImage, momentFile, momentLink, takePending } from '../lib/moments.js'
import { createPost, uploadPostImage } from '../lib/sellerPosts.js'
import { shareLink, toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'
import './shareMoment.css'

/** One sheet for the whole app: listens for celebrate() and offers a picture plus a starter post. */
export default function ShareMoment({ userId }) {
  const navigate = useNavigate()
  const [m, setM] = useState(null)
  const [pic, setPic] = useState(null) // { url, file }
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const latest = useRef(null) // the moment on screen: a slower, older picture never replaces its own

  useEffect(() => {
    const show = (moment) => {
      if (!moment) return
      takePending()
      latest.current = moment
      setM(moment); setText(draftFor(moment)); setPic(null)
      trackFeature('moment.show', { type: moment.type, kind: moment.kind || moment.game })
      momentImage(moment)
        .then(async (c) => {
          const name = moment.type === 'event' ? `wanda-${moment.event.slug}` : `wanda-${moment.game}`
          const file = await momentFile(c, name)
          if (latest.current === moment) setPic({ url: c.toDataURL('image/jpeg', 0.9), file })
        })
        .catch(() => { if (latest.current === moment) setPic({ url: null, file: null }) })
    }
    const on = (e) => show(e.detail)
    window.addEventListener('wanda:moment', on)
    show(takePending()) // one that came before this sheet had loaded
    return () => window.removeEventListener('wanda:moment', on)
  }, [])

  useEffect(() => {
    if (!m) return undefined
    const esc = (e) => e.key === 'Escape' && setM(null)
    window.addEventListener('keydown', esc)
    // the page behind stays put while the sheet is open
    const was = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = was }
  }, [m])

  if (!m) return null
  const close = () => setM(null)
  const url = momentLink(m)
  const title = m.type === 'event' ? m.event.title : m.label

  async function post() {
    if (!userId) { close(); navigate(`/auth?redirect=${encodeURIComponent(window.location.pathname)}`); return }
    setBusy(true)
    try {
      const images = pic?.file ? [await uploadPostImage(userId, pic.file)] : null
      const body = `${text.trim()}\n${url}`.slice(0, 500)
      const row = await createPost({ userId, body, images, imageMeta: images ? [{ w: 1080, h: 1350 }] : null })
      trackFeature('moment.post', { type: m.type })
      toast('Posted to Updates')
      close()
      if (row?.id) navigate(`/updates/${row.id}`)
    } catch (e) { toast(e.message || 'Couldn’t post. Try again.') }
    setBusy(false)
  }

  async function share() {
    trackFeature('moment.share', { type: m.type })
    try {
      if (pic?.file && navigator.canShare?.({ files: [pic.file] })) { await navigator.share({ title, text, url, files: [pic.file] }); close(); return }
    } catch (e) { if (e?.name === 'AbortError') return }
    if (await shareLink({ title, text, url })) close()
  }

  function save() {
    if (!pic?.url) return
    const a = Object.assign(document.createElement('a'), { href: pic.url, download: pic.file?.name || 'wanda.jpg' })
    document.body.appendChild(a); a.click(); a.remove()
    trackFeature('moment.save', { type: m.type })
  }

  return (
    <div className="sm" role="dialog" aria-modal="true" aria-label="Share this" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="sm-panel">
        <header className="sm-head">
          <b>{m.type === 'quiz' ? 'Nice one. Share it?' : 'Tell your friends?'}</b>
          <button type="button" className="sm-x" onClick={close} aria-label="Close"><DismissRegular /></button>
        </header>
        <div className="sm-body">
          {/* no picture (it couldn't be drawn): the post goes out as words and a link */}
          {(!pic || pic.url) && (
            <div className="sm-pic">
              {pic?.url ? <img src={pic.url} alt="" /> : <span className="sm-wait" aria-label="Making your picture" />}
            </div>
          )}
          <textarea className="sm-text" value={text} maxLength={440} rows={5} onChange={(e) => setText(e.target.value)} aria-label="Your post" />
        </div>
        <footer className="sm-actions">
          <button type="button" className="ui-btn ui-btn--primary" onClick={post} disabled={busy || !pic}><SendRegular /> {busy ? 'Posting…' : userId ? 'Post to Updates' : 'Sign in to post'}</button>
          <button type="button" className="ui-btn" onClick={share} disabled={!pic}><ShareRegular /> Share</button>
          <button type="button" className="ui-btn sm-icon" onClick={save} disabled={!pic?.url} aria-label="Save picture" title="Save picture"><ArrowDownloadRegular /></button>
        </footer>
      </div>
    </div>
  )
}
