import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { signOut, isAdmin } from '../lib/supabase.js'
import { img } from '../lib/imageOptimizer.js'
import { getUnreadCount, subscribeToNotifications } from '../lib/push.js'

import {
  CompassNorthwestRegular, AlertRegular, WeatherMoonRegular, SettingsRegular, StoreMicrosoftRegular, PersonRegular, SignOutRegular, DismissRegular, ShareRegular, MegaphoneRegular, CalendarLtrRegular,
  ChatRegular, ChatFilled, SparkleRegular, WalletRegular, ReceiptRegular, HeartRegular, CalendarRegular, ShieldPersonRegular,
} from '@fluentui/react-icons'
import { getLevel } from '../engine/xp.js'
import './menu.css'

// Initial avatars are monochrome (brand): black on light, white on dark. Kept as a function for callers.
function nameGradient() {
  return 'var(--text)'
}

/** Get first letter of name, uppercase */
function initial(name) {
  return (name || '?').charAt(0).toUpperCase()
}

/** Profile image or first-letter fallback */
function ProfileImg({ profile, size = 36, className = '' }) {
  const url = profile?.avatar_url
  const [failed, setFailed] = useState(null) // the url that failed to load
  const isImage = url && url.startsWith('http') && failed !== url
  const name = profile?.username || profile?.full_name || profile?.email || '?'
  if (isImage) {
    return <img src={img(url, size)} alt="" className={`pi-img ${className}`} style={{ width: size, height: size }} onError={() => setFailed(url)} />
  }
  return (
    <div className={`pi-initial ${className}`} style={{ width: size, height: size, background: nameGradient(name) }}>
      {initial(name)}
    </div>
  )
}

// The menu, grouped like X's: you and your money, things to discover, business, then settings.
// Messages and alerts are top-bar icons; Home, Explore, Games, Events and Search are tabs.
const MENU_GROUPS = [
  { id: 'you', signedIn: true, items: [
    { to: '/me', label: 'Profile', icon: <PersonRegular /> },
    { to: '/dashboard?tab=wallet', label: 'Wallet', icon: <WalletRegular /> },
    { to: '/dashboard?tab=orders', label: 'Orders', icon: <ReceiptRegular /> },
    { to: '/dashboard?tab=saved', label: 'Saved places', icon: <HeartRegular /> },
    { to: '/dashboard?tab=events', label: 'My events', icon: <CalendarRegular /> },
  ] },
  { id: 'discover', items: [
    { to: '/updates', label: 'Updates', icon: <MegaphoneRegular /> },
    { to: '/experiences', label: 'Things to do', icon: <SparkleRegular /> },
    { to: '/discovery', label: 'Discovery', icon: <CompassNorthwestRegular /> },
    { to: '/pass/calendar', label: 'Events calendar', icon: <CalendarLtrRegular /> },
    { to: '/invite', label: 'Invite & win', icon: <ShareRegular /> },
  ] },
  { id: 'business', items: [
    { to: '/list-your-business', label: 'Open a shop', icon: <StoreMicrosoftRegular /> },
  ] },
]

// a sideways swipe that should open the menu: rightwards, clearly more across than down, and not
// on something that scrolls sideways itself (rows of cards, maps, sliders)
function scrollsSideways(x, y) {
  // everything under the finger, so an image or overlay on top of a row can't hide the row
  for (const top of document.elementsFromPoint(x, y)) {
    for (let n = top; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      if (n.matches?.('.leaflet-container, input, textarea, select, [role="slider"], [data-no-swipe]')) return { el: null }
      const cs = getComputedStyle(n)
      if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && n.scrollWidth > n.clientWidth + 2) return { el: n }
    }
  }
  return null
}

