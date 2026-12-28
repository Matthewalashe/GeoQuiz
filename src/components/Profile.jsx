import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { goBack } from '../lib/nav.js'
import TeamBadge from './TeamBadge.jsx'
import { isTeam } from '../lib/team.js'
import './mentions.css'
import {
  LocationRegular, ShareRegular, ChatRegular, ArrowLeftRegular, CalendarRegular, EditRegular, StoreMicrosoftRegular,
  ChevronRightRegular, PeopleRegular, TrophyRegular, FireRegular, CheckmarkStarburstFilled, LinkRegular,
  WalletRegular, ReceiptRegular, HeartRegular, SettingsRegular, ImageMultipleRegular, PlayRegular,
} from '@fluentui/react-icons'
import { supabase, PUBLIC_PROFILE } from '../lib/supabase.js'
import { isVerified } from '../lib/plans.js'
import { businessKind } from '../lib/places.js'
import { UserProgress } from './ProfileProgress.jsx'
import { getOrCreateConversation } from '../lib/messaging.js'
import { getLevel, getLevelProgress, getCurrentLeague } from '../engine/xp.js'
import { cardCount, POSTCARDS } from '../data/landmarks/album.js'
import Mascot from './Mascot.jsx'
import { parseStringArray } from '../lib/cms.js'
import { getProfilePosts, getLikedIds } from '../lib/sellerPosts.js'
import { PostCard } from './SellerPosts.jsx'
import { shareLink } from '../lib/share.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { getNaira, getServerBalance } from '../engine/coinEconomy.js'
import { openTopUp } from '../lib/topup.js'
import { EmptyState, Segmented } from './ui/index.jsx'
import './profile.css'
import SEO from './SEO.jsx'

