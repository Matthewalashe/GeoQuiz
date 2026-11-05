import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CopyRegular, ArrowDownloadRegular, ShareRegular, ChatRegular, LinkRegular, ImageRegular, QrCodeRegular, CompassNorthwestRegular, GlobeRegular, GamesRegular,
  CalendarRegular, StoreMicrosoftRegular, WrenchRegular, ImageMultipleRegular, MegaphoneRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { shareLink, copyText, toast } from '../lib/share.js'
import { qrPng } from '../lib/qr.js'
import { promoImage } from '../lib/promoImage.js'
import QRCode from './ui/QRCode.jsx'
import PrizeIcon from './PrizeIcon.jsx'
import DemoVideo from './DemoVideo.jsx'

// Ajala's poses in the brand kit (public/brand/ajala-*.png, exported from Mascot.jsx)
const AJALA = [['happy', 'happy'], ['wave', 'waving'], ['cheer', 'cheering'], ['celebrate', 'celebrating'], ['walk', 'walking'], ['run', 'running'], ['jump', 'jumping'], ['roll', 'rolling'], ['bike', 'cycling'], ['phone', 'on the phone'], ['search', 'searching'], ['binoculars', 'looking out'], ['map', 'reading the map'], ['read', 'reading'], ['books', 'with books'], ['laptop', 'on the laptop'], ['sit', 'sitting'], ['eat', 'eating jollof'], ['think', 'thinking'], ['sad', 'sad']]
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

const PRIZES = [['party', 'Launch party'], ['voucher', 'Shop vouchers'], ['shirt', 'T-shirts'], ['cap', 'Face caps'], ['tote', 'Tote bags'], ['bottle', 'Water bottles'], ['pouch', 'Phone pouches'], ['stand', 'Phone stands'], ['power', 'Power banks'], ['ticket', 'Event tickets'], ['data', 'Data'], ['cash', 'Cash prizes']]
const REASONS = { not_found: 'That code doesn’t exist. Check it and try again.', self: 'That’s your own code.', already: 'You’ve already joined with a code.', not_new: 'Codes are for new accounts (in their first 14 days).', bad_code: 'Use 4 to 12 letters or numbers.', reserved: 'That code is reserved. Try another.', taken: 'Someone already has that code. Try another.', too_many: 'You’ve changed your code too many times.' }

