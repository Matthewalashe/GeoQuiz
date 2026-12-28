import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { isDeveloper } from '../lib/developers.js'
import { signOut, isAdmin } from '../lib/supabase.js'
import { img } from '../lib/imageOptimizer.js'
import { getUnreadCount, subscribeToNotifications } from '../lib/push.js'

import {
  CompassNorthwestRegular, AlertRegular, WeatherMoonRegular, SettingsRegular, SignOutRegular, DismissRegular, ChevronDownRegular,
  ChatRegular, ChatFilled, SearchRegular, SearchFilled, ShieldPersonRegular, PersonCircleRegular, TicketDiagonalRegular, BriefcaseRegular,
  FoodRegular, CameraRegular, SportSoccerRegular, DrinkMargaritaRegular, BedRegular, ShoppingBagRegular, StoreMicrosoftRegular, SparkleRegular,
} from '@fluentui/react-icons'
import { getLevel } from '../engine/xp.js'
import { goBack } from '../lib/nav.js'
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

// The menu: a few parent rows that open in place (one at a time), so it never looks crowded.
// Home on wide screens: the categories ride in the top bar once you scroll past the hero
const HOME_CATS = [
  ['Food', <FoodRegular key="i" />, '/explore?category=food'],
  ['Things to do', <CameraRegular key="i" />, '/explore?category=see'],
  ['Events', <TicketDiagonalRegular key="i" />, '/pass'],
  ['Football', <SportSoccerRegular key="i" />, '/pass?tab=sports'],
  ['Nightlife', <DrinkMargaritaRegular key="i" />, '/explore?category=night'],
  ['Stay', <BedRegular key="i" />, '/explore?category=stay'],
  ['Shopping', <ShoppingBagRegular key="i" />, '/explore?category=shop'],
  ['Fashion & beauty', <SparkleRegular key="i" />, '/explore?category=beauty'],
  ['Marketplace', <StoreMicrosoftRegular key="i" />, '/market'],
  ['Services', <BriefcaseRegular key="i" />, '/market?tab=services'],
]