const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`

/** Your money at a glance, only on your own profile. */
function WalletCard() {
  const [nairaBal, setNairaBal] = useState(getNaira())
  useEffect(() => {
    const sync = () => setNairaBal(getNaira())
    getServerBalance().then(sync)
    window.addEventListener('wanda:wallet-changed', sync)
    return () => window.removeEventListener('wanda:wallet-changed', sync)
  }, [])
  return (
    <section className="pf-wallet">
      <button className="pf-wallet-item" onClick={() => openTopUp()}>
        <small>Wallet</small>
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
  const [liked, setLiked] = useState(() => new Set())
  const [state, setState] = useState('loading') // loading | ready | missing
  const [tab, setTab] = useState('updates')
  const [postsReady, setPostsReady] = useState(false) // updates and shops arrive just after the profile
  const [msgBusy, setMsgBusy] = useState(false)

  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => setMe(data?.session?.user || null))
  }, [])

  useEffect(() => {
    if (!userId || !supabase) return
    let live = true
    ;(async () => {
      const { data: prof, error } = await supabase.from('profiles').select(PUBLIC_PROFILE).eq('id', userId).maybeSingle()
      if (!live) return
      if (error || !prof) { setState('missing'); return }
      setProfile(prof)
      setPostsReady(false)
      setState('ready')
      const [{ data: biz }, ps, { data: auth }] = await Promise.all([
        supabase.from('business_listings').select('*').eq('submitted_by', userId).order('created_at', { ascending: false }),
        getProfilePosts(userId),
        supabase.auth.getSession(),
      ])
      const likedIds = await getLikedIds((ps || []).map((p) => p.id), auth?.session?.user?.id)
      if (!live) return
      setListings(biz || [])
      setLiked(likedIds)
      setPosts(ps || [])
      setPostsReady(true)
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
    return <EmptyState mark title="This profile doesn't exist" action={<button className="ui-btn ui-btn--primary" onClick={() => goBack(navigate, '/')}>Go back</button>}>The link may be wrong or the account was removed.</EmptyState>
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
      <SEO title={`${name}${profile.username ? ` (@${profile.username})` : ''}`} description={(profile.bio || `${name} on Wanda: updates, shops and events.`).slice(0, 160)} image={isImageUrl(profile.avatar_url) ? profile.avatar_url : undefined} type="profile" />
      <header className="pf-top">
        <button className="cv-icon" onClick={() => goBack(navigate, '/')} aria-label="Back"><ArrowLeftRegular /></button>
        <div><b>{name}</b>{postsReady && <small>{posts.length} {posts.length === 1 ? 'update' : 'updates'}</small>}</div>
      </header>

      <div className="pf-cover" style={profile.cover_image ? { backgroundImage: `url(${img(profile.cover_image, 960)})` } : undefined} />
      <div className="pf-body">
        {/* wide screens: the person on the left (stays in view), their updates, shops and games on the right */}
        <aside className="pf-side">
        <div className="pf-row">
          <span className="pf-avatar">{isImageUrl(profile.avatar_url) ? <img src={img(profile.avatar_url, 160)} alt="" /> : name.charAt(0).toUpperCase()}</span>
          <div className="pf-actions">
            <button className="ui-btn" onClick={share} aria-label="Share profile"><ShareRegular /></button>
            {isMe ? (
              <Link className="ui-btn" to="/profile/edit"><EditRegular /> Edit profile</Link>
            ) : (
              <>
                <button className="ui-btn" onClick={challenge} aria-label="Challenge to a game"><TrophyRegular /></button>
                <button className="ui-btn ui-btn--primary" onClick={message} disabled={msgBusy}><ChatRegular /> {msgBusy ? 'Opening…' : 'Message'}</button>
              </>
            )}
          </div>
        </div>

        <h1 className="pf-name">{name}{(profile.verified || isTeam(profile)) && <CheckmarkStarburstFilled className="pf-verified" aria-label="Verified" />}{isTeam(profile) && <TeamBadge size={20} />}</h1>
        {profile.username && <p className="pf-handle">@{profile.username}</p>}
        {profile.bio && <p className="pf-bio">{profile.bio}</p>}
        <p className="pf-meta">
          {profile.location && <span><LocationRegular /> {profile.location}</span>}
          {profile.website && <a href={profile.website} target="_blank" rel="noopener noreferrer nofollow"><LinkRegular /> {profile.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a>}
          {profile.created_at && <span><CalendarRegular /> Joined {new Date(profile.created_at).toLocaleDateString('en-NG', { month: 'long', year: 'numeric' })}</span>}
        </p>
        <p className="pf-stats">
          <span>Level <b>{level}</b></span>
          <span><b>{(profile.total_xp || 0).toLocaleString('en-NG')}</b> XP</span>
          <span><FireRegular /> <b>{profile.streak_days || 0}</b> day streak</span>
          {profile.referral_count > 0 && <span><PeopleRegular /> <b>{profile.referral_count}</b> invited</span>}
        </p>

        {isMe && <UserProgress />}
        {isMe && <WalletCard />}
        {isMe && (
          <nav className="pf-space" aria-label="Your account">
            {[['orders', 'Orders', <ReceiptRegular key="o" />], ['listings', 'My shop', <StoreMicrosoftRegular key="s" />], ['events', 'Events', <CalendarRegular key="e" />],
              ['saved', 'Saved', <HeartRegular key="h" />], ['wallet', 'Wallet', <WalletRegular key="w" />], ['account', 'Settings', <SettingsRegular key="a" />]].map(([id, label, icon]) => (
              <Link key={id} to={`/dashboard?tab=${id}`}>{icon}<span>{label}</span></Link>
            ))}
          </nav>
        )}
        </aside>

        <div className="pf-main">
        <Segmented value={tab} onChange={setTab} label="Profile sections" options={[['updates', `Updates${posts.length ? ` · ${posts.length}` : ''}`], ['shops', `Shops${shops.length ? ` · ${shops.length}` : ''}`], ['games', 'Games']]} />

        {!postsReady && tab !== 'games' ? (
          <div className="pf-posts" aria-busy="true"><div className="bz-skel" style={{ height: 120, borderRadius: 16 }} /><div className="bz-skel" style={{ height: 240, borderRadius: 16 }} /></div>
        ) : tab === 'updates' && (
          posts.length === 0 ? (
            <EmptyState icon={<ChatRegular />} title={isMe ? 'Share your first update' : 'No updates yet'}
              action={isMe && <Link className="ui-btn ui-btn--primary" to="/updates?new=1">Post an update</Link>}>
              {isMe ? 'Promos, new stock, events: updates show here and in the feed.' : `${name} hasn't posted anything yet.`}
            </EmptyState>
          ) : (
            <div className="pf-posts">
              {posts.map((p) => (
                <PostCard key={p.id} post={p} me={me?.id} liked={liked.has(p.id)}
                  onDeleted={(id) => setPosts((list) => list.filter((x) => x.id !== id))}
                  onNeedSignIn={() => navigate(`/auth?redirect=${encodeURIComponent(window.location.pathname)}`)} />
              ))}
            </div>
          )
        )}

        {postsReady && tab === 'shops' && (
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
                      <b>{b.name}{isVerified(b) && <CheckmarkStarburstFilled className="pf-verified" aria-label="Verified business" />}</b>
                      <small>{businessKind(b)}{b.area ? ` · ${b.area}` : ''}</small>
                      {isMe && b.status !== 'approved' && <small className="pf-pending">Waiting for approval</small>}
                    </span>
                    <ChevronRightRegular className="ar-chev" />
                  </Link>
                )
              })}
            </div>
          )
        )}

        {tab === 'games' && <GamesTab profile={profile} isMe={isMe} name={name} />}

        {isMe && (
          <Link className="pf-invite" to="/invite">
            <PeopleRegular />
            <span><b>Invite friends</b><small>Share your promo code. Invite 10 friends to win.</small></span>
            <ChevronRightRegular />
          </Link>
        )}
        </div>
      </div>
    </div>
  )
}

/** Level, league and collection: the games side of a profile. */
function GamesTab({ profile, isMe, name }) {
  const xp = profile.total_xp || 0
  const level = profile.level || getLevel(xp)
  const league = getCurrentLeague(xp)
  const pct = Math.round(getLevelProgress(xp) * 100)
  return (
    <section className="pf-games">
      <div className="pf-games-hero">
        <Mascot mood="happy" size={72} />
        <span>
          <small>{league?.name ? `${league.name} league` : 'Explorer'}</small>
          <b>Level {level}</b>
          <span className="pf-games-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${pct}%` }} /></span>
          <small>{xp.toLocaleString('en-NG')} XP · {pct}% to level {level + 1}</small>
        </span>
      </div>
      <div className="pf-games-stats">
        <span><FireRegular /><b>{profile.streak_days || 0}</b><small>day streak</small></span>
        {isMe && <span><ImageMultipleRegular /><b>{cardCount()}/{POSTCARDS.length}</b><small>postcards</small></span>}
        <span><TrophyRegular /><b>{level}</b><small>level</small></span>
      </div>
      <div className="pf-games-actions">
        {isMe ? <Link className="ui-btn" to="/play#rewards"><TrophyRegular /> Daily rewards</Link>
          : <Link className="ui-btn" to="/play"><PlayRegular /> Play against {name.split(' ')[0]}</Link>}
        <Link className="ui-btn" to="/play#leaderboard">Leaderboard</Link>
      </div>
    </section>
  )
}