/** Invite & win: your promo code to copy, share and post, progress to 10, and a friend's code to enter. */
export default function Flyer() {
  const [me, setMe] = useState(undefined)
  const [code, setCode] = useState('')
  const [count, setCount] = useState(0)
  const [joined, setJoined] = useState([])
  const [mine, setMine] = useState(null) // the code you joined with
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [friend, setFriend] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [isNew, setIsNew] = useState(false)
  const [standing, setStanding] = useState(null)

  const load = async () => {
    const { data } = await supabase.auth.getSession()
    const user = data?.session?.user
    if (!user) { setMe(null); return }
    setMe(user)
    setIsNew(Date.now() - new Date(user.created_at).getTime() < 14 * 864e5)
    const { data: p } = await supabase.from('profiles').select('referral_code, referral_count, referred_by, full_name, username').eq('id', user.id).maybeSingle()
    setCode((p?.referral_code || '').toUpperCase())
    setCount(p?.referral_count || 0)
    setMine(p?.referred_by || null)
    setMe({ ...user, name: (p?.full_name || p?.username || '').trim().split(/\s+/)[0] })
    supabase.rpc('my_referrals').then(({ data: r }) => setJoined(r || []), () => {})
    supabase.rpc('campaign_standing').then(({ data: c }) => setStanding(c || null), () => {})
  }
  useEffect(() => { if (supabase) Promise.resolve().then(load) }, [])

  const link = code ? `${SITE}/i/${code}` : SITE
  const text = code ? `Join me on Wanda and discover places, events, Nigerian-made brands and games. Use my code ${code} when you sign up:` : 'Wanda: places, events, Nigerian-made brands and games, in one free app.'
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}`
  const saveQr = () => {
    const el = Object.assign(document.createElement('a'), { href: qrPng(link), download: 'wanda-qr.png' })
    document.body.appendChild(el); el.click(); el.remove()
  }
  async function promoFile() {
    const blob = await promoImage({ code, link, name: me?.name })
    return new File([blob], `wanda-code-${code}.png`, { type: 'image/png' })
  }
  async function savePromo() {
    const file = await promoFile()
    const url = URL.createObjectURL(file)
    const el = Object.assign(document.createElement('a'), { href: url, download: file.name })
    document.body.appendChild(el); el.click(); el.remove()
    URL.revokeObjectURL(url)
    toast('Saved. Post it on your status.')
  }
  async function sharePromo() {
    try {
      const file = await promoFile()
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ title: 'Join me on Wanda', text, url: link, files: [file] }); return }
    } catch (e) { if (e?.name === 'AbortError') return }
    shareLink({ title: 'Join me on Wanda', text, url: link })
  }
  async function saveCode(e) {
    e.preventDefault()
    setBusy(true); setMsg('')
    const { data, error } = await supabase.rpc('set_referral_code', { p_code: draft })
    setBusy(false)
    if (error || !data?.success) { setMsg(REASONS[data?.reason] || 'That didn’t save. Try again.'); return }
    setCode(data.code); setEditing(false); toast('Your new code is ready. Your old one still works.')
  }
  async function useFriend(e) {
    e.preventDefault()
    setBusy(true); setMsg('')
    const { data, error } = await supabase.rpc('claim_referral', { p_code: friend })
    setBusy(false)
    if (error || !data?.success) { setMsg(REASONS[data?.reason] || 'That didn’t work. Try again.'); return }
    setMine(friend.toUpperCase()); toast(`Done! You joined with ${data.name ? `${data.name}’s` : 'your friend’s'} code.`)
  }

  const initials = (n) => n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()
  return (
    <div className="fl">
      <section className="fl-hero">
        <img src="/onboarding/play.jpg" alt="" className="fl-hero-img" />
        <div className="fl-hero-text">
          <span className="fl-kicker">Invite & win</span>
          <h1>Bring your friends. Win great prizes.</h1>
          <p>Share your promo code. When 10 friends join and use Wanda, you qualify, and every extra thing they do earns you more chances.</p>
        </div>
      </section>

      {me === undefined ? <div className="fl-card" style={{ minHeight: 220 }} aria-busy="true" /> : !me ? (
        <section className="fl-card fl-signup">
          <h2>Get your promo code</h2>
          <p>Sign up free and you’ll get your own code to share.</p>
          <Link className="ui-btn ui-btn--gold" to="/auth?mode=signup&redirect=%2Finvite">Sign up free</Link>
        </section>
      ) : (
        <section className="fl-card fl-mine">
          <div className="fl-code-head">
            <span>Your promo code</span>
            {!editing && <button type="button" className="fl-text" onClick={() => { setDraft(code); setEditing(true) }}>Change</button>}
          </div>
          {editing ? (
            <form className="fl-edit" onSubmit={saveCode}>
              <input value={draft} onChange={(e) => setDraft(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))} aria-label="Your new code" autoCapitalize="characters" placeholder="TOLU25" />
              <div><button className="ui-btn ui-btn--gold" disabled={busy || draft.length < 4}>{busy ? 'Saving…' : 'Save'}</button>
                <button type="button" className="ui-btn ui-btn--ghost" onClick={() => { setEditing(false); setMsg('') }}>Cancel</button></div>
            </form>
          ) : (
            <button type="button" className="fl-code" onClick={() => copyText(code, `Code ${code} copied`)} aria-label={`Copy your code ${code}`}>
              <b>{code}</b><CopyRegular />
            </button>
          )}
          <button type="button" className="ui-btn ui-btn--gold fl-share" onClick={sharePromo}><ShareRegular /> Share my code</button>
          <div className="fl-tiles">
            <a href={whatsapp} target="_blank" rel="noopener noreferrer"><ChatRegular /><span>WhatsApp</span></a>
            <button type="button" onClick={() => copyText(link, 'Link copied')}><LinkRegular /><span>Copy link</span></button>
            <button type="button" onClick={savePromo}><ImageRegular /><span>Promo image</span></button>
            <button type="button" onClick={saveQr}><QrCodeRegular /><span>QR code</span></button>
          </div>
          <p className="fl-linktext">{link.replace('https://', '')}</p>
          {msg && <p className="fl-msg" role="alert">{msg}</p>}
        </section>
      )}

      {me && (
        <section className="fl-card">
          <div className="fl-progress-head"><h2>{Math.min(count, 10)} of 10 friends</h2><span>{count >= 10 ? 'Qualified' : `${10 - count} to go`}</span></div>
          <div className="fl-progress" role="progressbar" aria-valuemin={0} aria-valuemax={10} aria-valuenow={Math.min(count, 10)} aria-label="Friends invited"><i style={{ width: `${Math.min(100, count * 10)}%` }} /></div>
          {joined.length > 0 ? (
            <div className="fl-faces">
              {joined.slice(0, 6).map((j, i) => <span key={i} title={j.name}>{initials(j.name)}</span>)}
              <small>{joined.slice(0, 3).map((j) => j.name.split(/\s+/)[0]).join(', ')}{joined.length > 3 ? ` and ${joined.length - 3} more joined` : ' joined'}</small>
            </div>
          ) : <p className="fl-muted">No one has joined with your code yet. Share it to get started.</p>}
          {standing && (
            <div className="fl-stats">
              <div><b>{standing.entries}</b><small>chances</small></div>
              <div><b>{standing.active}</b><small>active friends</small></div>
              <div><b>{standing.second}</b><small>their friends</small></div>
            </div>
          )}
          {standing && <p className="fl-muted">{standing.qualified ? 'You qualify. Every extra chance counts.' : `${Math.max(0, 10 - standing.active)} more active ${10 - standing.active === 1 ? 'friend' : 'friends'} to qualify.`}</p>}
        </section>
      )}

      {me && !mine && isNew && (
        <form className="fl-card fl-friend" onSubmit={useFriend}>
          <h2>Got a friend’s code?</h2>
          <div><input value={friend} onChange={(e) => setFriend(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16))} placeholder="Enter their code" aria-label="Your friend’s code" autoCapitalize="characters" />
            <button className="ui-btn" disabled={busy || friend.length < 4}>Use code</button></div>
        </form>
      )}

      <DemoVideo />

      <section className="fl-section">
        <h2>How it works</h2>
        <ol className="fl-steps">
          <li><span>1</span><div><b>Share your code</b><p>Send your link, or post your promo image on your status.</p></div></li>
          <li><span>2</span><div><b>Friends sign up with it</b><p>They enter your code at sign-up, or open your link.</p></div></li>
          <li><span>3</span><div><b>Qualify with 10 active friends</b><p>A friend counts once they use Wanda: play, RSVP, shop, plan a visit or post an update.</p></div></li>
          <li><span>4</span><div><b>Earn more chances</b><p>The more you and your friends do, the better your chance to win.</p></div></li>
        </ol>
        <table className="fl-table">
          <tbody>
            <tr><td>Each active friend you invite</td><td>+1</td></tr>
            <tr><td>Each friend <i>they</i> invite</td><td>+1</td></tr>
            <tr><td>A friend creates an event</td><td>+2</td></tr>
            <tr><td>A friend buys from a shop</td><td>+2</td></tr>
            <tr><td>A friend plans a visit, posts an update or plays a game</td><td>+1</td></tr>
            <tr><td>You or a friend tops the daily leaderboard 5 days in a row</td><td>+10</td></tr>
          </tbody>
        </table>
      </section>

      <section className="fl-section">
        <h2>What you could win</h2>
        <div className="fl-prizes">
          {PRIZES.map(([k, l]) => <div key={k}><PrizeIcon name={k} /><span>{l}</span></div>)}
        </div>
        <p className="fl-muted">Friends must sign up with your code and use Wanda. Accounts are checked before rewards are given, and the Wanda team confirms all winners.</p>
      </section>

      <section className="fl-print">
        <QRCode value={link} size={168} label="QR code for Wanda" />
        <div>
          <h2>Print it, post it</h2>
          <p>Put the QR code on your shop counter, flyer or event poster. Anyone who scans it lands on Wanda{code ? ' with your code' : ''}.</p>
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
      <p className="fl-sub">Ajala, the Wanda explorer (named after Ajala the legendary traveller), the Wanda logo and our colours. Free to use when you talk about Wanda. Tap any of them to download.</p>
      <div className="fl-kit">
        <a className="fl-asset" href="/wanda-logo.png?v=2" download="wanda-logo.png"><img src="/wanda-logo.png?v=2" alt="" loading="lazy" /><small>Wanda logo</small></a>
        <a className="fl-asset" href="/icon-512-maskable.png?v=2" download="wanda-app-icon.png"><img src="/icon-512-maskable.png?v=2" alt="" loading="lazy" /><small>App icon</small></a>
        {AJALA.map(([f, label]) => (
          <a key={f} className="fl-asset" href={`/brand/ajala-${f}.png?v=2`} download={`ajala-${f}.png`}>
            <img src={`/brand/ajala-${f}.png?v=2`} alt="" loading="lazy" /><small>Ajala · {label}</small>
          </a>
        ))}
      </div>
      <div className="fl-colours">
        {[['#F5C518', 'Wanda gold'], ['#0F1419', 'Ink'], ['#FFFFFF', 'White'], ['#0E8C6C', 'Naija green'], ['#D9472B', 'Explorer red']].map(([c, n]) => (
          <span key={c}><i style={{ background: c }} /><b>{n}</b><small>{c}</small></span>
        ))}
      </div>
      <p className="fl-muted">Typeface: Public Sans. Use the gold sparingly, on rewards and highlights.</p>

      <p className="fl-foot">Made in Lagos by WhiteArts Technologies · <Link to="/about">About Wanda</Link></p>
    </div>
  )
}
