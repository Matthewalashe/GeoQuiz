import { useState } from 'react'
import { ArrowDownloadRegular, ShareRegular } from '@fluentui/react-icons'
import { shareLink, toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'

const SRC = '/video/wanda-demo.mp4?v=1'
const POSTER = '/video/wanda-demo-poster.jpg?v=1'
const PAGE = 'https://visitnaija.online/invite#demo'

/** The full app tour, with Download and Share. Share sends the video itself where the phone can, else the link. */
export default function DemoVideo({ bare = false }) {
  const [busy, setBusy] = useState(false)
  async function share() {
    if (busy) return
    trackFeature('invite.demo_share')
    const text = 'See everything Wanda does in 2 minutes: places, events, shops, games and more. Get it at visitnaija.online'
    try {
      if (navigator.canShare && navigator.share) {
        setBusy(true)
        const blob = await fetch(SRC).then((r) => { if (!r.ok) throw new Error('fetch'); return r.blob() })
        const file = new File([blob], 'Wanda-demo.mp4', { type: 'video/mp4' })
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'Wanda in 2 minutes', text })
          setBusy(false)
          return
        }
      }
    } catch (e) {
      setBusy(false)
      if (e?.name === 'AbortError') return
    }
    setBusy(false)
    shareLink({ title: 'Wanda in 2 minutes', text, url: PAGE })
  }
  return (
    <section className="fl-section fl-demo" id={bare ? undefined : 'demo'}>
      {!bare && <h2>See Wanda in 2 minutes</h2>}
      {!bare && <p className="fl-demo-sub">How to sign up, install it, and use everything: places, events, shops, bookings, updates and games.</p>}
      <video className="fl-demo-video" src={SRC} poster={POSTER} controls playsInline preload={bare ? 'metadata' : 'none'} onPlay={() => trackFeature('invite.demo_play')} />
      <div className="fl-demo-actions">
        <a className="ui-btn" href={SRC} download="Wanda-demo.mp4" onClick={() => { trackFeature('invite.demo_download'); toast('Downloading the video…') }}><ArrowDownloadRegular /> Download</a>
        <button type="button" className="ui-btn ui-btn--primary" onClick={share} disabled={busy}><ShareRegular /> {busy ? 'Getting it ready…' : 'Share'}</button>
      </div>
    </section>
  )
}
