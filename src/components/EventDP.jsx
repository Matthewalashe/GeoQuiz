import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowDownloadRegular, ArrowLeftRegular, ImageRegular, ShareRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { goBack } from '../lib/nav.js'
import { editImage } from '../lib/editImage.jsx'
import { shareLink, toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'
import { shortLink } from '../lib/events.js'
import { drawDp } from '../lib/eventDp.js'
import { EmptyState } from './ui/index.jsx'
import './event.css'
import './eventDp.css'

/** /pass/:slug/dp: "I'm going" picture for a Premium event, ready for WhatsApp status and Instagram. */
export default function EventDP() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const [event, setEvent] = useState(undefined)
  const [photo, setPhoto] = useState(null)
  const [name, setName] = useState('')
  const canvas = useRef(null)
  const input = useRef(null)

  useEffect(() => {
    let live = true
    supabase?.from('events').select('*').eq('slug', slug).maybeSingle().then(({ data }) => { if (live) setEvent(data || null) })
    return () => { live = false }
  }, [slug])

  useEffect(() => {
    if (!event?.premium || !canvas.current) return undefined
    let live = true
    const t = setTimeout(() => { if (live) drawDp(canvas.current, event, photo, name.trim()).catch(() => toast('That picture didn’t load. Try another.')) }, 120)
    return () => { live = false; clearTimeout(t) }
  }, [event, photo, name])
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo) }, [photo])

  async function choose(file) {
    const edited = file && await editImage(file, { title: 'Your photo', ratios: ['1:1'], ratio: '1:1', fit: true, round: true, maxSize: 1080 })
    if (edited) setPhoto(URL.createObjectURL(edited))
  }
  const toFile = async () => {
    const blob = await new Promise((r) => canvas.current.toBlob(r, 'image/png'))
    return new File([blob], `im-going-${slug}.png`, { type: 'image/png' })
  }
  async function save() {
    try {
      const file = await toFile()
      const url = URL.createObjectURL(file)
      const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
      document.body.appendChild(a); a.click(); a.remove()
      URL.revokeObjectURL(url)
      trackFeature('event.dp', { how: 'save' })
      toast('Saved to your photos or downloads')
    } catch { toast('Couldn’t save it. Take a screenshot instead.') }
  }
  async function share() {
    const url = shortLink(event)
    const text = `I’m going to ${event.title}. Come with me!`
    try {
      const file = await toFile()
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ title: event.title, text, url, files: [file] }); trackFeature('event.dp', { how: 'share' }); return }
    } catch (e) { if (e?.name === 'AbortError') return }
    shareLink({ title: event.title, text, url })
  }

  if (event === undefined) return <div className="ed-spinner" style={{ margin: '80px auto' }} />
  if (!event || !event.premium) return <EmptyState mark title="This picture isn’t available" action={<Link to={event ? `/pass/${slug}` : '/pass'} className="ui-btn ui-btn--primary">{event ? 'Go to the event' : 'See events'}</Link>}>“I’m going” pictures are for Premium events.</EmptyState>

  return (
    <div className="dp">
      <header className="dp-top">
        <button type="button" className="ed-icon" aria-label="Back" onClick={() => goBack(navigate, `/pass/${slug}`)}><ArrowLeftRegular /></button>
      </header>
      <h1>Tell everyone you’re going</h1>
      <p className="dp-lead">Add your photo, then post the picture on your WhatsApp status or Instagram.</p>
      <canvas ref={canvas} className="dp-canvas" role="img" aria-label="Your “I’m going” picture" />
      <div className="dp-form">
        <button type="button" className="ui-btn" onClick={() => input.current?.click()}><ImageRegular /> {photo ? 'Change photo' : 'Add your photo'}</button>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
        {!event.dp_style?.image && (
          <label className="dp-name"><span>Your name (optional)</span>
            <input value={name} maxLength={28} onChange={(e) => setName(e.target.value)} placeholder="Leave empty for “I’m going to”" />
          </label>
        )}
      </div>
      <div className="dp-actions">
        <button type="button" className="ui-btn ui-btn--primary" disabled={!photo} onClick={share}><ShareRegular /> Share</button>
        <button type="button" className="ui-btn" disabled={!photo} onClick={save}><ArrowDownloadRegular /> Save</button>
      </div>
    </div>
  )
}
