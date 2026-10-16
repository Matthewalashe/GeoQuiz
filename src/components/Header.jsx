import { useState, useEffect, useRef } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { signOut, isAdmin } from '../lib/supabase.js'
import { img } from '../lib/imageOptimizer.js'
import { getUnreadCount, subscribeToNotifications } from '../lib/push.js'
import { getUnreadCount as getUnreadMsgCount } from '../lib/messaging.js'

import {
  CompassNorthwestRegular, AlertRegular, WeatherSunnyRegular, WeatherMoonRegular, SettingsRegular, StoreMicrosoftRegular, PersonRegular, SignOutRegular, DismissRegular, DataBarVerticalRegular, ShareRegular, ChatRegular, MegaphoneRegular, TrophyRegular, CalendarLtrRegular,
} from '@fluentui/react-icons'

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

// One entry per place: messages and alerts are header icons, artisans has a tab, and wallet,
// orders, saved places and settings live in Your space.
const MENU_ITEMS = [
  { to: '/me', label: 'Your profile', icon: <PersonRegular />, section: 'main' },
  { to: '/dashboard', label: 'Your space', icon: <DataBarVerticalRegular />, section: 'main' },
  { to: '/journey', label: 'Game journey', icon: <TrophyRegular />, section: 'main' },
  { to: '/updates', label: 'Updates', icon: <MegaphoneRegular />, section: 'discover' },
  { to: '/pass/calendar', label: 'Calendar', icon: <CalendarLtrRegular />, section: 'discover' },
  { to: '/discovery', label: 'Discovery', icon: <CompassNorthwestRegular />, section: 'discover' },
  { to: '/list-your-business', label: 'Open a shop', icon: <StoreMicrosoftRegular />, section: 'discover' },
  { to: '/flyer', label: 'Share Wanda', icon: <ShareRegular />, section: 'discover' },
]

export default function Header({ theme, toggleTheme, session, profile, unreadNotifs = 0 }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const [localUnread, setLocalUnread] = useState(unreadNotifs)
  const [unreadMsgs, setUnreadMsgs] = useState(0)
  const drawerRef = useRef(null)

  const admin = isAdmin(profile)

  // Fetch unread count on mount
  useEffect(() => {
    if (session?.user?.id) {
      getUnreadCount().then(c => setLocalUnread(c))
      getUnreadMsgCount().then(c => setUnreadMsgs(c))
    }
  }, [session?.user?.id, pathname])

  // Real-time notification subscription
  useEffect(() => {
    if (!session?.user?.id) return
    const channel = subscribeToNotifications(session.user.id, () => {
      setLocalUnread(prev => prev + 1)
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
    navigate(item.to, { replace: pathname === item.to })
  }

  async function handleSignOut() {
    setMenuOpen(false)
    await signOut()
    navigate('/')
  }

  const displayName = profile?.username || profile?.full_name || 'Explorer'

  return (
    <>
      {/* ═══ TOP HEADER ═══ */}
      <header className="header">
        {/* Left: Logo always */}
        <Link to="/" className="header-logo">
          <img src="/wanda-logo.png" alt="Wanda" className="header-logo-img" />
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
              <Link to="/messages" className="header-icon-btn" aria-label="Messages" style={{ position: 'relative' }}>
                <ChatRegular fontSize={22} />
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

      {/* ═══ SLIDE-OUT MENU DRAWER ═══ */}
      {menuOpen && <div className="menu-overlay" onClick={() => setMenuOpen(false)} />}
      <div className={`menu-drawer ${menuOpen ? 'open' : ''}`} ref={drawerRef}>
        <button className="menu-close" onClick={() => setMenuOpen(false)}><DismissRegular fontSize={24} /></button>

        {/* Profile card */}
        <div className="menu-profile" onClick={() => handleMenuNav({ to: '/dashboard' })}>
          <ProfileImg profile={profile} size={48} className="menu-avatar" />
          <div className="menu-profile-info">
            <div className="menu-name">{displayName}</div>
            <div className="menu-meta">View your dashboard</div>
          </div>
        </div>




        <div className="menu-divider" />

        {/* Nav sections */}
        <div className="menu-section">
          {MENU_ITEMS.filter(i => i.section === 'main').map(item => (
            <button key={item.label} className={`menu-item ${pathname === item.to ? 'active' : ''}`} onClick={() => handleMenuNav(item)}>
              <span className="menu-item-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>

        <div className="menu-divider" />

        <div className="menu-section">
          {MENU_ITEMS.filter(i => i.section === 'discover').map(item => (
            <button key={item.label} className={`menu-item ${pathname === item.to ? 'active' : ''}`} onClick={() => handleMenuNav(item)}>
              <span className="menu-item-icon">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>

        {admin && (
          <>
            <div className="menu-divider" />
            <div className="menu-section">
              <button className={`menu-item ${pathname === '/admin' ? 'active' : ''}`} onClick={() => handleMenuNav({ to: '/admin' })}>
                <span className="menu-item-icon"><SettingsRegular /></span>
                CMS Admin
              </button>
            </div>
          </>
        )}

        <div className="menu-divider" />
        <div className="menu-section">
          <button className="menu-item" onClick={() => { toggleTheme(); }}>
            <span className="menu-item-icon">{theme === 'dark' ? <WeatherSunnyRegular /> : <WeatherMoonRegular />}</span>
            {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
          </button>
          <button className="menu-item menu-signout" onClick={handleSignOut}>
            <span className="menu-item-icon"><SignOutRegular /></span>
            Sign Out
          </button>
        </div>
      </div>
    </>
  )
}

// Export ProfileImg for reuse
export { ProfileImg }
