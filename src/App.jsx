import './auth.css'
import { Routes, Route, useLocation, useParams, Link, Navigate } from 'react-router-dom'
import { rememberDeveloperCode } from './lib/developers.js'
import { useState, useEffect, Component } from 'react'
import {
  HomeRegular, HomeFilled, CompassNorthwestRegular, CompassNorthwestFilled, PlayCircleRegular, PlayCircleFilled,
  TicketDiagonalRegular, TicketDiagonalFilled, ShoppingBagRegular, ShoppingBagFilled, WrenchRegular, WrenchFilled, StoreMicrosoftRegular, HatGraduationRegular, HatGraduationFilled
} from '@fluentui/react-icons'
import { getUnreadCount as getUnreadMsgCount } from './lib/messaging.js'
import { createNotification, broadcastToBusinessUsers } from './lib/push.js'

// ─── ERROR BOUNDARY ───────────────────────────────────────
// Catches ANY React rendering crash and shows a recovery UI
// instead of a blank white page.
// a code file from an older deploy that's gone, or a stylesheet that didn't load
const STALE_FILE = /dynamically imported module|Importing a module script failed|error loading dynamically|Failed to fetch|ChunkLoadError|Load failed|Unable to preload|reading 'default'|_result\.default/i

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }
  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info?.componentStack)
    // a page from an older deploy asks for a file that's gone: reload once and the new version loads
    // (index.html may already be reloading; then this is not a crash, just the update)
    if (STALE_FILE.test(error?.message || '')) {
      if (window.__wandaReloading) return
      try {
        if (!sessionStorage.getItem('wanda_chunk_reload')) {
          sessionStorage.setItem('wanda_chunk_reload', '1')
          window.__wandaReloading = true
          window.location.reload()
          this.forceUpdate()
          return
        }
      } catch { /* storage blocked */ }
    }
    window.dispatchEvent(new CustomEvent('wanda:crash', { detail: `${error?.message || error} @ ${(info?.componentStack || '').trim().split('\n')[0] || ''}` }))
  }
  render() {
    if (this.state.hasError && window.__wandaReloading && STALE_FILE.test(this.state.error?.message || '')) {
      return (
        <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#101317', color: '#E7E9EA', fontFamily: 'Public Sans, sans-serif' }}>
          <p style={{ margin: 0, fontSize: '15px', opacity: 0.8 }}>Updating Wanda…</p>
        </div>
      )
    }
    if (this.state.hasError) {
      const errMsg = this.state.error?.message || 'Unknown error'
      return (
        <div style={{ padding: '2rem', textAlign: 'center', fontFamily: 'Inter, sans-serif', color: '#E7E9EA', background: '#101317', minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <h2 style={{ color: '#E7E9EA', marginBottom: '1rem' }}>Something went wrong</h2>
          <p style={{ color: '#aaa', marginBottom: '0.5rem' }}>We hit a bump. Tap reload to continue.</p>
          <p style={{ color: '#666', fontSize: '12px', marginBottom: '1.5rem', maxWidth: '300px', wordBreak: 'break-word' }}>{errMsg}</p>
          <button onClick={() => {
            window.location.reload();
          }} style={{ padding: '12px 32px', borderRadius: '25px', background: '#E7E9EA', color: '#0F1419', border: 'none', fontSize: '16px', cursor: 'pointer', fontWeight: 600 }}>Reload</button>
        </div>
      )
    }
    return this.props.children
  }
}
import Header from './components/Header.jsx'
import Landing from './components/Landing.jsx'
import PageTransition from './components/PageTransition.jsx'
import SEO from './components/SEO.jsx'
import { SEO_PAGES } from './data/seoPages.js'

// ─── Lazy-loaded routes for code splitting ───
import { lazy, Suspense } from 'react'
const CategorySelector = lazy(() => import('./components/CategorySelector.jsx'))
const GameScreen = lazy(() => import('./components/GameScreen.jsx'))
const ResultsScreen = lazy(() => import('./components/ResultsScreen.jsx'))
const Leaderboard = lazy(() => import('./components/Leaderboard.jsx'))
const About = lazy(() => import('./components/About.jsx'))
const Privacy = lazy(() => import('./components/Privacy.jsx'))
const Challenge = lazy(() => import('./components/Challenge.jsx'))
const Dashboard = lazy(() => import('./components/Dashboard.jsx'))
const PostCards = lazy(() => import('./components/PostCards.jsx'))
const WalletSheet = lazy(() => import('./components/WalletSheet.jsx'))
const ShareMoment = lazy(() => import('./components/ShareMoment.jsx'))
const NotFound = lazy(() => import('./components/NotFound.jsx'))
import { Toaster } from './components/ui/index.jsx'
import CoinFx from './components/CoinFx.jsx'
import MascotLoader from './components/MascotLoader.jsx'
const TriviaGame = lazy(() => import('./components/TriviaGame.jsx'))
const PinPointGame = lazy(() => import('./components/PinPointGame.jsx'))
const Discovery = lazy(() => import('./components/Discovery.jsx'))
const Explore = lazy(() => import('./components/Explore.jsx'))
const ListingDetail = lazy(() => import('./components/ListingDetail.jsx'))
const Getaways = lazy(() => import('./components/Getaways.jsx'))
const TripNew = lazy(() => import('./components/Trips.jsx').then((m) => ({ default: m.TripNew })))
const TripView = lazy(() => import('./components/Trips.jsx').then((m) => ({ default: m.TripView })))
const ClaimPlace = lazy(() => import('./components/ClaimPlace.jsx'))
const PushPrompt = lazy(() => import('./components/PushPrompt.jsx'))
const TeamJoin = lazy(() => import('./components/TeamJoin.jsx'))
const BookingPage = lazy(() => import('./components/BookingPage.jsx'))
const PassLanding = lazy(() => import('./components/PassLanding.jsx'))
const Experiences = lazy(() => import('./components/Experiences.jsx'))
const Guide = lazy(() => import('./components/Guide.jsx'))
const GuideIndex = lazy(() => import('./components/Guide.jsx').then((m) => ({ default: m.GuideIndex })))
const Movies = lazy(() => import('./components/Movies.jsx'))
const MovieDetail = lazy(() => import('./components/MovieDetail.jsx'))
const Learning = lazy(() => import('./components/Learning.jsx'))
const LearningDetail = lazy(() => import('./components/Learning.jsx').then((m) => ({ default: m.LearningDetail })))
const MoviePerson = lazy(() => import('./components/MoviePerson.jsx'))
const Sports = lazy(() => import('./components/Sports.jsx'))
const SportMatch = lazy(() => import('./components/SportPages.jsx').then((m) => ({ default: m.SportMatch })))
const SportTeam = lazy(() => import('./components/SportPages.jsx').then((m) => ({ default: m.SportTeam })))
const ExperienceDetail = lazy(() => import('./components/ExperienceDetail.jsx'))
const ExperienceEdit = lazy(() => import('./components/ExperienceEdit.jsx'))
const ExperienceManage = lazy(() => import('./components/ExperienceManage.jsx'))
const ListBusiness = lazy(() => import('./components/ListBusiness.jsx'))
const ListBusinessLanding = lazy(() => import('./components/ListBusinessLanding.jsx'))
const Handymen = lazy(() => import('./components/Handymen.jsx'))
const BusinessDetail = lazy(() => import('./components/BusinessDetail.jsx'))
const Notifications = lazy(() => import('./components/Notifications.jsx'))
const Auth = lazy(() => import('./components/Auth.jsx'))
const AdminDashboard = lazy(() => import('./components/admin/AdminDashboard.jsx'))
const Flyer = lazy(() => import('./components/Flyer.jsx'))
const CreateEvent = lazy(() => import('./components/CreateEvent.jsx'))
const EventDetail = lazy(() => import('./components/EventDetail.jsx'))
const EventPass = lazy(() => import('./components/EventPass.jsx'))
function InviteLink() {
  const { code } = useParams()
  return <Navigate to={`/auth?mode=signup&ref=${encodeURIComponent(String(code).toUpperCase())}`} replace />
}
function ResponsesRedirect() {
  const { slug } = useParams()
  return <Navigate to={`/pass/${slug}/manage?tab=responses`} replace />
}
const EventManage = lazy(() => import('./components/EventManage.jsx'))
const EventDP = lazy(() => import('./components/EventDP.jsx'))
const LinkUpPage = lazy(() => import('./components/LinkUp.jsx'))
const LinkUpDP = lazy(() => import('./components/LinkUpDP.jsx'))
const EventShort = lazy(() => import('./components/EventShort.jsx'))
const Marketplace = lazy(() => import('./components/Marketplace.jsx'))
const EventCalendar = lazy(() => import('./components/EventCalendar.jsx'))
const Messages = lazy(() => import('./components/Messages.jsx'))
const CallLayer = lazy(() => import('./components/CallLayer.jsx'))
const Profile = lazy(() => import('./components/Profile.jsx'))
const ProfileEdit = lazy(() => import('./components/ProfileEdit.jsx'))
const UserByHandle = lazy(() => import('./components/Mentions.jsx').then((m) => ({ default: m.UserByHandle })))

/** /me: your own profile (or sign in first). */
function MeRedirect({ session, ready }) {
  if (!ready) return null
  return <Navigate to={session?.user?.id ? `/profile/${session.user.id}` : '/auth?redirect=%2Fme'} replace />
}
const Updates = lazy(() => import('./components/Updates.jsx'))
const Search = lazy(() => import('./components/Search.jsx'))
const WandaMap = lazy(() => import('./components/WandaMap.jsx'))
const LoginDrop = lazy(() => import('./components/LoginDrop.jsx'))
const GetWanda = lazy(() => import('./components/GetWanda.jsx'))
import ProfileCompletePrompt from './components/ProfileCompletePrompt.jsx'
import { processDailyLogin } from './engine/xp.js'
import { scheduleNotifChecks, getNotifPermission } from './engine/notifications.js'
import { supabase, getProfile, ensureProfile, syncLocalProgress, repairSession } from './lib/supabase.js'
import { getServerBalance, resetGuestWallet, claimGuestCoins } from './engine/coinEconomy.js'
import { toast } from './lib/share.js'
import { trackPage, setAnalyticsToken } from './lib/analytics.js'
import { newPage, useOffline } from './lib/network.js'
import { notePage } from './lib/nav.js'
import { CALLS_ON } from './lib/calls.js'
import { WifiOffRegular } from '@fluentui/react-icons'

// Dark mode hook: monochrome theme (black/white, no gold)
function useTheme() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('geoquiz_theme')
    if (saved) return saved
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    // the phone's status bar takes the page colour, like X
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#101317' : '#FFFFFF')
    localStorage.setItem('geoquiz_theme', theme)
  }, [theme])
  const toggle = () => setTheme(t => t === 'dark' ? 'light' : 'dark')
  return { theme, toggle }
}

