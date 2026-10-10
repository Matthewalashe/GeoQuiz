import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import {
  LocationRegular, ShareRegular, ChatRegular, ArrowLeftRegular, CalendarRegular, EditRegular, StoreMicrosoftRegular,
  ChevronRightRegular, DeleteRegular, PeopleRegular, TrophyRegular, FireRegular, CheckmarkStarburstFilled,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { getOrCreateConversation } from '../lib/messaging.js'
import { getLevel } from '../engine/xp.js'
import { parseStringArray } from '../lib/cms.js'
import { getProfilePosts, deletePost, timeAgo } from '../lib/sellerPosts.js'
import { shareLink } from '../lib/share.js'
import { img } from '../lib/imageOptimizer.js'
import { getBalance, getNaira, getServerBalance } from '../engine/coinEconomy.js'
import { openTopUp } from '../lib/topup.js'
import { Coins } from './Coins.jsx'
import { EmptyState, Segmented } from './ui/index.jsx'
import './profile.css'

const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`

/** Your money at a glance, only on your own profile. */
function WalletCard() {
  const [coins, setCoins] = useState(getBalance())
  const [nairaBal, setNairaBal] = useState(getNaira())
  useEffect(() => {
    const sync = () => { setCoins(getBalance()); setNairaBal(getNaira()) }
    getServerBalance().then(sync)
    window.addEventListener('wanda:wallet-changed', sync)
    return () => window.removeEventListener('wanda:wallet-changed', sync)
  }, [])
  return (
    <section className="pf-wallet">
      <button className="pf-wallet-item" onClick={() => openTopUp('coins')}>
        <small>Wanda Coins</small>
        <b><Coins n={coins} /></b>
      </button>
      <button className="pf-wallet-item" onClick={() => openTopUp('naira')}>
        <small>Naira</small>
        <b>{naira(nairaBal)}</b>
      </button>
      <Link to="/dashboard?tab=wallet" className="pf-wallet-more" aria-label="Open wallet"><ChevronRightRegular /></Link>
    </section>
  )
}

export default function Profile() {
  const { userId } = useParams()
  const navigate = useNavigate()
  const [me, setMe] = useState(null)
  const [profile, setProfile] = useState(null)
  const [listings, setListings] = useState([])
  const [posts, setPosts] = useState([])
  const [state, setState] = useState('loading') // loading | ready | missing
  const [tab, setTab] = useState('updates')
  const [msgBusy, setMsgBusy] = useState(false)

  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => setMe(data?.session?.user || null))
  }, [])

  useEffect(() => {
    if (!userId || !supabase) return
    let live = true
    ;(async () => {
      const { data: prof, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
      if (!live) return
      if (error || !prof) { setState('missing'); return }
      setProfile(prof)
      setState('ready')
      const [{ data: biz }, ps] = await Promise.all([
        supabase.from('business_listings').select('*').eq('submitted_by', userId).order('created_at', { ascending: false }),
        getProfilePosts(userId),
      ])
      if (!live) return
      setListings(biz || [])
      setPosts(ps || [])
    })()
    return () => { live = false }
  }, [userId])

  if (state === 'loading') {
    return (
      <div className="pf" aria-busy="true">
        <div className="pf-cover bz-skel" />
        <div className="pf-body"><div className="pf-avatar bz-skel" style={{ marginTop: -44 }} /><div className="bz-skel" style={{ width: '50%', height: 22, marginTop: 12 }} /></div>
      </div>
    )
  }
  if (state === 'missing') {
    return <EmptyState mark title="This profile doesn't exist" action={<button className="ui-btn ui-btn--primary" onClick={() => navigate(-1)}>Go back</button>}>The link may be wrong or the account was removed.</EmptyState>
  }

  const isMe = me?.id === userId
  const name = profile.full_name || profile.username || 'Explorer'
  const shops = listings.filter((l) => isMe || l.status === 'approved')
  const level = profile.level || getLevel(profile.total_xp || 0)
  const share = () => shareLink({ title: `${name} on Wanda`, url: window.location.href })

  async function message() {
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(window.location.pathname)}`); return }
    setMsgBusy(true)
    const { conversation } = await getOrCreateConversation(me.id, userId).catch(() => ({}))
    setMsgBusy(false)
    if (conversation) navigate(`/messages/${conversation.id}`)
  }

  async function challenge() {
    if (me) {
      await supabase.from('game_challenges').insert({ challenger_id: me.id, challenged_id: userId, game_slug: 'map_quiz', status: 'pending' }).then(() => {}, () => {})
    }
    navigate(`/play?challenge=${userId}&name=${encodeURIComponent(profile.username || name)}`)
  }

  return (
    <div className="pf">
      <header className="pf-top">
        <button className="cv-icon" onClick={() => navigate(-1)} aria-label="Back"><ArrowLeftRegular /></button>
        <div><b>{name}</b><small>{posts.length} {posts.length === 1 ? 'update' : 'updates'}</small></div>
      </header>

      <div className="pf-cover" style={profile.cover_image ? { backgroundImage: `url(${img(profile.cover_image, 960)})` } : undefined} />
      <div className="pf-body">
        <div className="pf-row">
          <span className="pf-avatar">{profile.avatar_url ? <img src={img(profile.avatar_url, 160)} alt="" /> : name.charAt(0).toUpperCase()}</span>
          <div className="pf-actions">
            <button className="ui-btn" onClick={share} aria-label="Share profile"><ShareRegular /></button>
            {isMe ? (
              <Link className="ui-btn" to="/dashboard?tab=account"><EditRegular /> Edit profile</Link>
            ) : (
              <>
                <button className="ui-btn" onClick={challenge} aria-label="Challenge to a game"><TrophyRegular /></button>
                <button className="ui-btn ui-btn--primary" onClick={message} disabled={msgBusy}><ChatRegular /> {msgBusy ? 'Opening…' : 'Message'}</button>
              </>
            )}
          </div>
        </div>

        <h1 className="pf-name">{name}{profile.verified && <CheckmarkStarburstFilled className="pf-verified" aria-label="Verified" />}</h1>
        {profile.username && <p className="pf-handle">@{profile.username}</p>}
        {profile.bio && <p className="pf-bio">{profile.bio}</p>}
        <p className="pf-meta">
          {profile.location && <span><LocationRegular /> {profile.location}</span>}
          {profile.created_at && <span><CalendarRegular /> Joined {new Date(profile.created_at).toLocaleDateString('en-NG', { month: 'long', year: 'numeric' })}</span>}
        </p>
        <p className="pf-stats">
          <span>Level <b>{level}</b></span>
          <span><b>{(profile.total_xp || 0).toLocaleString('en-NG')}</b> XP</span>
          <span><FireRegular /> <b>{profile.streak_days || 0}</b> day streak</span>
          {profile.referral_count > 0 && <span><PeopleRegular /> <b>{profile.referral_count}</b> invited</span>}
        </p>

        {isMe && <WalletCard />}

        <Segmented value={tab} onChange={setTab} label="Profile sections" options={[['updates', `Updates${posts.length ? ` · ${posts.length}` : ''}`], ['shops', `Shops${shops.length ? ` · ${shops.length}` : ''}`]]} />

        {tab === 'updates' && (
          posts.length === 0 ? (
            <EmptyState icon={<ChatRegular />} title={isMe ? 'Share your first update' : 'No updates yet'}
              action={isMe && <Link className="ui-btn ui-btn--primary" to="/dashboard?tab=posts">Post an update</Link>}>
              {isMe ? 'Promos, new stock, events: updates show here and in the feed.' : `${name} hasn't posted anything yet.`}
            </EmptyState>
          ) : (
            <div className="pf-posts">
              {posts.map((p) => (
                <article key={p.id} className="pf-post">
                  <div className="pf-post-head">
                    <small>{timeAgo(p.created_at)}</small>
                    {isMe && (
                      <button className="cv-icon" aria-label="Delete update" onClick={async () => {
                        if (!window.confirm('Delete this update?')) return
                        if (await deletePost(p.id)) setPosts((list) => list.filter((x) => x.id !== p.id))
                      }}><DeleteRegular /></button>
                    )}
                  </div>
                  {p.body && <p>{p.body}</p>}
                  {p.image_url && <img src={img(p.image_url, 640)} alt="" loading="lazy" decoding="async" />}
                </article>
              ))}
            </div>
          )
        )}

        {tab === 'shops' && (
          shops.length === 0 ? (
            <EmptyState icon={<StoreMicrosoftRegular />} title={isMe ? 'No shop yet' : 'No shops'}
              action={isMe && <Link className="ui-btn ui-btn--primary" to="/list-your-business">Open a shop</Link>}>
              {isMe ? 'Open a shop so people can find you, message you and pay you on Wanda.' : `${name} doesn't run a shop on Wanda.`}
            </EmptyState>
          ) : (
            <div className="pf-shops">
              {shops.map((b) => {
                const photo = b.logo_url || parseStringArray(b.photos)[0]
                return (
                  <Link key={b.id} to={`/business/${b.id}`} className="pf-shop">
                    <span className="ar-avatar">{photo ? <img src={img(photo, 96)} alt="" loading="lazy" /> : b.name.charAt(0)}</span>
                    <span className="ar-text">
                      <b>{b.name}{b.verified_brand && <CheckmarkStarburstFilled className="pf-verified" aria-label="Verified brand" />}</b>
                      <small>{b.listing_type === 'handyman' ? (b.trade || 'Artisan') : (b.subcategory || b.category)}{b.area ? ` · ${b.area}` : ''}</small>
                      {isMe && b.status !== 'approved' && <small className="pf-pending">Waiting for approval</small>}
                    </span>
                    <ChevronRightRegular className="ar-chev" />
                  </Link>
                )
              })}
            </div>
          )
        )}

        {isMe && (
          <button className="pf-invite" onClick={() => shareLink({ title: 'Join me on Wanda', text: 'Find local places, shops and events across Nigeria on Wanda.', url: `${window.location.origin}/auth?ref=${profile.referral_code || userId.slice(0, 8)}` })}>
            <PeopleRegular />
            <span><b>Invite friends</b><small>Share your link. You both earn rewards when they join.</small></span>
            <ChevronRightRegular />
          </button>
        )}
      </div>
    </div>
  )
}