// Messages and alerts are top-bar icons; Home, Explore, Games, Events and Search are tabs.
const MENU_GROUPS = [
  { id: 'mine', label: 'My Wanda', icon: <PersonCircleRegular />, signedIn: true, items: [
    { to: '/dashboard?tab=wallet', label: 'Wallet' },
    { to: '/dashboard?tab=orders', label: 'Orders' },
    { to: '/dashboard?tab=events', label: 'My events and bookings' },
    { to: '/dashboard?tab=saved', label: 'Saved places' },
    { to: '/dashboard?tab=account', label: 'Settings' },
  ] },
  { id: 'events', label: 'Events', icon: <TicketDiagonalRegular />, items: [
    { to: '/pass', label: 'What’s on' },
    { to: '/pass?tab=movies', label: 'Nollywood movies' },
    { to: '/pass?tab=sports', label: 'Nigerian football' },
    { to: '/pass?tab=calendar', label: 'Calendar' },
    { to: '/dashboard?tab=events', label: 'My events', signedIn: true },
    { to: '/pass/create', label: 'Create an event' },
  ] },
  { id: 'discover', label: 'Discover', icon: <CompassNorthwestRegular />, items: [
    { to: '/explore?tab=todo', label: 'Things to do' },
    { to: '/explore?tab=getaways', label: 'Plan a getaway' },
    { to: '/updates', label: 'Updates' },
    { to: '/explore?tab=map', label: 'Map' },
    { to: '/invite', label: 'Invite & win' },
  ] },
  { id: 'business', label: 'For business', icon: <BriefcaseRegular />, items: [
    { to: '/list-your-business', label: 'Sell on Wanda' },
    { to: '/dashboard?tab=listings', label: 'My business', signedIn: true },
    { to: '/admin', label: 'Developer dashboard', signedIn: true, developer: true },
  ] },
]
const groupOf = (path) => MENU_GROUPS.find((g) => g.items.some((i) => i.to === path || (!i.to.includes('?') && i.to !== '/pass' && path.startsWith(`${i.to}/`))))?.id || null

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
  const [dev, setDev] = useState({ id: null, value: false })
  useEffect(() => { const id = session?.user?.id; if (id) isDeveloper(id).then((value) => setDev({ id, value })) }, [session?.user?.id])
  const developer = !!session?.user?.id && dev.id === session.user.id && dev.value
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [localUnread, setLocalUnread] = useState(unreadNotifs)
  const drawerRef = useRef(null)
  const overlayRef = useRef(null)
  const [openGroup, setOpenGroup] = useState(null) // which parent row is open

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

  const [lastOpen, setLastOpen] = useState(false)
  if (menuOpen !== lastOpen) {
    setLastOpen(menuOpen)
    if (menuOpen) setOpenGroup(groupOf(pathname + window.location.search) || groupOf(pathname))
  }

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

  // phones, like X: on Home a swipe right opens the menu and it follows your finger; on every
  // other page a swipe right goes back a page. An open menu swipes shut to the left anywhere.
  useEffect(() => {
    if (!(navigator.maxTouchPoints > 0 || 'ontouchstart' in window)) return undefined
    let start = null
    let frame = 0
    const drawer = () => drawerRef.current
    // measured once when a drag begins (reading it on every move made the browser re-lay the page)
    let w = 300
    const paint = (offset) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const d = drawer(), o = overlayRef.current
        if (!d || !o) return
        d.style.transform = `translate3d(${offset}px, 0, 0)`
        o.style.opacity = String(Math.max(0, Math.min(1, 1 + offset / w)))
      })
    }
    const settle = (open) => {
      cancelAnimationFrame(frame)
      const d = drawer(), o = overlayRef.current
      if (!d || !o) return
      const ease = 'cubic-bezier(0.22, 0.8, 0.25, 1)'
      d.style.transition = `transform 0.24s ${ease}`; o.style.transition = `opacity 0.24s ${ease}`
      d.style.transform = open ? 'translateX(0)' : 'translateX(-102%)'; o.style.opacity = open ? '1' : '0'
      setMenuOpen(open)
      window.setTimeout(() => { for (const el of [d, o]) { el.style.transition = ''; el.style.transform = ''; el.style.opacity = ''; el.style.visibility = '' } }, 260)
    }
    const down = (e) => {
      if (e.touches.length !== 1 || document.querySelector('[aria-modal="true"]:not(.menu-drawer)')) { start = null; return }
      const t = e.touches[0]
      const edge = t.clientX < 24
      const back = !menuOpen && pathname !== '/'
      // off Home the browser's own edge swipe goes back; only the installed app needs ours there
      if (back && edge && !window.matchMedia?.('(display-mode: standalone)').matches) { start = null; return }
      start = { x: t.clientX, y: t.clientY, edge, back, t0: e.timeStamp, blocked: !edge && !menuOpen ? scrollsSideways(t.clientX, t.clientY) : null, dragging: false, lastX: t.clientX, lastT: e.timeStamp, v: 0, trail: [] }
      // on Home, keep Safari's edge swipe from leaving the app: the menu opens instead
      if (edge && !menuOpen && !back) e.preventDefault()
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
      if (start.back) {
        if (!start.going) {
          if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { start = null; return }
          if (!(dx > 18 && Math.abs(dx) > Math.abs(dy) * 1.4)) return
          start.going = true
        }
        if (e.cancelable) e.preventDefault()
        start.lastX = t.clientX; start.lastT = e.timeStamp
        return
      }
      if (!start.dragging) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { start = null; return }
        const opening = !menuOpen && dx > (start.edge ? 6 : 18) && Math.abs(dx) > Math.abs(dy) * 1.4
        const closing = menuOpen && dx < -8 && Math.abs(dx) > Math.abs(dy) * 1.2
        if (!opening && !closing) return
        start.dragging = true
        start.x = t.clientX // the drawer moves from here, so it never jumps
        const d = drawer(), o = overlayRef.current
        if (d && o) { w = d.offsetWidth || 300; d.style.transition = 'none'; o.style.transition = 'none'; d.style.visibility = 'visible'; o.style.visibility = 'visible' }
      }
      if (e.cancelable) e.preventDefault() // a sideways drag is ours: not Back or Forward
      const dragged = t.clientX - start.x
      paint(menuOpen ? Math.max(-w, Math.min(0, dragged)) : Math.max(-w, Math.min(0, dragged - w)))
      // speed over the last ~100 ms, so one jittery sample can't decide a flick
      start.trail.push([e.timeStamp, t.clientX])
      while (start.trail.length > 2 && e.timeStamp - start.trail[0][0] > 100) start.trail.shift()
      const [t0, x0] = start.trail[0]
      start.v = e.timeStamp > t0 ? (t.clientX - x0) / (e.timeStamp - t0) : 0
      start.lastX = t.clientX; start.lastT = e.timeStamp
    }
    const up = () => {
      if (start?.going) {
        const dx = start.lastX - start.x, dt = start.lastT - start.t0
        if (dx > 70 || (dx > 30 && dt < 250)) goBack(navigate, '/')
        start = null
        return
      }
      if (start?.dragging) {
        // a finger that stopped before lifting isn't a flick
        if (performance.now() - start.lastT > 80) start.v = 0
        const dragged = start.lastX - start.x
        const offset = menuOpen ? Math.min(0, dragged) : Math.min(0, dragged - w)
        // a flick decides by direction; a slow drag by how far it got
        const open = Math.abs(start.v) > 0.45 ? start.v > 0 : offset > -w / 2
        settle(open)
      }
      start = null
    }
    window.addEventListener('touchstart', down, { passive: false })
    window.addEventListener('touchmove', move, { passive: false })
    window.addEventListener('touchend', up)
    window.addEventListener('touchcancel', up)
    return () => {
      window.removeEventListener('touchstart', down); window.removeEventListener('touchmove', move)
      window.removeEventListener('touchend', up); window.removeEventListener('touchcancel', up)
    }
  }, [menuOpen, pathname, navigate])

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
          <Link to="/market" className={pathname.startsWith('/market') ? 'active' : ''}>Market</Link>
          <Link to="/list-your-business" className={pathname === '/list-your-business' ? 'active' : ''}>Sell on Wanda</Link>
          {admin && <Link to="/admin" className={pathname === '/admin' ? 'active' : ''} style={{ color: '#a78bfa', display: 'flex', alignItems: 'center', gap: '0.2rem' }}><SettingsRegular fontSize={16} /> CMS</Link>}
        </nav>

        {/* Wide screens: a real search bar in the top bar */}
        {!/^\/(search|explore|market|experiences)\/?$/.test(pathname) && !pathname.startsWith('/search') && (
          <form className="header-search" role="search" onSubmit={(e) => { e.preventDefault(); const q = e.currentTarget.q.value.trim(); navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search') }}>
            <SearchRegular fontSize={18} />
            <input name="q" type="search" placeholder="Search places, events, shops and people" aria-label="Search Wanda" autoComplete="off" />
          </form>
        )}

        {/* Right: Notifications + Profile (opens drawer) or Sign In */}
        <div className="header-right">
          <Link to="/search" className={`header-icon-btn header-search-icon ${pathname.startsWith('/search') ? 'active' : ''}`} aria-label="Search">
            {pathname.startsWith('/search') ? <SearchFilled fontSize={22} /> : <SearchRegular fontSize={22} />}
          </Link>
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
        {pathname === '/' && (
          <nav className="header-cats" aria-label="Categories">
            {HOME_CATS.map(([label, icon, to]) => <Link key={to} to={to}>{icon}{label}</Link>)}
          </nav>
        )}
      </header>

      {/* ═══ MENU: slides in from the left, like X ═══ */}
      <div ref={overlayRef} className={`mx-overlay ${menuOpen ? 'open' : ''}`} onClick={() => setMenuOpen(false)} aria-hidden="true" />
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
              <small>Sign in to message shops and get your passes.</small>
              <button type="button" className="ui-btn ui-btn--primary" onClick={() => handleMenuNav({ to: '/auth' })}>Sign in</button>
            </div>
          )}
          <button type="button" className="mx-close" onClick={() => setMenuOpen(false)} aria-label="Close menu"><DismissRegular /></button>
        </div>

        <div className="mx-groups">
          {MENU_GROUPS.filter((g) => !g.signedIn || session).map((g) => {
            const open = openGroup === g.id
            const inside = g.items.some((i) => here(i.to))
            return (
              <div key={g.id} className={`mx-parent ${open ? 'open' : ''}`}>
                <button type="button" className={`mx-item mx-head ${inside && !open ? 'active' : ''}`} aria-expanded={open} aria-controls={`mx-${g.id}`}
                  onClick={() => setOpenGroup(open ? null : g.id)}>
                  <span className="mx-ic" aria-hidden="true">{g.icon}</span>
                  <span>{g.label}</span>
                  <ChevronDownRegular className="mx-chev" aria-hidden="true" />
                </button>
                <div className="mx-kids" id={`mx-${g.id}`} role="region" aria-label={g.label}>
                  <div>
                    {g.items.filter((i) => (!i.signedIn || session) && (!i.developer || developer)).map((item) => (
                      <button key={item.to} type="button" tabIndex={open ? 0 : -1} className={`mx-kid ${here(item.to) ? 'active' : ''}`}
                        onClick={() => handleMenuNav(item)} aria-current={here(item.to) ? 'page' : undefined}>{item.label}</button>
                    ))}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <div className="mx-group mx-group--end">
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
