import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CopyRegular, ArrowDownloadRegular, ShareRegular, ChatRegular, CompassNorthwestRegular, GlobeRegular, GamesRegular,
  CalendarRegular, StoreMicrosoftRegular, WrenchRegular, ImageMultipleRegular, MegaphoneRegular, GiftRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { shareLink, copyText } from '../lib/share.js'
import { qrPng } from '../lib/qr.js'
import QRCode from './ui/QRCode.jsx'
import Mascot from './Mascot.jsx'
import './flyer.css'

const SITE = 'https://visitnaija.online'
const FEATURES = [
  [<CompassNorthwestRegular key="1" />, 'Explore Lagos', 'Restaurants, hotels, beaches and hidden gems, on a map and in lists.'],
  [<GamesRegular key="2" />, 'Games that teach', 'GeoQuiz, PostCards, Pin Drop and Trivia about Nigeria and Africa. Earn Wanda Coins.'],
  [<GlobeRegular key="3" />, 'Wanda World', 'Real Lagos in 3D: drive a danfo, hunt landmarks, collect postcards.'],
  [<CalendarRegular key="4" />, 'Events', 'RSVP, buy tickets and keep a calendar of what’s on.'],
  [<StoreMicrosoftRegular key="5" />, 'Shops', 'Find local businesses, chat with them and pay on Wanda.'],
  [<WrenchRegular key="6" />, 'Artisans', 'Plumbers, electricians, tailors and more near you.'],
  [<MegaphoneRegular key="7" />, 'Updates', 'New stock, promos and news from people and shops around you.'],
  [<ImageMultipleRegular key="8" />, 'Postcard album', 'Collect Nigeria’s landmarks as you play.'],
]

/** Share Wanda: your invite link, a QR code to print, and what the app does. */
export default function Flyer() {
  const [link, setLink] = useState(SITE)
  const [invite, setInvite] = useState(false)
  const [code, setCode] = useState('')
  const [count, setCount] = useState(0)

  // signed in: share your own invite link, so you both earn rewards
  useEffect(() => {
    supabase?.auth.getSession().then(async ({ data }) => {
      const uid = data?.session?.user?.id
      if (!uid) return
      const { data: p } = await supabase.from('profiles').select('referral_code, referral_count').eq('id', uid).maybeSingle()
      setCode(p?.referral_code || '')
      setCount(p?.referral_count || 0)
      setLink(`${SITE}/auth?ref=${p?.referral_code || uid.slice(0, 8)}`)
      setInvite(true)
    })
  }, [])

  const text = 'Wanda is a free app for Lagos: places, shops, events and games about real Nigeria. Join me:'
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`
  const saveQr = () => {
    const a = Object.assign(document.createElement('a'), { href: qrPng(link), download: 'wanda-qr.png' })
    document.body.appendChild(a); a.click(); a.remove()
  }

  return (
    <div className="fl">
      <section className="fl-hero">
        <Mascot mood="cheer" size={120} className="fl-dafe" />
        <img src="/wanda-logo.png" alt="Wanda" className="fl-logo" />
        <h1>Bring your people to Wanda</h1>
        <p>{invite ? 'Share your invite link. When friends join, you both earn rewards.' : 'Places, shops, events and games about real Lagos, in one free app.'}</p>
        <div className="fl-actions">
          <button type="button" className="ui-btn ui-btn--gold" onClick={() => shareLink({ title: 'Wanda', text, url: link })}><ShareRegular /> Share</button>
          <a className="ui-btn fl-wa" href={whatsapp} target="_blank" rel="noopener noreferrer"><ChatRegular /> WhatsApp</a>
          <button type="button" className="ui-btn fl-ghost" onClick={() => copyText(link, 'Link copied')}><CopyRegular /> Copy link</button>
        </div>
        <span className="fl-link">{link.replace('https://', '')}</span>
        {invite && <span className="fl-chip"><GiftRegular /> Your invite link</span>}
      </section>

      <section className="fl-goal">
        <h2>Invite 10 friends. Win big.</h2>
        <p>When 10 friends join Wanda with your code, you get an invite to our launch party and Wanda merch.</p>
        {invite ? (
          <>
            <div className="fl-code"><span>Your code</span><b>{code.toUpperCase()}</b><button type="button" className="ui-btn" onClick={() => copyText(code.toUpperCase(), 'Code copied')}><CopyRegular /> Copy</button></div>
            <div className="fl-progress" role="progressbar" aria-valuemin={0} aria-valuemax={10} aria-valuenow={Math.min(count, 10)} aria-label="Friends invited"><i style={{ width: `${Math.min(100, count * 10)}%` }} /></div>
            <small>{count >= 10 ? 'You’ve reached 10! We’ll be in touch about your rewards.' : `${count} of 10 friends joined`}</small>
          </>
        ) : <Link className="ui-btn ui-btn--primary" to="/auth?mode=signup&redirect=%2Fflyer">Sign up to get your code</Link>}
      </section>

      <section className="fl-print">
        <QRCode value={link} size={168} label="QR code for Wanda" />
        <div>
          <h2>Print it, post it</h2>
          <p>Put the QR code on your shop counter, flyer or event poster. Anyone who scans it lands on Wanda{invite ? ' with your invite' : ''}.</p>
          <div className="fl-row">
            <button type="button" className="ui-btn" onClick={saveQr}><ArrowDownloadRegular /> Save QR code</button>
            <a className="ui-btn" href="/og/wanda-preview.jpg" download="wanda.jpg"><ArrowDownloadRegular /> Save flyer image</a>
          </div>
        </div>
      </section>

      <h2 className="fl-h">Everything in one app</h2>
      <div className="fl-grid">
        {FEATURES.map(([icon, title, desc]) => (
          <div key={title} className="fl-feature"><span>{icon}</span><b>{title}</b><small>{desc}</small></div>
        ))}
      </div>

      <h2 className="fl-h">Brand kit</h2>
      <p className="fl-sub">Dafe, the Wanda danfo, and the Wanda logo. Free to use when you talk about Wanda.</p>
      <div className="fl-kit">
        {[['dafe-happy', 'Dafe · happy'], ['dafe-cheer', 'Dafe · cheering'], ['dafe-wave', 'Dafe · waving'], ['dafe-think', 'Dafe · thinking'], ['dafe-sad', 'Dafe · sad'],
          ['dafe-icon-512', 'App icon 512'], ['dafe-favicon-256', 'Favicon 256']].map(([f, label]) => (
          <a key={f} className="fl-asset" href={`/brand/${f}.png`} download={`${f}.png`}>
            <img src={`/brand/${f}.png`} alt="" loading="lazy" /><small>{label}</small>
          </a>
        ))}
        <a className="fl-asset" href="/wanda-logo.png" download="wanda-logo.png"><img src="/wanda-logo.png" alt="" loading="lazy" /><small>Wanda logo</small></a>
      </div>

      <p className="fl-foot">Made in Lagos by WhiteArts Technologies · <Link to="/about">About Wanda</Link></p>
    </div>
  )
}
