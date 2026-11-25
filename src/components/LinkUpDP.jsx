import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowDownloadRegular, ArrowLeftRegular, ImageRegular, ShareRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { goBack } from '../lib/nav.js'
import { editImage } from '../lib/editImage.jsx'
import { shareLink, toast } from '../lib/share.js'
import { getLinkup, linkupUrl, inviteText } from '../lib/linkups.js'
import { drawLinkupDp } from '../lib/linkupDp.js'
import { EmptyState } from './ui/index.jsx'
import './event.css'
import './eventDp.css'

/** /linkup/:code/dp: the group's "We're linking up" picture, like the "I'm going" one for events. */
export default function LinkUpDP() {
  const { code } = useParams()
  const navigate = useNavigate()
  const [l, setL] = useState(undefined)
  const [me, setMe] = useState(null)
  const [photo, setPhoto] = useState(null)
  const canvas = useRef(null)
  const input = useRef(null)

  useEffect(() => {
    let live = true
    supabase?.auth.getSession().then(({ data }) => { if (live) setMe(data?.session?.user?.id || null) })
    getLinkup(code).then((r) => { if (live) setL(r || null) }).catch(() => { if (live) setL(null) })
    return () => { live = false }
  }, [code])

  useEffect(() => {
    if (!l || !canvas.current) return undefined
    let live = true
    const t = setTimeout(() => { if (live) drawLinkupDp(canvas.current, l, me, photo, linkupUrl(l.code)).catch(() => toast('That picture didn’t load. Try another.')) }, 120)
    return () => { live = false; clearTimeout(t) }
  }, [l, me, photo])
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo) }, [photo])

  async function choose(file) {
    const edited = file && await editImage(file, { title: 'Your photo', ratios: ['1:1'], ratio: '1:1', fit: true, round: true, maxSize: 1080 })
    if (edited) setPhoto(URL.createObjectURL(edited))
  }
  const toFile = async () => {
    const blob = await new Promise((r) => canvas.current.toBlob(r, 'image/png'))
    return new File([blob], `linking-up-${code}.png`, { type: 'image/png' })
  }
  async function save() {
    try {
      const file = await toFile()
      const url = URL.createObjectURL(file)
      const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
      document.body.appendChild(a); a.click(); a.remove()
      URL.revokeObjectURL(url)
      toast('Saved to your photos or downloads')
    } catch { toast('Couldn’t save it. Take a screenshot instead.') }
  }
  async function share() {
    const url = linkupUrl(l.code)
    try {
      const file = await toFile()
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ title: l.title, text: inviteText(l), url, files: [file] }); return }
    } catch (e) { if (e?.name === 'AbortError') return }
    shareLink({ title: l.title, text: inviteText(l), url })
  }

  if (l === undefined) return <div className="ed-spinner" style={{ margin: '80px auto' }} />
  if (!l || l.status === 'cancelled') return <EmptyState mark title="This link-up isn’t here" action={<Link to="/pass" className="ui-btn ui-btn--primary">See events</Link>}>The link may be wrong, or the host called it off.</EmptyState>

  return (
    <div className="dp">
      <header className="dp-top">
        <button type="button" className="ed-icon" aria-label="Back" onClick={() => goBack(navigate, `/linkup/${code}`)}><ArrowLeftRegular /></button>
      </header>
      <h1>Show who’s coming</h1>
      <p className="dp-lead">Everyone in the link-up, on one picture. Post it on your WhatsApp status or Instagram and bring more people in.</p>
      <canvas ref={canvas} className="dp-canvas" role="img" aria-label="Your link-up picture" />
      <div className="dp-form">
        {l.is_member && <button type="button" className="ui-btn" onClick={() => input.current?.click()}><ImageRegular /> {photo ? 'Change your photo' : 'Use a different photo of you'}</button>}
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = '' }} />
      </div>
      <div className="dp-actions">
        <button type="button" className="ui-btn ui-btn--primary" onClick={share}><ShareRegular /> Share</button>
        <button type="button" className="ui-btn" onClick={save}><ArrowDownloadRegular /> Save</button>
      </div>
    </div>
  )
}
