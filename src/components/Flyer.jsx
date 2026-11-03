import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CopyRegular, ArrowDownloadRegular, ShareRegular, ChatRegular, CompassNorthwestRegular, GlobeRegular, GamesRegular,
  CalendarRegular, StoreMicrosoftRegular, WrenchRegular, ImageMultipleRegular, MegaphoneRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { shareLink, copyText, toast } from '../lib/share.js'
import { qrPng } from '../lib/qr.js'
import { promoImage } from '../lib/promoImage.js'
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

const REWARDS = ['Shop vouchers', 'T-shirts', 'Face caps', 'Tote bags', 'Water bottles', 'Phone pouches', 'Phone stands', 'Power banks', 'Event tickets', 'Data', 'Cash prizes']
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

  return (
    <div className="fl">
      <section className="fl-hero">
        <Mascot mood="cheer" size={120} className="fl-dafe" />
        <img src="/wanda-logo.png" alt="Wanda" className="fl-logo" />
        <h1>Invite friends. Win big.</h1>
        <p>Share your promo code. Get 10 friends to join and use Wanda to qualify, then earn more chances to win our launch party, Wanda merch and shop vouchers.</p>
      </section>

      {me === undefined ? <div className="fl-goal" style={{ minHeight: 200 }} aria-busy="true" /> : !me ? (
        <section className="fl-goal">
          <h2>Get your promo code</h2>
          <p>Sign up free and you’ll get a code of your own to share.</p>
          <Link className="ui-btn ui-btn--gold" to="/auth?mode=signup&redirect=%2Finvite">Sign up to get your code</Link>
        </section>
      ) : (
        <section className="fl-goal">
          <span className="fl-label">Your promo code</span>
          {editing ? (
            <form className="fl-edit" onSubmit={saveCode}>
              <input value={draft} onChange={(e) => setDraft(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12))} aria-label="Your new code" autoCapitalize="characters" placeholder="TOLU25" />
              <button className="ui-btn ui-btn--gold" disabled={busy || draft.length < 4}>{busy ? 'Saving…' : 'Save'}</button>
              <button type="button" className="ui-btn fl-ghost" onClick={() => { setEditing(false); setMsg('') }}>Cancel</button>
            </form>
          ) : (
            <div className="fl-code"><b>{code}</b><button type="button" className="fl-text" onClick={() => { setDraft(code); setEditing(true) }}>Change</button></div>
          )}
          <div className="fl-actions">
            <button type="button" className="ui-btn ui-btn--gold" onClick={() => copyText(code, `Code ${code} copied`)}><CopyRegular /> Copy code</button>
            <button type="button" className="ui-btn fl-ghost" onClick={sharePromo}><ShareRegular /> Share</button>
            <a className="ui-btn fl-ghost" href={whatsapp} target="_blank" rel="noopener noreferrer"><ChatRegular /> WhatsApp</a>
            <button type="button" className="ui-btn fl-ghost" onClick={savePromo}><ArrowDownloadRegular /> Promo image</button>
          </div>
          <button type="button" className="fl-link" onClick={() => copyText(link, 'Link copied')}>{link.replace('https://', '')} <CopyRegular /></button>
          <div className="fl-progress" role="progressbar" aria-valuemin={0} aria-valuemax={10} aria-valuenow={Math.min(count, 10)} aria-label="Friends invited"><i style={{ width: `${Math.min(100, count * 10)}%` }} /></div>
          <small>{count >= 10 ? 'You’ve reached 10! We’ll be in touch about your rewards.' : `${count} of 10 friends joined`}</small>
          {joined.length > 0 && <p className="fl-joined">Joined with your code: {joined.slice(0, 8).map((j) => j.name.split(/\s+/)[0]).join(', ')}{joined.length > 8 ? ` and ${joined.length - 8} more` : ''}</p>}
          {msg && <p className="fl-msg" role="alert">{msg}</p>}
        </section>
      )}

      {me && !mine && isNew && (
        <form className="fl-friend" onSubmit={useFriend}>
          <b>Got a code from a friend?</b>
          <div><input value={friend} onChange={(e) => setFriend(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16))} placeholder="Enter their code" aria-label="Your friend’s code" autoCapitalize="characters" />
            <button className="ui-btn" disabled={busy || friend.length < 4}>Use code</button></div>
        </form>
      )}

      {standing && (
        <section className="fl-standing">
          <h2 className="fl-h">Your chances</h2>
          <div className="fl-stats">
            <span><b>{standing.entries}</b><small>chances</small></span>
            <span><b>{standing.active}<i>/10</i></b><small>active friends</small></span>
            <span><b>{standing.second}</b><small>friends of friends</small></span>
          </div>
          <p className={standing.qualified ? 'fl-ok' : ''}>{standing.qualified ? 'You qualify. Keep going: every extra chance counts.' : `Invite ${Math.max(0, 10 - standing.active)} more active ${10 - standing.active === 1 ? 'friend' : 'friends'} to qualify.`}</p>
          <small className="fl-break">From your friends: {standing.events} created events · {standing.purchases} bought from shops · {standing.visits} planned visits · {standing.updates} posted updates · {standing.games} played games{standing.streaks ? ` · ${standing.streaks} leaderboard streaks` : ''}</small>
        </section>
      )}

      <section className="fl-how">
        <h2 className="fl-h">How it works</h2>
        <ol>
          <li><b>Share your code.</b> Copy it, send your link, or post your promo image on your status.</li>
          <li><b>Friends sign up with it.</b> They enter your code at sign-up, or open your link.</li>
          <li><b>Qualify with 10 active friends.</b> A friend counts once they use Wanda: play a game, RSVP, shop, plan a visit or post an update.</li>
          <li><b>Earn more chances.</b> The more you do, the better your chance to win:
            <ul>
              <li>1 chance for each active friend you invite</li>
              <li>1 chance for each friend <i>they</i> invite with their own code</li>
              <li>+2 when a friend creates an event, +2 when they buy from a shop</li>
              <li>+1 when a friend plans a visit to a place, posts an update or plays a game</li>
              <li>+10 for every 5 days in a row that you or a friend tops the daily game leaderboard</li>
            </ul>
          </li>
          <li><b>Win.</b> Winners get a launch party invite, plus Wanda merch or shop vouchers.</li>
        </ol>
      </section>

      <section className="fl-rewards">
        <h2 className="fl-h">What you could win</h2>
        <div>{REWARDS.map((r) => <span key={r}>{r}</span>)}</div>
        <p className="fl-sub">Friends must sign up with your code and use Wanda. Accounts are checked before rewards are given, and the Wanda team confirms all winners.</p>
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