export default function Header({ theme, toggleTheme, session, profile, unreadNotifs = 0, unreadMsgs = 0 }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [localUnread, setLocalUnread] = useState(unreadNotifs)
  const drawerRef = useRef(null)

  const admin = isAdmin(profile)

  // Fetch unread count on mount
  useEffect(() => {
    if (session?.user?.id) {
      getUnreadCount().then(c => setLocalUnread(c))
    }
  }, [session?.user?.id, pathname])

  // Real-time notification subscription
  useEffect(() => {
    if (!session?.user?.id) return
    const channel = subscribeToNotifications(session.user.id, (n) => {
      if (n?.type !== 'message') setLocalUnread(prev => prev + 1) // messages count on the Messages icon
    })
    return () => { if (channel) channel.unsubscribe() }
  }, [session?.user?.id])

  // a new count from the app replaces ours; a new page closes the drawer
  const [seen, setSeen] = useState({ unreadNotifs, pathname })
  if (seen.unreadNotifs !== unreadNotifs || seen.pathname !== pathname) {
    if (seen.unreadNotifs !== unreadNotifs) setLocalUnread(unreadNotifs)
    if (seen.pathname !== pathname) setMenuOpen(false)
    setSeen({ unreadNotifs, pathname })
  }

  // On Home, Back opens the menu instead of leaving the app (phones and the installed app, like X).
  // A same-URL history entry is the "guard"; Back pops it, we open the menu, and a second Back leaves.
  useEffect(() => {
    const phoneLike = window.matchMedia?.('(display-mode: standalone)').matches || window.innerWidth < 768
    if (pathname !== '/' || !phoneLike || menuOpen || window.history.state?.homeGuard) return
    window.history.pushState({ ...window.history.state, homeGuard: true }, '', window.location.href)
  }, [pathname, menuOpen])
  useEffect(() => {
    const onPop = (e) => {
      if (window.location.pathname === '/' && !e.state?.homeGuard && pathname === '/') setMenuOpen(true)
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [pathname])

  // Close drawer on ESC
  useEffect(() => {
    if (!menuOpen) return
    const handler = (e) => { if (e.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [menuOpen])

  function handleMenuNav(item) {
    setMenuOpen(false)
    // already there: switch in place instead of stacking another history entry
    navigate(item.to, { replace: pathname + window.location.search === item.to })
  }

  // phones: a swipe to the right opens the menu (from the left edge, or across the page), like X.
  // Swiping left on the open menu closes it. The browser's own swipe-to-go-back is turned off in CSS.
  useEffect(() => {
    if (!(navigator.maxTouchPoints > 0 || 'ontouchstart' in window)) return undefined
    let start = null
    const down = (e) => {
      if (e.touches.length !== 1 || document.querySelector('[aria-modal="true"]:not(.menu-drawer)')) { start = null; return }
      const t = e.touches[0]
      const edge = t.clientX < 24
      start = { x: t.clientX, y: t.clientY, edge, blocked: !edge && !menuOpen ? scrollsSideways(t.clientX, t.clientY) : null, done: false }
      // keep Safari's edge swipe from going back a page: the menu opens instead
      if (edge && !menuOpen) e.preventDefault()
    }
    const move = (e) => {
      if (!start) return
      const t = e.touches[0]
      const dx = t.clientX - start.x, dy = t.clientY - start.y
      if (start.blocked) {
        // a row of cards scrolls itself; at its first or last card the swipe stops there, it isn't Back
        const el = start.blocked.el
        const stuck = el && ((dx > 0 && el.scrollLeft <= 0) || (dx < 0 && el.scrollLeft + el.clientWidth >= el.scrollWidth - 1))
        if (stuck && Math.abs(dx) > Math.abs(dy) && e.cancelable) e.preventDefault()
        return
      }
      if (!start.done && Math.abs(dy) > 30 && Math.abs(dy) > Math.abs(dx)) { start = null; return }
      // a sideways swipe is ours: the browser mustn't turn it into Back or Forward
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) && e.cancelable) e.preventDefault()
      if (start.done) return
      if (!menuOpen && dx > (start.edge ? 30 : 70) && Math.abs(dx) > Math.abs(dy) * 1.8) { start.done = true; setMenuOpen(true) }
      if (menuOpen && dx < -60 && Math.abs(dx) > Math.abs(dy) * 1.5) { start.done = true; setMenuOpen(false) }
    }
    const up = () => { start = null }
    window.addEventListener('touchstart', down, { passive: false })
    window.addEventListener('touchmove', move, { passive: false })
    window.addEventListener('touchend', up)
    window.addEventListener('touchcancel', up)
    return () => {
      window.removeEventListener('touchstart', down); window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', up); window.removeEventListener('touchcancel', up)
    }
  }, [menuOpen])

  // an open menu holds the page still underneath
  useEffect(() => {
    if (!menuOpen) return undefined
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    drawerRef.current?.focus()
    return () => { document.body.style.overflow = before }
  }, [menuOpen])

  async function handleSignOut() {
    setMenuOpen(false)
    await signOut()
    navigate('/')
  }

  const displayName = profile?.full_name || profile?.username || 'Explorer'
  const level = profile?.level || getLevel(profile?.total_xp || 0)
  const here = (to) => (to.includes('?') ? pathname + window.location.search === to : pathname === to)

  return (
    <>
      {/* ═══ TOP HEADER ═══ */}
      <header className="header">
        {/* Left: Logo always */}
        <Link to="/" className="header-logo">
          <img src="/wanda-logo.png?v=2" alt="Wanda" className="header-logo-img" />
        </Link>

        {/* Desktop nav links */}
        <nav className="header-nav desktop-nav">
          <Link to="/" className={pathname === '/' ? 'active' : ''}>Home</Link>
          <Link to="/explore" className={pathname.startsWith('/explore') ? 'active' : ''}>Explore</Link>
          <Link to="/play" className={pathname === '/play' ? 'active' : ''}>Games</Link>
          <Link to="/pass" className={pathname === '/pass' ? 'active' : ''}>Events</Link>
          <Link to="/handymen" className={pathname === '/handymen' ? 'active' : ''}>Services</Link>
          <Link to="/list-your-business" className={pathname === '/list-your-business' ? 'active' : ''}>List Business</Link>
          {admin && <Link to="/admin" className={pathname === '/admin' ? 'active' : ''} style={{ color: '#a78bfa', display: 'flex', alignItems: 'center', gap: '0.2rem' }}><SettingsRegular fontSize={16} /> CMS</Link>}
        </nav>

        {/* Right: Notifications + Profile (opens drawer) or Sign In */}
        <div className="header-right">
          {session ? (
            <>
              <Link to="/messages" className={`header-icon-btn ${pathname.startsWith('/messages') ? 'active' : ''}`} aria-label={unreadMsgs > 0 ? `Messages, ${unreadMsgs} unread` : 'Messages'} style={{ position: 'relative' }}>
                {pathname.startsWith('/messages') ? <ChatFilled fontSize={22} /> : <ChatRegular fontSize={22} />}
                {unreadMsgs > 0 && <span className="header-badge">{unreadMsgs > 9 ? '9+' : unreadMsgs}</span>}
              </Link>
              <Link to="/notifications" className="header-icon-btn" aria-label="Notifications" style={{ position: 'relative' }}>
                <AlertRegular fontSize={22} />
                {localUnread > 0 && <span className="header-badge">{localUnread > 9 ? '9+' : localUnread}</span>}
              </Link>
              <button className="header-menu-btn header-profile-btn" onClick={() => setMenuOpen(true)} aria-label="Profile menu">
                <ProfileImg profile={profile} size={34} />
              </button>
            </>
          ) : (
            <Link to="/auth" className="header-signin">Sign In</Link>
          )}
        </div>
      </header>

      {/* ═══ MENU: slides in from the left, like X ═══ */}
      <div className={`mx-overlay ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(false)} aria-hidden="true" />
      <nav className={`menu-drawer mx-drawer ${menuOpen ? 'open' : ''}`} ref={drawerRef} aria-label="Menu" aria-hidden={!menuOpen} tabIndex={-1} inert={!menuOpen}>
        <div className="mx-top">
          {session ? (
            <button type="button" className="mx-me" onClick={() => handleMenuNav({ to: '/me' })}>
              <ProfileImg profile={profile} size={48} className="menu-avatar" />
              <span className="mx-me-text">
                <b>{displayName}</b>
                {profile?.username && <small>@{profile.username}</small>}
                <small className="mx-me-stats">Level {level} · {(profile?.total_xp || 0).toLocaleString('en-NG')} XP</small>
              </span>
            </button>
          ) : (
            <div className="mx-guest">
              <b>Welcome to Wanda</b>
              <small>Sign in to keep your coins, message shops and get your passes.</small>
              <button type="button" className="ui-btn ui-btn--primary" onClick={() => handleMenuNav({ to: '/auth' })}>Sign in</button>
            </div>
          )}
          <button type="button" className="mx-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><DismissRegular /></button>
        </div>

        {MENU_GROUPS.filter((g) => !g.signedIn || session).map((g) => (
          <div key={g.id} className="mx-group">
            {g.items.map((item) => (
              <button key={item.label} type="button" className={`mx-item ${here(item.to) ? 'active' : ''}`} onClick={() => handleMenuNav(item)} aria-current={here(item.to) ? 'page' : undefined}>
                <span className="mx-ic" aria-hidden="true">{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        ))}

        <div className="mx-group mx-group--end">
          {session && (
            <button type="button" className={`mx-item ${here('/dashboard?tab=account') ? 'active' : ''}`} onClick={() => handleMenuNav({ to: '/dashboard?tab=account' })}>
              <span className="mx-ic" aria-hidden="true"><SettingsRegular /></span><span>Settings</span>
            </button>
          )}
          <button type="button" className="mx-item" role="switch" aria-checked={theme === 'dark'} onClick={() => toggleTheme()}>
            <span className="mx-ic" aria-hidden="true"><WeatherMoonRegular /></span><span>Dark mode</span>
            <i className={`mx-switch ${theme === 'dark' ? 'on' : ''}`} aria-hidden="true" />
          </button>
          {admin && (
            <button type="button" className={`mx-item ${pathname === '/admin' ? 'active' : ''}`} onClick={() => handleMenuNav({ to: '/admin' })}>
              <span className="mx-ic" aria-hidden="true"><ShieldPersonRegular /></span><span>CMS admin</span>
            </button>
          )}
          {session && (
            <button type="button" className="mx-item mx-signout" onClick={handleSignOut}>
              <span className="mx-ic" aria-hidden="true"><SignOutRegular /></span><span>Sign out</span>
            </button>
          )}
        </div>
      </nav>
    </>
  )
}

// Export ProfileImg for reuse
export { ProfileImg }