// Splash screen removed: was causing a brief flash before app loads (bad UX)

export default function App() {
  const location = useLocation()
  useEffect(() => { trackPage(location.pathname) }, [location.pathname])
  // no connection: one calm card in place of the page, not "nothing here" or "not found"
  const offline = useOffline()
  const [tries, setTries] = useState(0)
  useEffect(() => { newPage() }, [location.pathname, tries])
  useEffect(() => { notePage(location.pathname + location.search) }, [location.pathname, location.search, location.key])
  const retry = () => setTries((n) => n + 1)
  useEffect(() => {
    if (!offline) return undefined
    const back = () => setTries((n) => n + 1)
    window.addEventListener('online', back)
    return () => window.removeEventListener('online', back)
  }, [offline])
  // a business developer's link (?bd=CODE): keep the code for the shop and event forms
  useEffect(() => { rememberDeveloperCode(location.search) }, [location.search])
  // while the phone keyboard is up the bottom bar steps aside (it used to ride up on the keyboard)
  useEffect(() => {
    if (!navigator.maxTouchPoints) return undefined
    const root = document.documentElement
    const typing = (el) => el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|button|submit|range|file|color|reset|image)$/i.test(el.type)) || el.tagName === 'SELECT')
    const vv = window.visualViewport
    const update = () => root.classList.toggle('kb-open', typing(document.activeElement) || (!!vv && vv.height < window.innerHeight - 150))
    const later = () => setTimeout(update, 50)
    document.addEventListener('focusin', update)
    document.addEventListener('focusout', later)
    vv?.addEventListener('resize', update)
    return () => { document.removeEventListener('focusin', update); document.removeEventListener('focusout', later); vv?.removeEventListener('resize', update); root.classList.remove('kb-open') }
  }, [])
  const GAME_ROUTES = ['/game', '/quiz', '/trivia', '/pinpoint', '/pindrop', '/postcards', '/world']
  const isGamePage = GAME_ROUTES.includes(location.pathname)
  const isAdminPage = location.pathname === '/admin'
  const isStandalonePage = isAdminPage // only admin has its own layout
  const { theme, toggle: toggleTheme } = useTheme()

  const [dailyToast, setDailyToast] = useState(null)
  const [session, setSession] = useState(null)
  // unread messages for the Messages tab (refreshed on each page change)
  const [unreadMsgs, setUnreadMsgs] = useState(0)
  useEffect(() => {
    if (!session?.user?.id) return
    let live = true
    const me = session.user.id
    const refresh = () => getUnreadMsgCount(me).then((n) => { if (live) setUnreadMsgs(n || 0) }).catch(() => {})
    refresh()
    // a new message arrives, or a chat is read: the count follows
    window.addEventListener('wanda:messages-changed', refresh)
    window.addEventListener('wanda:messages-read', refresh)
    return () => { live = false; window.removeEventListener('wanda:messages-changed', refresh); window.removeEventListener('wanda:messages-read', refresh) }
  }, [session?.user?.id, location.pathname])
  const [authReady, setAuthReady] = useState(false)
  const [walletTab, setWalletTab] = useState(null) // null = closed, 'coins' | 'naira'

  // the wallet can be opened from anywhere via openTopUp(tab) (src/lib/topup.js)
  useEffect(() => {
    const open = (e) => setWalletTab(e.detail?.tab || 'naira')
    window.addEventListener('wanda:topup', open)
    return () => window.removeEventListener('wanda:topup', open)
  }, [])
  const [profile, setProfile] = useState(null)
  useEffect(() => {
    const onUpdate = (e) => { if (e.detail) setProfile((p) => (p && p.id === e.detail.id ? { ...p, ...e.detail } : p)) }
    window.addEventListener('wanda:profile-updated', onUpdate)
    return () => window.removeEventListener('wanda:profile-updated', onUpdate)
  }, [])

  async function handleAuthUser(user) {
    try {
      // ensureProfile: checks if profile exists, creates it if not
      const p = await ensureProfile(user)
      // the server wallet replaces the guest play balance, then coins won while signed out are added
      getServerBalance().then(() => { const won = claimGuestCoins(); if (won > 0) toast(`${won} coins you won before signing in are now in your wallet`) })
      setProfile(p)
      // a friend's invite code, saved at sign-up, is claimed once the account exists
      try {
        const ref = localStorage.getItem('wanda_ref_code')
        if (ref) supabase.rpc('claim_referral', { p_code: ref }).then(({ data, error }) => { if (!error && data && (data.success || data.reason !== 'sign_in')) localStorage.removeItem('wanda_ref_code') }, () => {})
      } catch { /* storage blocked */ }

      // Send welcome notifications for brand-new users
      const isNew = !localStorage.getItem('wanda_welcomed_' + user.id)
      if (isNew && p) {
        localStorage.setItem('wanda_welcomed_' + user.id, '1')
        // Fire welcome notifications (non-blocking, wrapped in try-catch)
        try {
          createNotification(user.id, { type: 'info', title: 'Welcome to Wanda!', body: 'You just joined Nigeria\'s most exciting exploration platform. Let\'s get started!', link: '/' }).catch(() => {})
          setTimeout(() => createNotification(user.id, { type: 'info', title: 'Explore Nigeria', body: 'Discover restaurants, hotels, attractions across Nigeria with interactive maps.', link: '/explore' }).catch(() => {}), 500)
          setTimeout(() => createNotification(user.id, { type: 'info', title: 'Play and Win', body: 'GeoQuiz, Trivia, PostCards, Pin Drop and Wanda World. Earn XP and coins and climb the leaderboard.', link: '/play' }).catch(() => {}), 1000)
          setTimeout(() => createNotification(user.id, { type: 'info', title: 'Events and Passes', body: 'RSVP to events, download your event pass, and connect with other attendees.', link: '/pass' }).catch(() => {}), 1500)
          setTimeout(() => createNotification(user.id, { type: 'info', title: 'Open a shop', body: 'Own a business? Open a shop on Wanda so people can find you, message you and pay you.', link: '/list-your-business' }).catch(() => {}), 2000)
        } catch { /* welcome notifications are never critical */ }
      }

      // Check for app updates and notify (once per version)
      try {
        const res = await fetch('/version.json?t=' + Date.now())
        const ver = await res.json()
        const lastSeen = localStorage.getItem('wanda_last_version')
        if (lastSeen && lastSeen !== ver.version && p) {
          createNotification(user.id, {
            type: 'info',
            title: 'Wanda just got better!',
            body: 'New games, a new Home and Updates, and faster pictures. Have a look around.',
            link: '/notifications'
          }).catch(() => {})
        }
        localStorage.setItem('wanda_last_version', ver.version)
      } catch { /* version check is non-critical */ }

      // send XP earned on this device and take the account's total (every sign-in, every device)
      if (p) {
        await syncLocalProgress(user.id)
        // Re-fetch to get updated XP
        try {
          const updated = await getProfile(user.id)
          setProfile(updated)
        } catch { /* use what we have */ }
      }

      // One-time broadcast: notify all business users to update profiles
      // This runs once per device after deploy, the first admin/user who loads triggers it
      const broadcastKey = 'wanda_biz_broadcast_v5'
      if (!localStorage.getItem(broadcastKey) && p?.role === 'admin') {
        localStorage.setItem(broadcastKey, '1')
        broadcastToBusinessUsers().catch(() => {})
      }
    } catch (err) {
      console.warn('handleAuthUser error:', err.message)
      // Last resort fallback: at least show something
      setProfile({
        id: user.id,
        email: user.email || '',
        username: user.user_metadata?.username || user.email?.split('@')[0] || 'Explorer',
        full_name: user.user_metadata?.full_name || user.user_metadata?.name || '',
        avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || '',
        role: 'user',
        total_xp: 0,
        streak_days: 0,
        level: 1,
      })
    }
  }

  // Auth & Profile management
  useEffect(() => {
    let authDone = false
    const markReady = () => {
      if (!authDone) {
        authDone = true
        setAuthReady(true)
        // Dismiss splash screen once auth check is done
        requestAnimationFrame(() => {
          if (window.__dismissSplash) window.__dismissSplash()
        })
      }
    }

    if (!supabase) {
      // No Supabase configured: skip auth, dismiss splash
      markReady()
      return
    }

    // Check initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setAnalyticsToken(session?.access_token)
      if (session?.user) handleAuthUser(session.user)
      markReady()
      // a stored session the server rejects is renewed, or cleared with a clear message
      if (session) {
        repairSession(session).then((ok) => {
          if (!ok) toast('Your sign-in expired. Please sign in again.')
        }).catch(() => {})
      }
    }).catch(err => {
      console.warn('[Auth] getSession failed:', err)
      markReady()
    })

    // Listen for ALL auth changes (login, signup, OAuth callback, token refresh)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      setAnalyticsToken(session?.access_token)
      if (session?.user) {
        handleAuthUser(session.user)
      } else {
        setProfile(null)
        if (event === 'SIGNED_OUT') resetGuestWallet()
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  /**
   * Called after ANY successful auth. Guarantees a profile exists.
   * This is the safety net, if the DB trigger failed, this creates the profile.
   */
 

  // Process daily login XP
  /* eslint-disable react-hooks/set-state-in-effect */
  // the daily XP and streak count only for signed-in people (guests on the sign-in page saw it too)
  const signedIn = !!session?.user?.id
  useEffect(() => {
    if (!signedIn) return undefined
    const result = processDailyLogin()
    let t
    if (!result.alreadyLoggedIn) {
      setDailyToast(result)
      t = setTimeout(() => setDailyToast(null), 4000)
    }
    // Start notification scheduler
    if (getNotifPermission() === 'granted') scheduleNotifChecks()
    return () => clearTimeout(t)
  }, [signedIn])
  /* eslint-enable react-hooks/set-state-in-effect */  

  return (
    <ErrorBoundary>
    <div className={`app ${isGamePage ? 'fullscreen-game' : ''}`}>
      {/* Splash screen removed */}

      {/* Daily login XP toast */}
      {dailyToast && !isGamePage && (
        <div className="daily-toast">
          <div className="daily-toast-inner">
            {dailyToast.streakSaved
              ? <span>Streak saved! {dailyToast.streakDays} days ({dailyToast.freezesLeft} freezes left)</span>
              : <span>+{dailyToast.totalXPEarned} XP · {dailyToast.streakDays} day streak</span>
            }
          </div>
        </div>
      )}

      {!isGamePage && !isStandalonePage && <Header theme={theme} toggleTheme={toggleTheme} session={session} profile={profile} unreadMsgs={unreadMsgs} />}
      {/* today's question: 10 seconds after Wanda opens, on any page, held back during games, sign-in and payments */}
      {!isAdminPage && <Suspense fallback={null}><LoginDrop signedIn={!!session?.user?.id} paused={isGamePage || /^\/(auth|onboarding|book\/|pass\/[^/]+\/ticket)/.test(location.pathname) || location.pathname.startsWith('/auth')} /></Suspense>}
      {!isAdminPage && <Suspense fallback={null}><GetWanda signedIn={!!session?.user?.id} authReady={authReady} paused={isGamePage || /^\/(auth|onboarding|book\/|pass\/[^/]+\/ticket)/.test(location.pathname) || location.pathname.startsWith('/auth')} /></Suspense>}
      {/* ═══ APP NAVIGATION, shows on ALL pages except games/admin ═══ */}
      {!isGamePage && !isStandalonePage && (
        <nav className="mobile-tab-bar" aria-label="Main navigation">
          <Link to="/" className="tab-brand" aria-label="Wanda home">
            <img src="/wanda-logo.png?v=2" alt="" />
          </Link>
          <Link to="/" className={`tab-item ${location.pathname === '/' ? 'active' : ''}`}>
            <span className="tab-icon">{location.pathname === '/' ? <HomeFilled fontSize={24} /> : <HomeRegular fontSize={24} />}</span>
            <span className="tab-label">Home</span>
          </Link>
          <Link to="/explore" className={`tab-item ${location.pathname.startsWith('/explore') ? 'active' : ''}`}>
            <span className="tab-icon">{location.pathname.startsWith('/explore') ? <CompassNorthwestFilled fontSize={24} /> : <CompassNorthwestRegular fontSize={24} />}</span>
            <span className="tab-label">Explore</span>
          </Link>
          {/* Games and Wanda World share one button; the Play hub opens both */}
          <Link to="/play" className={`tab-item tab-item--world ${location.pathname === '/play' ? 'active' : ''}`}>
            <span className="tab-icon">{location.pathname === '/play' ? <PlayCircleFilled fontSize={24} /> : <PlayCircleRegular fontSize={24} />}</span>
            <span className="tab-label">Games</span>
          </Link>
          <Link to="/pass" className={`tab-item ${location.pathname === '/pass' || location.pathname.startsWith('/pass/') ? 'active' : ''}`}>
            <span className="tab-icon">{location.pathname === '/pass' || location.pathname.startsWith('/pass/') ? <TicketDiagonalFilled fontSize={24} /> : <TicketDiagonalRegular fontSize={24} />}</span>
            <span className="tab-label">Events</span>
          </Link>
          <Link to="/handymen" className={`tab-item tab-desktop ${location.pathname === '/handymen' ? 'active' : ''}`}>
            <span className="tab-icon">{location.pathname === '/handymen' ? <WrenchFilled fontSize={24} /> : <WrenchRegular fontSize={24} />}</span>
            <span className="tab-label">Artisans</span>
          </Link>
          <Link to="/learn" className={`tab-item tab-desktop ${location.pathname.startsWith('/learn') ? 'active' : ''}`}>
            <span className="tab-icon">{location.pathname.startsWith('/learn') ? <HatGraduationFilled fontSize={24} /> : <HatGraduationRegular fontSize={24} />}</span>
            <span className="tab-label">Learning</span>
          </Link>
          {/* Marketplace has the tab; search and messages are icons in the top bar */}
          <Link to="/market" className={`tab-item ${location.pathname.startsWith('/market') ? 'active' : ''}`}>
            <span className="tab-icon">{location.pathname.startsWith('/market') ? <ShoppingBagFilled fontSize={24} /> : <ShoppingBagRegular fontSize={24} />}</span>
            <span className="tab-label">Market</span>
          </Link>
          <Link to="/list-your-business" className="tab-cta"><StoreMicrosoftRegular fontSize={20} /> List your business</Link>
        </nav>
      )}
      {!isGamePage && !isStandalonePage && session && <Suspense fallback={null}><PushPrompt signedIn={!!session} /></Suspense>}
      <Toaster />
      <Suspense fallback={null}><ShareMoment userId={session?.user?.id || null} /></Suspense>
      <CoinFx />
      {walletTab && <Suspense fallback={null}><WalletSheet tab={walletTab} onClose={() => setWalletTab(null)} /></Suspense>}
      {session && profile && <ProfileCompletePrompt session={session} profile={profile} />}
      {CALLS_ON && session?.user?.id && <Suspense fallback={null}><CallLayer session={session} /></Suspense>}
      <main className={isGamePage ? 'app-main-full' : isStandalonePage ? '' : 'app-main'}>
        {offline && !isGamePage && (
          <div className="ui-empty app-offline" role="alert">
            <div className="ui-empty-icon"><WifiOffRegular /></div>
            <h2>You’re offline</h2>
            <p>Check your connection and try again.</p>
            <button type="button" className="ui-btn ui-btn--primary" onClick={retry}>Try again</button>
          </div>
        )}
        <div style={{ display: offline && !isGamePage ? 'none' : 'contents' }}>
        <PageTransition>
          <Suspense fallback={<MascotLoader title="On the way…" />}>
          <Routes key={tries}>
            <Route path="/" element={<><SEO {...SEO_PAGES.home} /><Landing session={session} profile={profile} /></>} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/explore/:id/claim" element={<><SEO title="Claim this business" description="Run this place? Claim it on Wanda to manage it, reply to customers and take payments." noIndex /><ClaimPlace /></>} />
            <Route path="/explore/:id" element={<><SEO title="Explore" description="Discover this listing on Wanda." /><ListingDetail /></>} />
            <Route path="/play" element={<><SEO {...SEO_PAGES.play} /><CategorySelector session={session} /></>} />
            <Route path="/game" element={<><SEO title="GeoQuiz" description="Read the clue and pin the place on the map. Test your Lagos and Nigeria geography and earn Wanda Coins." noIndex /><GameScreen /></>} />
            <Route path="/quiz" element={<><SEO title="Quiz" description="Answer geography questions about Nigeria." noIndex /><GameScreen /></>} />
            <Route path="/results" element={<><SEO title="Results" description="See how you scored on the quiz!" noIndex /><ResultsScreen /></>} />
            <Route path="/leaderboard" element={<><SEO {...SEO_PAGES.leaderboard} /><Leaderboard /></>} />
            <Route path="/about" element={<><SEO {...SEO_PAGES.about} /><About /></>} />
            <Route path="/privacy" element={<><SEO title="Privacy policy" description="What Wanda collects when you use it, why, who handles it, and how to get it changed or removed." /><Privacy /></>} />
            <Route path="/challenge" element={<><SEO title="Daily Challenge" description="Take on today's geography challenge and compete with other players." /><Challenge /></>} />
            <Route path="/dashboard" element={<><SEO {...SEO_PAGES.dashboard} /><Dashboard session={session} profile={profile} /></>} />
            <Route path="/postcards" element={<><SEO title="Postcards" description="Collect beautiful digital postcards of Nigerian landmarks and places." /><PostCards /></>} />
            <Route path="/trivia" element={<><SEO {...SEO_PAGES.trivia} /><TriviaGame /></>} />
            {/* Wanda World is shelved (24 Nov 2026): its questions now live in Trivia. The code stays in src/world. */}
            <Route path="/world" element={<Navigate to="/play" replace />} />
            <Route path="/pindrop" element={<><SEO title="Pin Drop" description="Drop a pin on Lagos landmarks and places across Nigeria. Find them, collect their postcards and earn Wanda Coins." /><PinPointGame /></>} />
            <Route path="/pinpoint" element={<Navigate to="/pindrop" replace />} />
            <Route path="/discovery" element={<><SEO {...SEO_PAGES.discovery} /><Discovery /></>} />
            <Route path="/map" element={<><SEO title="Wanda Map" description="Explore businesses, ferries, BRT and rail on the map" /><WandaMap /></>} />
            <Route path="/pass/calendar" element={<><SEO title="Events calendar" description="What's on in Lagos and Nigeria: events, public holidays and festivals. Plan events and appointments." /><EventCalendar /></>} />
            <Route path="/guide" element={<GuideIndex />} />
            <Route path="/guide/:slug" element={<Guide />} />
            <Route path="/movies" element={<Movies />} />
            <Route path="/learn" element={<Learning />} />
            <Route path="/learn/:slug" element={<LearningDetail />} />
            <Route path="/sports" element={<Sports />} />
            <Route path="/sports/match/:id" element={<SportMatch />} />
            <Route path="/sports/team/:slug" element={<SportTeam />} />
            <Route path="/movies/people/:slug" element={<MoviePerson />} />
            <Route path="/movies/:slug" element={<MovieDetail />} />
            <Route path="/getaways/plan" element={<><SEO title="Plan a getaway" description="Plan a family trip, a getaway with friends, a couple’s escape, a solo trip or a private tour in Nigeria: dates, how many are coming and the cost, with everyone paying their share bit by bit." noIndex /><TripNew /></>} />
            <Route path="/getaway/:code" element={<><SEO title="Getaway" description="A getaway planned on Wanda: join, see the plan and pay your share bit by bit." noIndex /><TripView /></>} />
            <Route path="/trips/new" element={<><SEO title="Plan a trip" description="Plan a trip to a place in Nigeria: dates, how many are coming and what it costs, with everyone paying their share bit by bit." noIndex /><TripNew /></>} />
            <Route path="/trip/:code" element={<><SEO title="Trip" description="A trip planned on Wanda: join, see the plan and pay your share bit by bit." noIndex /><TripView /></>} />
            <Route path="/getaways" element={<Getaways />} />
            <Route path="/experiences" element={<><SEO fullTitle="Experiences in Lagos: Beach Days, Tours, Art, Live Music & Adventures | Wanda" description="Things to do in Lagos: Tarkwa Bay, the Lekki canopy walk, Nike Art Gallery, Kalakuta Museum, Badagry and more, with what each costs, when it's open and how to go." /><Experiences /></>} />
            <Route path="/experiences/new" element={<><SEO title="List an experience" description="Take bookings for your boat cruise, tour, class or beach day on Wanda." noIndex /><ExperienceEdit /></>} />
            <Route path="/experiences/:slug/edit" element={<><SEO title="Edit experience" noIndex /><ExperienceEdit /></>} />
            <Route path="/experiences/:slug/manage" element={<ExperienceManage />} />
            <Route path="/experiences/:slug" element={<><SEO title="Experience" description="Book this experience on Wanda." /><ExperienceDetail /></>} />
            <Route path="/pass/create" element={<><SEO title="Create Event" description="Create and publish your event on Wanda." noIndex /><CreateEvent /></>} />
            <Route path="/book/:slug" element={<><SEO title="Book a time" description="Pick a free time and book it on Wanda." /><BookingPage /></>} />
            <Route path="/pass/:slug/team" element={<><SEO title="Join the team" description="Help run an event on Wanda." noIndex /><TeamJoin /></>} />
            <Route path="/market" element={<><SEO title="Marketplace" description="Made in Nigeria, by Nigerians: products from makers on Wanda." /><Marketplace /></>} />
            <Route path="/pass/:slug/responses" element={<ResponsesRedirect />} />
            <Route path="/pass/:slug/manage" element={<><SEO title="Manage event" description="Run your event on Wanda." noIndex /><EventManage /></>} />
            <Route path="/linkup/:code/dp" element={<><SEO title="Link-up picture" description="Show who's coming." noIndex /><LinkUpDP /></>} />
            <Route path="/linkup/:code" element={<><SEO title="Link up" description="Plan it together on Wanda: who's in, tickets and where to meet." noIndex /><LinkUpPage /></>} />
            <Route path="/pass/:slug/dp" element={<><SEO title="I'm going" description="Make your I'm going picture for this event." noIndex /><EventDP /></>} />
            <Route path="/e/:code" element={<EventShort />} />
            <Route path="/pass/:slug/ticket" element={<><SEO title="Event Ticket" description="Your Wanda event ticket." noIndex /><EventPass /></>} />
            <Route path="/pass/:slug" element={<><SEO title="Event Details" description="View event details, get tickets, and RSVP on Wanda." /><EventDetail /></>} />
            <Route path="/pass" element={<><SEO {...SEO_PAGES.pass} /><PassLanding /></>} />
            <Route path="/list-your-business" element={<><SEO {...SEO_PAGES.listBusiness} /><ListBusinessLanding /></>} />
            <Route path="/list-your-business/form" element={<><SEO title="Business Registration" description="Submit your business details to get listed on Wanda." noIndex /><ListBusiness /></>} />
            <Route path="/handymen" element={<><SEO {...SEO_PAGES.handymen} /><Handymen /></>} />
            <Route path="/business/:id" element={<><SEO title="Business" description="View business details, ratings, and contact info on Wanda." /><BusinessDetail /></>} />
            <Route path="/brand/:slug" element={<><SEO title="Brand" description="An official, verified brand on Wanda." /><BusinessDetail /></>} />
            <Route path="/messages" element={<><SEO title="Messages" description="Your direct messages on Wanda." noIndex /><Messages session={session} /></>} />
            <Route path="/messages/:conversationId" element={<><SEO title="Chat" description="Direct message conversation on Wanda." noIndex /><Messages session={session} /></>} />
            <Route path="/me" element={<MeRedirect session={session} ready={authReady} />} />
            <Route path="/profile/edit" element={<><SEO title="Edit profile" description="Edit your Wanda profile." noIndex /><ProfileEdit /></>} />
            <Route path="/journey" element={<Navigate to="/play#rewards" replace />} />
            <Route path="/u/:username" element={<UserByHandle />} />
            <Route path="/profile/:userId" element={<><SEO title="Profile" description="User profile on Wanda." /><Profile session={session} /></>} />
            <Route path="/updates" element={<><SEO title="Updates" description="New stock, promos and news from shops and people around Lagos." /><Updates session={session} profile={profile} /></>} />
            <Route path="/updates/:id" element={<><SEO title="Update" description="An update on Wanda." /><Updates session={session} profile={profile} /></>} />
            <Route path="/notifications" element={<><SEO title="Notifications" description="Your Wanda notifications." noIndex /><Notifications session={session} /></>} />
            <Route path="/search" element={<><SEO title="Search" description="Search people, places, shops, events and services on Wanda." noIndex /><Search /></>} />
            <Route path="/auth" element={<><SEO {...SEO_PAGES.auth} /><Auth /></>} />
            <Route path="/flyer" element={<Navigate to="/invite" replace />} />
            <Route path="/invite" element={<><SEO title="Invite friends" description="Share your Wanda promo code. Invite 10 friends to win." noIndex /><Flyer /></>} />
            <Route path="/i/:code" element={<InviteLink />} />
            <Route path="/admin" element={<><SEO {...SEO_PAGES.admin} /><AdminDashboard session={session} profile={profile} /></>} />
            <Route path="*" element={<><SEO title="Page not found" description="This page does not exist on Wanda." noIndex /><NotFound /></>} />
          </Routes>
          </Suspense>
        </PageTransition>
        </div>
      </main>
      {!isGamePage && !isStandalonePage && (
        <footer className="app-footer">
          <div className="af-brand"><img src="/wanda-logo.png?v=2" alt="" width="28" height="28" /><b>Wanda</b><span>Discover Nigeria</span></div>
          <nav className="af-links" aria-label="Footer">
            <Link to="/explore">Explore</Link><Link to="/pass">Events</Link><Link to="/market">Marketplace</Link><Link to="/handymen">Find artisans</Link>
            <Link to="/list-your-business">List your business</Link><Link to="/invite">Invite &amp; win</Link><Link to="/about">About</Link><Link to="/privacy">Privacy</Link>
          </nav>
          <p className="af-by">By <a href="https://wa.me/2348184495633" target="_blank" rel="noopener noreferrer">WhiteArts Technologies</a> &middot; <a href="mailto:donghinny91@gmail.com">Contact</a></p>
        </footer>
      )}
    </div>
    </ErrorBoundary>
  )
}
