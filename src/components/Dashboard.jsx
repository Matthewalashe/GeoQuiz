import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { WalletSection, OrdersSection } from './dashboard/MoneySections.jsx'
import {
  getXPData, getLevel, getLevelProgress, getLevelTitle, getXPToNextLevel,
  getCurrentLeague,
  DAILY_REWARDS, getRewardsData, claimDailyReward, canClaimToday,
} from '../engine/xp.js'
import {
  signOut, updateProfile, uploadProfileImage, uploadCoverImage, getFavorites,
  toggleFavorite, supabase
} from '../lib/supabase.js'
import { getExplorationPercent, getCheckIns } from '../engine/exploration.js'
import ListBusiness from './ListBusiness.jsx'
import { ProfileImg, nameGradient, initial } from './Header.jsx'
import {
  EditRegular, FireRegular, GamesRegular, TargetRegular, LocationRegular,
  MapRegular, TrophyRegular, CloudRegular, GiftRegular, CheckmarkCircleRegular,
  WeatherSnowflakeRegular, CompassNorthwestRegular, BookRegular, EarthRegular,
  PersonRegular, SettingsRegular, HeartRegular, StoreMicrosoftRegular,
  SignOutRegular, ChevronRightRegular, CameraRegular, DismissRegular,
  NavigationRegular, SaveRegular, ImageRegular, ArrowLeftRegular,
  ShieldCheckmarkRegular, StarRegular, DeleteRegular, CalendarRegular,
  ShareRegular, CopyRegular, PeopleRegular, GlobeRegular, WalletRegular, ReceiptRegular
} from '@fluentui/react-icons'

import { DashboardPosts } from './SellerPosts.jsx'
import { getGalleryPosts, uploadGalleryFile, deleteGalleryPost, validateGalleryFile, getFileCounts } from '../lib/gallery.js'



const JOURNEY_STOPS = [
  { level: 1,  name: 'Tafawa Balewa Sq.', color: '#00ff88' },
  { level: 2,  name: 'Third Mainland',    color: '#00d4ff' },
  { level: 3,  name: 'Lekki Toll Gate',   color: '#ff6b35' },
  { level: 4,  name: 'National Theatre',  color: '#a855f7' },
  { level: 5,  name: 'Eko Atlantic',      color: '#00ffd5' },
  { level: 6,  name: 'Badagry Heritage',  color: '#ff3366' },
  { level: 7,  name: 'Ikoyi Club',        color: '#fbbf24' },
  { level: 8,  name: 'Computer Village',  color: '#34d399' },
  { level: 9,  name: 'Makoko',            color: '#60a5fa' },
  { level: 10, name: 'Victoria Island',   color: '#f472b6' },
  { level: 12, name: 'Apapa Wharf',       color: '#a78bfa' },
  { level: 14, name: 'Obalende',          color: '#fb923c' },
  { level: 16, name: 'Ikeja Mall',        color: '#818cf8' },
  { level: 18, name: 'Ajah',              color: '#22d3ee' },
  { level: 20, name: 'Lagos Island',      color: '#facc15' },
  { level: 23, name: 'Banana Island',     color: '#4ade80' },
  { level: 26, name: 'Elegushi Beach',    color: '#38bdf8' },
  { level: 30, name: 'Aso Rock',          color: '#f97316' },
  { level: 35, name: 'Zuma Rock',         color: '#a3e635' },
  { level: 40, name: 'Cross River NP',    color: '#2dd4bf' },
  { level: 45, name: 'Yankari Reserve',   color: '#e879f9' },
  { level: 50, name: 'Grandmaster',       color: '#fbbf24' },
]

const SIDEBAR_SECTIONS = [
  { id: 'overview', label: 'Overview', icon: <EarthRegular /> },
  { id: 'wallet', label: 'Wallet', icon: <WalletRegular /> },
  { id: 'orders', label: 'Orders', icon: <ReceiptRegular /> },
  { id: 'posts', label: 'Updates', icon: <ShareRegular /> },
  { id: 'events', label: 'My Events', icon: <CalendarRegular /> },
  { id: 'listings', label: 'My Shop', icon: <StoreMicrosoftRegular /> },
  { id: 'saved', label: 'Saved Places', icon: <HeartRegular /> },
  { id: 'seller', label: 'Open a Shop', icon: <EditRegular /> },
  { id: 'account', label: 'Account', icon: <SettingsRegular /> },
]

const CATEGORIES = [
  'restaurants', 'nightlife', 'hotels', 'attractions', 'culture', 'beaches',
  'shopping', 'fitness', 'parks', 'art', 'coworking', 'events'
]

const AREAS = [
  'Victoria Island', 'Lekki', 'Ikoyi', 'Lagos Island', 'Yaba',
  'Ikeja', 'Ajah', 'Surulere', 'Mainland', 'Banana Island'
]

// ─── MAIN DASHBOARD ───────────────────────────────────────
export default function Dashboard({ session: sessionProp, profile: profileProp }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [active, setActive] = useState(() => (SIDEBAR_SECTIONS.some((s) => s.id === params.get('tab')) ? params.get('tab') : 'overview'))
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [profile, setProfile] = useState(profileProp)
  const [session, setSession] = useState(sessionProp)
  const [loading, setLoading] = useState(!sessionProp)

  // Independently check session from Supabase (don't just rely on prop)
  useEffect(() => {
    if (sessionProp) {
      setSession(sessionProp)
      setLoading(false)
      return
    }
    if (!supabase) { setLoading(false); return }
    
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (s) {
        setSession(s)
        // Also fetch profile
        supabase.from('profiles').select('*').eq('id', s.user.id).single()
          .then(({ data }) => { if (data) setProfile(data) })
      }
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      if (s?.user) {
        supabase.from('profiles').select('*').eq('id', s.user.id).single()
          .then(({ data }) => { if (data) setProfile(data) })
      }
    })
    return () => subscription.unsubscribe()
  }, [sessionProp])

  useEffect(() => { if (profileProp) setProfile(profileProp) }, [profileProp])

  // Listen for external tab navigation (from menu drawer)
  useEffect(() => {
    function handleTabSwitch(e) { if (e.detail) setActive(e.detail) }
    window.addEventListener('dashboard-tab', handleTabSwitch)
    return () => window.removeEventListener('dashboard-tab', handleTabSwitch)
  }, [])

  // PWA: When user returns from browser (after OAuth), re-check session
  useEffect(() => {
    if (!supabase) return
    function handleResume() {
      if (document.visibilityState !== 'visible') return
      supabase.auth.getSession().then(({ data: { session: s } }) => {
        if (s && !session) {
          console.log('[Dashboard] Session found on resume')
          setSession(s)
          setLoading(false)
          supabase.from('profiles').select('*').eq('id', s.user.id).single()
            .then(({ data }) => { if (data) setProfile(data) })
        }
      })
    }
    document.addEventListener('visibilitychange', handleResume)
    window.addEventListener('focus', handleResume)
    return () => {
      document.removeEventListener('visibilitychange', handleResume)
      window.removeEventListener('focus', handleResume)
    }
  }, [session])

  // Redirect to auth if loading is done and no session
  useEffect(() => {
    if (!loading && !session) {
      navigate('/auth', { replace: true })
    }
  }, [loading, session, navigate])

  if (loading) {
    return (
      <div className="user-layout" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}><CompassNorthwestRegular fontSize={24} /></div>
          <p style={{ color: 'var(--text-secondary)' }}>Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  if (!session) {
    return (
      <div className="user-layout" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
        <p style={{ color: 'var(--text-secondary)' }}>Redirecting to login...</p>
      </div>
    )
  }

  const xp = getXPData()
  const displayXP = profile ? (profile.total_xp || 0) : xp.totalXP
  const displayLevel = getLevel(displayXP)
  const displayTitle = getLevelTitle(displayLevel)
  const displayPlayerName = profile ? (profile.username || profile.full_name || session.user?.email?.split('@')[0] || 'Explorer') : 'Explorer'
  const displayAvatar = profile?.avatar_url || null
  const league = getCurrentLeague(displayXP)

  function handleNav(id) {
    setActive(id)
    setDrawerOpen(false)
  }

  function refreshProfile() {
    if (supabase && session?.user?.id) {
      supabase.from('profiles').select('*').eq('id', session.user.id).single()
        .then(({ data }) => { if (data) setProfile(data) })
    }
  }

  return (
    <div className="user-layout">
      {/* Mobile drawer overlay */}
      {drawerOpen && <div className="user-drawer-overlay" onClick={() => setDrawerOpen(false)} />}

      {/* Sidebar */}
      <aside className={`user-sidebar ${drawerOpen ? 'open' : ''}`}>
        {/* Profile mini card */}
        <div className="user-sidebar-profile" onClick={() => handleNav('account')}>
          <div className="user-sidebar-avatar">
            <ProfileImg profile={profile} size={40} />
          </div>
          <div className="user-sidebar-info">
            <div className="user-sidebar-name">{displayPlayerName}</div>
            <div className="user-sidebar-level" style={{ color: 'var(--text-secondary)' }}>
              Your dashboard
            </div>
          </div>
        </div>

        {/* Nav items */}
        <nav className="user-nav">
          {SIDEBAR_SECTIONS.map(s => (
            <button
              key={s.id}
              className={`user-nav-item ${active === s.id ? 'active' : ''}`}
              onClick={() => handleNav(s.id)}
            >
              <span className="user-nav-icon">{s.icon}</span>
              <span className="user-nav-label">{s.label}</span>
              <ChevronRightRegular className="user-nav-arrow" fontSize={14} />
            </button>
          ))}
        </nav>

        {/* Sign out at bottom */}
        <div className="user-sidebar-footer">
          <button className="user-nav-item user-signout-btn" onClick={() => { signOut(); navigate('/') }}>
            <span className="user-nav-icon"><SignOutRegular /></span>
            <span className="user-nav-label">Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="user-main">
        {/* Mobile header */}
        <div className="user-mobile-header">
          <button className="user-menu-btn" onClick={() => setDrawerOpen(true)}>
            <NavigationRegular fontSize={24} />
          </button>
          <h2>{SIDEBAR_SECTIONS.find(s => s.id === active)?.label || 'Dashboard'}</h2>
          <Link to="/" className="user-home-btn">
            <ArrowLeftRegular fontSize={20} />
          </Link>
        </div>

        <div className="user-content">
          {active === 'wallet' && <WalletSection session={session} />}
          {active === 'orders' && <OrdersSection session={session} />}
          {active === 'overview' && <OverviewSection profile={profile} session={session} xp={xp} onNav={handleNav} onRefresh={refreshProfile} />}
          {active === 'posts' && (
            <PostsTab session={session} />
          )}
          {active === 'listings' && <MyListingsSection session={session} />}
          {active === 'events' && <MyEventsSection session={session} />}
          {active === 'journey' && <JourneySection profile={profile} xp={xp} />}
          {active === 'saved' && <SavedSection session={session} />}
          {active === 'seller' && <SellerSection session={session} />}
          {active === 'account' && <AccountSection session={session} profile={profile} />}
        </div>
      </main>
    </div>
  )
}

// ─── OVERVIEW (merged with Profile) ──────────────────────
function OverviewSection({ profile, session, xp, onNav, onRefresh }) {
  const navigate = useNavigate()
  const displayXP = profile ? (profile.total_xp || 0) : xp.totalXP
  const displayLevel = getLevel(displayXP)
  const displayStreak = profile ? (profile.streak_days || 0) : (xp.streakDays || 0)
  const progress = getLevelProgress(displayXP)
  const xpToNext = getXPToNextLevel(displayXP)
  const league = getCurrentLeague(displayXP)
  const displayName = profile?.username || profile?.full_name || session?.user?.email?.split('@')[0] || 'Explorer'
  const referralLink = `${window.location.origin}/auth?ref=${profile?.referral_code || session?.user?.id?.slice(0, 8) || ''}`
  const [copied, setCopied] = useState(false)

  // ── Profile edit state ──
  const [editing, setEditing] = useState(false)
  const [formData, setFormData] = useState({
    username: '', full_name: '', first_name: '', last_name: '',
    phone: '', bio: '', location: '', website: '',
  })
  const [socialLinks, setSocialLinks] = useState({})
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)
  const [showAvatarPicker, setShowAvatarPicker] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [uploadingCover, setUploadingCover] = useState(false)
  const fileInputRef = useRef(null)
  const coverInputRef = useRef(null)

  const set = (key) => (e) => setFormData(p => ({ ...p, [key]: e.target.value }))
  const setSoc = (key) => (e) => setSocialLinks(p => ({ ...p, [key]: e.target.value }))

  function startEdit() {
    setFormData({
      username: profile?.username || '', full_name: profile?.full_name || '',
      first_name: profile?.first_name || '', last_name: profile?.last_name || '',
      phone: profile?.phone || '', bio: profile?.bio || '',
      location: profile?.location || '', website: profile?.website || '',
    })
    try { setSocialLinks(typeof profile?.social_links === 'string' ? JSON.parse(profile.social_links) : (profile?.social_links || {})) } catch { setSocialLinks({}) }
    setEditing(true)
  }

  async function handleSaveProfile() {
    setSaving(true)
    try {
      await updateProfile(session.user.id, {
        username: formData.username,
        full_name: formData.first_name && formData.last_name ? `${formData.first_name} ${formData.last_name}`.trim() : formData.full_name,
        first_name: formData.first_name, last_name: formData.last_name,
        phone: formData.phone, bio: formData.bio,
        location: formData.location, website: formData.website,
        social_links: JSON.stringify(socialLinks),
      })
      setToast({ msg: 'Profile updated!', type: 'success' })
      setEditing(false)
      onRefresh()
    } catch (e) { setToast({ msg: e.message, type: 'error' }) }
    setSaving(false)
  }

  async function handleImageUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 25 * 1024 * 1024) { setToast({ msg: 'Image must be under 25MB', type: 'error' }); return }
    setUploading(true)
    try { await uploadProfileImage(session.user.id, file); setToast({ msg: 'Photo updated!', type: 'success' }); setShowAvatarPicker(false); onRefresh() }
    catch (e) { setToast({ msg: 'Upload failed: ' + e.message, type: 'error' }) }
    setUploading(false)
  }

  async function handleCoverUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 25 * 1024 * 1024) { setToast({ msg: 'Banner must be under 25MB', type: 'error' }); return }
    setUploadingCover(true)
    try { await uploadCoverImage(session.user.id, file); setToast({ msg: 'Banner updated!', type: 'success' }); onRefresh() }
    catch (e) { setToast({ msg: 'Banner upload failed: ' + e.message, type: 'error' }) }
    setUploadingCover(false)
  }

  function copyReferral() {
    if (navigator.share) {
      navigator.share({ title: 'Join me on Wanda!', text: 'Explore Nigeria, play games & earn rewards!', url: referralLink })
    } else {
      navigator.clipboard.writeText(referralLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const fGap = { marginBottom: '0.75rem' }

  return (
    <div className="user-section">

      {/* ══ Profile Banner ══ */}
      <div style={{
        position: 'relative', height: '140px', borderRadius: '16px 16px 0 0', overflow: 'hidden',
        background: profile?.cover_image ? `url(${profile.cover_image}) center/cover no-repeat` : `#0F1419`,
      }}>
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, transparent 40%, rgba(0,0,0,0.7))' }} />
        <button onClick={() => coverInputRef.current?.click()} disabled={uploadingCover}
          style={{ position: 'absolute', bottom: 8, right: 8, background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(0,0,0,0.15)', color: '#fff', padding: '5px 10px', borderRadius: '8px', cursor: 'pointer', fontSize: '0.7rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4, backdropFilter: 'blur(4px)', zIndex: 2 }}>
          <CameraRegular fontSize={12} /> {uploadingCover ? '...' : 'Banner'}
        </button>
        <input ref={coverInputRef} type="file" accept="image/*" onChange={handleCoverUpload} style={{ display: 'none' }} />
      </div>

      {/* ══ Profile Card (overlaps banner) ══ */}
      <div className="db-overview-card" style={{ borderRadius: '0 0 16px 16px', marginTop: 0, paddingTop: '48px', textAlign: 'center', position: 'relative', borderTop: 'none' }}>
        {/* Avatar */}
        <div onClick={() => setShowAvatarPicker(!showAvatarPicker)} style={{ cursor: 'pointer', position: 'absolute', top: '-36px', left: '50%', transform: 'translateX(-50%)' }}>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <ProfileImg profile={profile} size={72} />
            <div style={{ position: 'absolute', bottom: -2, right: -2, background: '#0F1419', borderRadius: '50%', width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--bg, #0f1923)' }}>
              <CameraRegular fontSize={10} style={{ color: '#fff' }} />
            </div>
          </div>
        </div>
        <h2 style={{ fontSize: '1.15rem', fontWeight: 700, margin: '0 0 2px' }}>{displayName}</h2>
        {profile?.full_name && profile?.username && <p style={{ fontSize: '0.82rem', color: 'var(--text-sub)', margin: '0 0 2px' }}>{profile.full_name}</p>}
        <p style={{ fontSize: '0.75rem', color: 'rgba(15,20,25,0.5)', margin: '0 0 4px' }}>{session.user.email}</p>
        {/* XP bar inside card */}
        <div style={{ margin: '10px auto 4px', maxWidth: '280px' }}>
          <div style={{ background: 'rgba(0,0,0,0.06)', borderRadius: '6px', height: '6px' }}>
            <div style={{ background: '#0F1419', borderRadius: '6px', height: '100%', width: `${progress * 100}%`, transition: 'width 0.5s' }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-sub)', marginTop: 3 }}>
            <span>Level {displayLevel} · {league.name} league</span>
            <span>{displayXP.toLocaleString()} XP</span>
          </div>
        </div>
        {/* Action buttons */}
        <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '10px' }}>
          <button onClick={startEdit}
            style={{ background: '#0F1419', color: '#fff', border: 'none', padding: '7px 18px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 5 }}>
            <EditRegular fontSize={13} /> Edit Profile
          </button>
          <button onClick={() => navigate(`/profile/${session?.user?.id}`)}
            style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text)', border: '1px solid rgba(0,0,0,0.10)', padding: '7px 18px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600 }}>
            View Profile
          </button>
        </div>
      </div>

      {/* ══ Avatar Upload ══ */}
      {showAvatarPicker && (
        <div className="db-overview-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h3 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}><CameraRegular fontSize={15} style={{ color: '#0F1419' }} /> Update Photo</h3>
            <button onClick={() => setShowAvatarPicker(false)} style={{ background: 'none', border: 'none', color: 'var(--text-sub)', cursor: 'pointer' }}><DismissRegular /></button>
          </div>
          <div style={{ textAlign: 'center', marginBottom: 12 }}><ProfileImg profile={profile} size={72} /></div>
          <button onClick={() => fileInputRef.current?.click()} disabled={uploading}
            style={{ width: '100%', background: '#0F1419', color: '#fff', border: 'none', padding: '10px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <ImageRegular fontSize={16} /> {uploading ? 'Uploading...' : 'Upload New Photo'}
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
          <p style={{ fontSize: '0.7rem', color: 'var(--text-sub)', textAlign: 'center', marginTop: 6, marginBottom: 0 }}>JPG, PNG or WebP, max 5MB</p>
        </div>
      )}

      {/* ══ Edit Profile Form ══ */}
      {editing && (
        <div className="db-overview-card">
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: '0 0 14px', display: 'flex', alignItems: 'center', gap: 5 }}><EditRegular fontSize={15} style={{ color: '#0F1419' }} /> Edit Profile</h3>
          <div style={fGap}><label className="db-overview-label">Username</label><input className="db-overview-input" value={formData.username} onChange={set('username')} maxLength={20} placeholder="@yourname" /></div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', ...fGap }}>
            <div><label className="db-overview-label">First Name</label><input className="db-overview-input" value={formData.first_name} onChange={set('first_name')} placeholder="First" /></div>
            <div><label className="db-overview-label">Last Name</label><input className="db-overview-input" value={formData.last_name} onChange={set('last_name')} placeholder="Last" /></div>
          </div>
          <div style={fGap}><label className="db-overview-label">Phone</label><input className="db-overview-input" type="tel" value={formData.phone} onChange={set('phone')} placeholder="+234..." /></div>
          <div style={fGap}><label className="db-overview-label">Address / Location</label><input className="db-overview-input" value={formData.location} onChange={set('location')} placeholder="Lagos, Nigeria" /></div>
          <div style={fGap}><label className="db-overview-label">Bio</label><textarea className="db-overview-input" style={{ resize: 'vertical', minHeight: '60px' }} value={formData.bio} onChange={set('bio')} placeholder="Tell us about yourself..." maxLength={200} /></div>
          <div style={fGap}><label className="db-overview-label">Website</label><input className="db-overview-input" value={formData.website} onChange={set('website')} placeholder="https://yoursite.com" /></div>
          <div style={{ borderTop: '1px solid rgba(0,0,0,0.06)', paddingTop: '10px', marginTop: '4px' }}>
            <h4 style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0F1419', margin: '0 0 8px', display: 'flex', alignItems: 'center', gap: 5 }}><GlobeRegular fontSize={13} /> Social Links</h4>
            <div style={fGap}><label className="db-overview-label">Instagram</label><input className="db-overview-input" value={socialLinks.instagram || ''} onChange={setSoc('instagram')} placeholder="@username" /></div>
            <div style={fGap}><label className="db-overview-label">Twitter / X</label><input className="db-overview-input" value={socialLinks.twitter || ''} onChange={setSoc('twitter')} placeholder="@handle" /></div>
            <div style={fGap}><label className="db-overview-label">TikTok</label><input className="db-overview-input" value={socialLinks.tiktok || ''} onChange={setSoc('tiktok')} placeholder="@username" /></div>
          </div>
          <div style={{ display: 'flex', gap: '8px', marginTop: '14px' }}>
            <button onClick={handleSaveProfile} disabled={saving}
              style={{ flex: 1, background: '#0F1419', color: '#fff', border: 'none', padding: '10px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 700 }}>
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button onClick={() => setEditing(false)}
              style={{ background: 'rgba(255,255,255,0.06)', color: 'var(--text)', border: '1px solid rgba(0,0,0,0.10)', padding: '10px 18px', borderRadius: '10px', cursor: 'pointer', fontSize: '0.85rem', fontWeight: 600 }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* ── Quick Stats ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', marginBottom: '1rem' }}>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', padding: '0.75rem', textAlign: 'center' }}>
          <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{displayStreak}</div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-sub)' }}>Day Streak</div>
        </div>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', padding: '0.75rem', textAlign: 'center' }}>
          <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{displayLevel}</div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-sub)' }}>Level</div>
        </div>
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px', padding: '0.75rem', textAlign: 'center' }}>
          <div style={{ fontSize: '1.25rem', fontWeight: 700 }}>{displayXP.toLocaleString()}</div>
          <div style={{ fontSize: '0.72rem', color: 'var(--text-sub)' }}>Total XP</div>
        </div>
      </div>

      {/* ── Main Actions ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
        <Link to="/play" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1.25rem 1rem', textAlign: 'center', textDecoration: 'none', color: 'var(--text)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
          <GamesRegular fontSize={28} style={{ color: 'var(--primary)' }} />
          <strong style={{ fontSize: '0.9rem' }}>Play Now</strong>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>Earn XP & rewards</span>
        </Link>
        <Link to="/explore" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1.25rem 1rem', textAlign: 'center', textDecoration: 'none', color: 'var(--text)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
          <CompassNorthwestRegular fontSize={28} style={{ color: '#0ea5e9' }} />
          <strong style={{ fontSize: '0.9rem' }}>Explore</strong>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>Discover Lagos</span>
        </Link>
        <button onClick={() => onNav('seller')} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1.25rem 1rem', textAlign: 'center', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', color: 'var(--text)' }}>
          <StoreMicrosoftRegular fontSize={28} style={{ color: '#22c55e' }} />
          <strong style={{ fontSize: '0.9rem' }}>Open a Shop</strong>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>List for free</span>
        </button>
        <Link to="/messages" style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1.25rem 1rem', textAlign: 'center', textDecoration: 'none', color: 'var(--text)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
          <PeopleRegular fontSize={28} style={{ color: '#8b5cf6' }} />
          <strong style={{ fontSize: '0.9rem' }}>Messages</strong>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-sub)' }}>Chat with people</span>
        </Link>
      </div>

      {/* ── Referral Card ── */}
      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px', padding: '1rem 1.25rem', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
          <ShareRegular fontSize={18} style={{ color: 'var(--primary)' }} />
          <strong style={{ fontSize: '0.9rem' }}>Invite Friends</strong>
          {profile?.referral_count > 0 && <span style={{ background: 'var(--primary)', color: '#fff', borderRadius: '10px', padding: '1px 8px', fontSize: '0.72rem', fontWeight: 700 }}>{profile.referral_count} invited</span>}
        </div>
        <p style={{ fontSize: '0.82rem', color: 'var(--text-sub)', marginBottom: '0.75rem', lineHeight: 1.4 }}>Share your link with friends</p>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <input readOnly value={referralLink} onClick={e => e.target.select()} style={{ flex: 1, padding: '8px 10px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.8rem', minWidth: 0 }} />
          <button onClick={copyReferral} style={{ padding: '8px 14px', borderRadius: '8px', background: '#0F1419', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
      </div>

      {/* ── More Actions Row ── */}
      <div style={{ display: 'flex', gap: '0.5rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
        <button onClick={() => onNav('saved')} style={{ flex: '0 0 auto', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '10px', padding: '0.6rem 1rem', cursor: 'pointer', color: 'var(--text)', fontSize: '0.82rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}>Saved</button>
        <button onClick={() => onNav('journey')} style={{ flex: '0 0 auto', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '10px', padding: '0.6rem 1rem', cursor: 'pointer', color: 'var(--text)', fontSize: '0.82rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}>Journey</button>
        <Link to="/leaderboard" style={{ flex: '0 0 auto', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '10px', padding: '0.6rem 1rem', textDecoration: 'none', color: 'var(--text)', fontSize: '0.82rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}>Leaderboard</Link>
        <Link to="/handymen" style={{ flex: '0 0 auto', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '10px', padding: '0.6rem 1rem', textDecoration: 'none', color: 'var(--text)', fontSize: '0.82rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}>Find a Pro</Link>
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  )
}


// ─── GAME JOURNEY ─────────────────────────────────────────
function JourneySection({ profile, xp }) {
  const displayXP = profile ? (profile.total_xp || 0) : xp.totalXP
  const displayLevel = getLevel(displayXP)
  const displayAvatar = profile?.avatar_url || ''
  const exploredPct = getExplorationPercent()
  const checkIns = getCheckIns()

  const [rewards, setRewards] = useState(getRewardsData)
  const [canClaim, setCanClaim] = useState(canClaimToday)
  const [claimResult, setClaimResult] = useState(null)

  function handleClaim() {
    const result = claimDailyReward()
    if (!result.alreadyClaimed) {
      setClaimResult(result)
      setCanClaim(false)
      setRewards(getRewardsData())
    }
  }

  const currentStopIdx = JOURNEY_STOPS.reduce((acc, stop, i) => (displayLevel >= stop.level ? i : acc), 0)
  const nextStop = JOURNEY_STOPS[currentStopIdx + 1] || null

  return (
    <div className="user-section">
      <div className="user-journey-card">
        <h3><FireRegular fontSize={18} style={{ color: '#f97316' }} /> Streak & Daily Rewards</h3>
        <div className="db-streak-banner">
          <div className="db-streak-fire">
            <span style={{ color: '#f97316' }}><FireRegular fontSize={40} /></span>
            <div>
              <div className="db-streak-count">{xp.streakDays || 0}</div>
              <div className="db-streak-label">Day Streak</div>
            </div>
          </div>
          {xp.streakFreezes > 0 && (
            <div className="db-streak-freeze"><WeatherSnowflakeRegular /> {xp.streakFreezes} freeze{xp.streakFreezes > 1 ? 's' : ''} left</div>
          )}
        </div>
        <div className="rw-calendar db-cal">
          {DAILY_REWARDS.map((r, i) => {
            const dayNum = i + 1
            const claimed = rewards.claimedDays?.includes(dayNum)
            const isNext = !claimed && dayNum === (rewards.currentDay || 0) + 1
            return (
              <div key={i} className={`rw-day ${claimed ? 'claimed' : ''} ${isNext && canClaim ? 'today' : ''} ${isNext ? 'next' : ''}`}>
                <div className="rw-day-num">Day {dayNum}</div>
                <div className="rw-day-emoji">{r.emoji}</div>
                <div className="rw-day-label">{r.label}</div>
 {claimed && <div className="rw-day-check"></div>}
              </div>
            )
          })}
        </div>
        {canClaim ? (
          <button className="rw-claim-btn db-claim-btn" onClick={handleClaim}>Claim Today's Reward <GiftRegular fontSize={18} /></button>
        ) : (
          <div className="rw-claimed-msg">
            {claimResult ? (
              <div className="rw-claim-result">
                <span className="rw-claim-emoji">{claimResult.reward.emoji}</span>
                <span>{claimResult.reward.label} claimed!</span>
                {claimResult.xpAwarded > 0 && <span className="rw-claim-xp">+{claimResult.xpAwarded} XP</span>}
              </div>
            ) : (
              <p><CheckmarkCircleRegular style={{ color: 'var(--green)', verticalAlign: 'middle' }} /> Today's reward claimed!</p>
            )}
          </div>
        )}
      </div>

      {exploredPct > 0 && (
        <div className="db-explore-bar-wrap">
          <div className="db-explore-label">
            <span><EarthRegular style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} /> Lagos Exploration</span>
            <span className="db-explore-pct">{exploredPct}%</span>
          </div>
          <div className="db-explore-track">
            <div className="db-explore-fill" style={{ width: `${exploredPct}%` }} />
          </div>
        </div>
      )}

      <div className="user-journey-card">
        <div className="db-path-header">
          <div><h3 className="db-path-title">Exploration Path</h3><p className="db-path-subtitle">Your journey across Lagos</p></div>
          <div className="db-path-count">{currentStopIdx + 1} / {JOURNEY_STOPS.length}</div>
        </div>
        <div className="db-path-stepper">
          {JOURNEY_STOPS.map((stop, idx) => {
            const reached = displayLevel >= stop.level
            const isCurrent = idx === currentStopIdx
            return (
              <div key={idx} className={`db-path-step ${reached ? 'reached' : ''} ${isCurrent ? 'current' : ''}`}>
                <div className="db-path-marker">{stop.level}</div>
                <div className="db-path-content">
                  <div className="db-path-name">{stop.name}</div>
                  <div className="db-path-meta">
 {reached ? <span style={{ color: 'var(--green)' }}> Explored</span> : <span>Locked</span>}
                    {isCurrent && <span className="db-path-xp-tag">Next: {nextStop ? nextStop.name : 'Max!'}</span>}
                  </div>
                </div>
                {isCurrent && <div className="db-path-avatar"><ProfileImg profile={profile} size={24} /></div>}
              </div>
            )
          })}
        </div>
      </div>

      {checkIns.length > 0 && (
        <div className="user-journey-card">
          <h3><LocationRegular style={{ color: 'var(--primary)' }} /> Recent Check-ins</h3>
          <div className="db-checkin-list">
            {checkIns.slice(-8).reverse().map((c, i) => (
              <div key={i} className="db-checkin-row">
                <span className="db-checkin-name">{c.name}</span>
                <span className="db-checkin-area">{c.area}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="user-journey-actions">
        <Link to="/achievements" className="btn btn-outline">Achievements</Link>
        <Link to="/leaderboard" className="btn btn-outline">Leaderboard</Link>
      </div>
    </div>
  )
}

// ─── SAVED PLACES ────────────────────────────────────────
function SavedSection({ session }) {
  const [favorites, setFavorites] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { loadFavorites() }, [])

  async function loadFavorites() {
    setLoading(true)
    try {
      const data = await getFavorites(session?.user?.id)
      setFavorites(data)
    } catch (e) { console.warn('Could not load favorites:', e.message) }
    setLoading(false)
  }

  async function removeFavorite(listingId) {
    try {
      await toggleFavorite(session?.user?.id, listingId)
      loadFavorites()
    } catch (e) { console.error(e) }
  }

  return (
    <div className="user-section">
      <div className="user-saved-header">
        <h3><HeartRegular fontSize={20} /> Your Saved Places</h3>
        <p className="user-saved-subtitle">Places you've saved from Explore. Tap the heart on any listing to save it here.</p>
      </div>
      {loading ? (
        <div className="user-empty-state"><p>Loading...</p></div>
      ) : favorites.length === 0 ? (
        <div className="user-empty-state">
          <div className="user-empty-icon"><HeartRegular /></div>
          <h3>No saved places yet</h3>
          <p>Browse listings and tap the heart icon to save your favorites here.</p>
          <Link to="/explore" className="btn btn-primary">Explore Lagos</Link>
        </div>
      ) : (
        <div className="user-saved-grid">
          {favorites.map(fav => (
            <div key={fav.listing_id || fav.id} className="user-saved-card">
              <div className="user-saved-img">
                {fav.listing_photo
                  ? <img src={fav.listing_photo} alt={fav.listing_name} onError={e => { e.target.style.display = 'none' }} />
                  : <div className="user-saved-placeholder"></div>
                }
              </div>
              <div className="user-saved-info">
                <h4>{fav.listing_name || fav.listing_id}</h4>
                <p>{fav.listing_area && `${fav.listing_area}`} {fav.listing_category && `· ${fav.listing_category}`}</p>
              </div>
              <div className="user-saved-actions">
                <Link to={`/explore/${fav.listing_id}`} className="btn btn-sm btn-primary">View</Link>
                <button className="btn btn-sm btn-outline" onClick={() => removeFavorite(fav.listing_id)}><DeleteRegular fontSize={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ─── OPEN A SHOP ─────────────────────────────────────
function SellerSection() {
  return (
    <div className="user-section">
      <ListBusiness embedded={true} />
    </div>
  )
}

// ─── ACCOUNT ─────────────────────────────────────────────
function AccountSection({ session, profile }) {
  const navigate = useNavigate()
  return (
    <div className="user-section">
      <div className="user-account-card">
        <h3><ShieldCheckmarkRegular fontSize={18} /> Account Details</h3>
        <div className="user-account-rows">
          <div className="user-account-row"><span className="user-account-label">Email</span><span className="user-account-value">{session?.user?.email}</span></div>
          <div className="user-account-row"><span className="user-account-label">Role</span><span className="user-account-value">{profile?.role || 'user'}</span></div>
          <div className="user-account-row"><span className="user-account-label">Member Since</span><span className="user-account-value">{profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : '—'}</span></div>
        </div>
      </div>
      <div className="user-account-actions">
        <Link to="/auth?mode=reset" className="btn btn-outline" style={{ width: '100%' }}>Change Password</Link>
        <button className="btn btn-outline" style={{ width: '100%', color: '#ef4444', borderColor: '#ef444444' }} onClick={() => { signOut(); navigate('/') }}>
          <SignOutRegular fontSize={16} /> Sign Out
        </button>
      </div>
    </div>
  )
}

// ─── MY UPDATES ──────────────────────────────────────
function PostsTab({ session }) {
  const [listings, setListings] = useState([])

  useEffect(() => {
    if (!supabase || !session?.user?.id) return
    supabase
      .from('business_listings')
      .select('id, name')
      .eq('submitted_by', session.user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => setListings(data || []))
      .catch(() => {})
  }, [session?.user?.id])

  return (
    <div className="db-panel">
      <div className="user-section">
        <div className="user-saved-header">
          <h3>My Updates</h3>
          <p className="user-saved-subtitle">Post updates for everyone to see. Pin any post to keep it in your portfolio.</p>
        </div>
        <DashboardPosts listings={listings} userId={session?.user?.id} />
      </div>
    </div>
  )
}

// ─── MY SHOP ─────────────────────────────────────────
function MyListingsSection({ session }) {
  const [listings, setListings] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => { loadMyListings() }, [])

  async function loadMyListings() {
    setLoading(true)
    try {
      if (!supabase || !session?.user?.id) return
      const { data, error } = await supabase
        .from('business_listings')
        .select('*')
        .eq('submitted_by', session.user.id)
        .order('created_at', { ascending: false })
      if (error) throw error
      setListings(data || [])
    } catch (e) {
      console.warn('Load my listings:', e.message)
    }
    setLoading(false)
  }

  function startEdit(listing) {
    setEditingId(listing.id)
    setEditForm({
      name: listing.name || '',
      description: listing.description || '',
      phone: listing.phone || '',
      whatsapp: listing.whatsapp || '',
      website: listing.website || '',
      instagram: listing.instagram || '',
      hours: listing.hours || '',
      area: listing.area || '',
      address: listing.address || '',
      trade: listing.trade || '',
      category: listing.category || '',
      subcategory: listing.subcategory || '',
      price_range: listing.price_range || '',
      experience_years: listing.experience_years || '',
      products: (listing.products || []).join(', '),
    })
  }

  async function saveEdit(id) {
    setSaving(true)
    try {
      const { error } = await supabase
        .from('business_listings')
        .update({
          name: editForm.name.trim(),
          description: editForm.description.trim(),
          phone: editForm.phone.trim() || null,
          whatsapp: editForm.whatsapp.trim() || null,
          website: editForm.website.trim() || null,
          instagram: editForm.instagram.trim() || null,
          hours: editForm.hours.trim() || null,
          area: editForm.area.trim(),
          address: editForm.address.trim() || null,
          trade: editForm.trade.trim() || null,
          category: editForm.category.trim() || null,
          subcategory: editForm.subcategory.trim() || null,
          price_range: editForm.price_range.trim() || null,
          experience_years: editForm.experience_years ? parseInt(editForm.experience_years) : null,
          products: editForm.products ? editForm.products.split(',').map(s => s.trim()).filter(Boolean) : [],
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('submitted_by', session.user.id)
      if (error) throw error
      setToast({ msg: 'Listing updated!', type: 'success' })
      setEditingId(null)
      loadMyListings()
    } catch (e) {
      setToast({ msg: e.message, type: 'error' })
    }
    setSaving(false)
  }

  const statusColors = { pending: '#f59e0b', approved: '#22c55e', rejected: '#ef4444' }
  const statusEmoji = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' }

  return (
    <div className="user-section">
      <div className="user-saved-header">
        <h3><StoreMicrosoftRegular fontSize={20} /> My Business Listings</h3>
        <p className="user-saved-subtitle">Manage your submitted listings. Edit details anytime.</p>
      </div>

      {loading ? (
        <div className="user-empty-state"><p>Loading your listings...</p></div>
      ) : listings.length === 0 ? (
        <div className="user-empty-state">
          <div className="user-empty-icon"><StoreMicrosoftRegular /></div>
          <h3>No listings yet</h3>
          <p>Add your business or trade so people can find you.</p>
          <Link to="/list-your-business/form" className="btn btn-primary">List Your Business</Link>
        </div>
      ) : (
        <div className="my-listings-grid">
          {listings.map(listing => {
            const isEditing = editingId === listing.id
            const photo = listing.logo_url || (Array.isArray(listing.photos) ? listing.photos[0] : null)
            const isHandyman = listing.listing_type === 'handyman'
            return (
              <div key={listing.id} className="my-listing-card">
                <div className="my-listing-header">
                  {photo && (
                    <img src={photo} alt={listing.name} className="my-listing-img"
                      onError={e => { e.target.style.display = 'none' }} />
                  )}
                  {!photo && <div className="my-listing-img-placeholder"></div>}
                  <div className="my-listing-meta">
                    <span className="my-listing-status" style={{ color: statusColors[listing.status] || '#888' }}>
                      {listing.status?.charAt(0).toUpperCase() + listing.status?.slice(1)}
                    </span>
                    <span className="my-listing-type">{isHandyman ? 'Handyman' : 'Business'}</span>
                  </div>
                </div>

                {isEditing ? (
                  <div className="my-listing-edit-form">
                    <div className="user-edit-field">
                      <label>{isHandyman ? 'Full Name' : 'Business Name'}</label>
                      <input value={editForm.name} onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} />
                    </div>
                    <div className="user-edit-field">
                      <label>Description</label>
                      <textarea value={editForm.description} onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))} rows={3} maxLength={500} />
                    </div>
                    {isHandyman && (
                      <>
                        <div className="user-edit-row">
                          <div className="user-edit-field">
                            <label>Trade / Skill</label>
                            <input value={editForm.trade} onChange={e => setEditForm(p => ({ ...p, trade: e.target.value }))} placeholder="e.g. Plumber, Electrician" />
                          </div>
                          <div className="user-edit-field">
                            <label>Years of Experience</label>
                            <input type="number" value={editForm.experience_years} onChange={e => setEditForm(p => ({ ...p, experience_years: e.target.value }))} />
                          </div>
                        </div>
                      </>
                    )}
                    {!isHandyman && (
                      <div className="user-edit-row">
                        <div className="user-edit-field">
                          <label>Category</label>
                          <input value={editForm.category} onChange={e => setEditForm(p => ({ ...p, category: e.target.value }))} placeholder="e.g. Restaurant, Hotel" />
                        </div>
                        <div className="user-edit-field">
                          <label>Price Range</label>
                          <input value={editForm.price_range} onChange={e => setEditForm(p => ({ ...p, price_range: e.target.value }))} placeholder="e.g. ₦5,000, ₦15,000" />
                        </div>
                      </div>
                    )}
                    <div className="user-edit-row">
                      <div className="user-edit-field">
                        <label>Phone</label>
                        <input type="tel" value={editForm.phone} onChange={e => setEditForm(p => ({ ...p, phone: e.target.value }))} />
                      </div>
                      <div className="user-edit-field">
                        <label>WhatsApp</label>
                        <input type="tel" value={editForm.whatsapp} onChange={e => setEditForm(p => ({ ...p, whatsapp: e.target.value }))} />
                      </div>
                    </div>
                    <div className="user-edit-row">
                      <div className="user-edit-field">
                        <label>Website</label>
                        <input value={editForm.website} onChange={e => setEditForm(p => ({ ...p, website: e.target.value }))} />
                      </div>
                      <div className="user-edit-field">
                        <label>Instagram</label>
                        <input value={editForm.instagram} onChange={e => setEditForm(p => ({ ...p, instagram: e.target.value }))} placeholder="@handle" />
                      </div>
                    </div>
                    <div className="user-edit-row">
                      <div className="user-edit-field">
                        <label>Area / Location</label>
                        <input value={editForm.area} onChange={e => setEditForm(p => ({ ...p, area: e.target.value }))} />
                      </div>
                      <div className="user-edit-field">
                        <label>Opening Hours</label>
                        <input value={editForm.hours} onChange={e => setEditForm(p => ({ ...p, hours: e.target.value }))} placeholder="e.g. Mon-Sat 9am-6pm" />
                      </div>
                    </div>
                    <div className="user-edit-field">
                      <label>Full Address</label>
                      <input value={editForm.address} onChange={e => setEditForm(p => ({ ...p, address: e.target.value }))} />
                    </div>
                    {!isHandyman && (
                      <div className="user-edit-field">
                        <label>Products / Services (comma-separated)</label>
                        <input value={editForm.products} onChange={e => setEditForm(p => ({ ...p, products: e.target.value }))} placeholder="e.g. Jollof Rice, Suya, Small Chops" />
                      </div>
                    )}
                    <div className="user-edit-actions">
                      <button className="btn btn-primary btn-sm" onClick={() => saveEdit(listing.id)} disabled={saving}>
                        {saving ? 'Saving...' : 'Save Changes'}
                      </button>
                      <button className="btn btn-outline btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                    </div>

                    {/* Portfolio Gallery */}
                    <div className="my-listing-gallery">
                      <div className="my-listing-gallery-header">
                        <span>Portfolio</span>
                        <Link to={`/business/${listing.id}`} className="my-listing-gallery-link">View full gallery →</Link>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="my-listing-info">
                    <h4 className="my-listing-name">{listing.name}</h4>
                    <p className="my-listing-area">{listing.area}{listing.address ? ` · ${listing.address}` : ''}</p>
                    {listing.trade && <p className="my-listing-trade">{listing.trade}{listing.experience_years ? ` · ${listing.experience_years}yrs exp` : ''}</p>}
                    {listing.category && <p className="my-listing-trade">{listing.category}</p>}
                    {listing.description && <p className="my-listing-desc">{listing.description}</p>}
                    <div className="my-listing-actions">
                      <button className="btn btn-outline btn-sm" onClick={() => startEdit(listing)}>
                        <EditRegular fontSize={14} /> Edit
                      </button>
                      <Link to={`/business/${listing.id}`} className="btn btn-sm btn-primary">View Page →</Link>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
        <Link to="/list-your-business/form" className="btn btn-primary">+ Open a Shop</Link>
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  )
}

// ─── MY EVENTS ─────────────────────────────────────────
function MyEventsSection({ session }) {
  const navigate = useNavigate()
  const [organized, setOrganized] = useState([])
  const [attending, setAttending] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [viewRsvps, setViewRsvps] = useState(null) // event id
  const [rsvpList, setRsvpList] = useState([])
  const [rsvpLoading, setRsvpLoading] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    if (!session?.user?.id) return
    loadEvents()
  }, [session])

  async function loadEvents() {
    setLoading(true)
    try {
      const { data: org } = await supabase.from('events')
        .select('*').eq('organizer_id', session.user.id)
        .order('created_at', { ascending: false })
      setOrganized(org || [])

      const { data: rsvps } = await supabase.from('event_rsvps')
        .select('*, events(*)').eq('user_id', session.user.id)
        .neq('status', 'not_interested')
      setAttending((rsvps || []).filter(r => r.events))
    } catch (e) { console.warn('Events load:', e.message) }
    setLoading(false)
  }

  function formatDate(d) {
    return new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
  }
  function toInputDate(d) { return d ? d.substring(0, 10) : '' }
  function toInputTime(d) { return d ? d.substring(11, 16) : '' }

  // ── Edit ──
  function startEditEvent(ev) {
    setEditingId(ev.id)
    setEditForm({
      title: ev.title || '',
      description: ev.description || '',
      about: ev.about || '',
      category: ev.category || '',
      venue_name: ev.venue_name || '',
      venue_address: ev.venue_address || '',
      venue_type: ev.venue_type || 'physical',
      meeting_link: ev.meeting_link || '',
      start_date: toInputDate(ev.start_date),
      start_time: toInputTime(ev.start_date),
      end_date: toInputDate(ev.end_date),
      end_time: toInputTime(ev.end_date),
      is_free: ev.is_free ?? true,
      price: ev.price || '',
      payment_link: ev.payment_link || '',
      visibility: ev.visibility || 'public',
    })
  }

  async function saveEventEdit(id) {
    setSaving(true)
    try {
      const startDT = `${editForm.start_date}T${editForm.start_time || '00:00'}:00`
      const endDT = editForm.end_date ? `${editForm.end_date}T${editForm.end_time || '23:59'}:00` : null
      const { error } = await supabase.from('events').update({
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        about: editForm.about.trim() || null,
        category: editForm.category.trim(),
        venue_name: editForm.venue_name.trim(),
        venue_address: editForm.venue_address.trim() || null,
        venue_type: editForm.venue_type,
        meeting_link: editForm.meeting_link.trim() || null,
        start_date: startDT,
        end_date: endDT,
        is_free: editForm.is_free,
        price: editForm.is_free ? null : parseFloat(editForm.price) || null,
        payment_link: editForm.is_free ? null : editForm.payment_link.trim() || null,
        visibility: editForm.visibility,
        updated_at: new Date().toISOString(),
      }).eq('id', id).eq('organizer_id', session.user.id)
      if (error) throw error
      setToast({ msg: 'Event updated!', type: 'success' })
      setEditingId(null)
      loadEvents()
    } catch (e) { setToast({ msg: e.message, type: 'error' }) }
    setSaving(false)
  }

  // ── Actions ──
  async function cancelEvent(id) {
    if (!confirm('Cancel this event? Attendees won\'t be notified automatically.')) return
    await supabase.from('events').update({ status: 'cancelled' }).eq('id', id)
    loadEvents()
  }
  async function republishEvent(id) {
    await supabase.from('events').update({ status: 'published' }).eq('id', id)
    loadEvents()
  }
  async function deleteEvent(id) {
    if (!confirm('Permanently delete this event and all RSVPs?')) return
    await supabase.from('event_rsvps').delete().eq('event_id', id)
    await supabase.from('events').delete().eq('id', id)
    loadEvents()
  }

  function copyReminder(ev) {
    const url = `${window.location.origin}/pass/${ev.slug}`
    const diff = new Date(ev.start_date) - new Date()
    const days = Math.max(0, Math.floor(diff / 86400000))
    const msg = `${ev.title}, ${days > 0 ? days + ' days to go!' : 'Happening now!'}\n${formatDate(ev.start_date)}\n${ev.venue_name || 'TBA'}\nRSVP: ${url}`
    navigator.clipboard?.writeText(msg)
    setToast({ msg: 'Reminder copied!', type: 'success' })
  }

  // ── RSVP Viewer ──
  async function loadRsvps(eventId) {
    setViewRsvps(eventId)
    setRsvpLoading(true)
    try {
      const { data } = await supabase.from('event_rsvps')
        .select('*, profiles:user_id(full_name, email, username)')
        .eq('event_id', eventId)
        .order('created_at', { ascending: false })
      setRsvpList(data || [])
    } catch (e) { console.warn(e) }
    setRsvpLoading(false)
  }

  if (loading) return <div className="de-empty"><div className="ed-spinner" style={{ margin: '0 auto' }} /></div>

  return (
    <div>
      <div style={{ marginBottom: '1rem' }}>
        <button className="btn btn-primary" onClick={() => navigate('/pass/create')}>
          + Create New Event
        </button>
      </div>

      {/* ── Organized Events ── */}
      <div className="de-section">
        <h3><CalendarRegular fontSize={18} /> Events I'm Organizing ({organized.length})</h3>
        {organized.length === 0 ? (
          <div className="de-empty">You haven't created any events yet</div>
        ) : organized.map(ev => {
          const isEditing = editingId === ev.id
          const showingRsvps = viewRsvps === ev.id

          return (
            <div key={ev.id} className="de-event-card" style={{ cursor: 'default' }}>
              <div className="de-event-top">
                <div>
                  <div className="de-event-title">{ev.title}</div>
                  <div className="de-event-meta">
                    <span>{formatDate(ev.start_date)}</span>
                    <span>{ev.category}</span>
                    <span>{ev.visibility === 'public' ? 'Public' : 'Private'}</span>
                    <span>{ev.is_free ? 'Free' : `₦${Number(ev.price).toLocaleString()}`}</span>
                  </div>
                </div>
                <span className={`de-event-status ${ev.status}`}>{ev.status}</span>
              </div>

              {/* Action buttons */}
              <div className="de-actions">
                <Link to={`/pass/${ev.slug}`} className="btn btn-outline btn-sm">View Event</Link>
                <button className="btn btn-outline btn-sm" onClick={() => isEditing ? setEditingId(null) : startEditEvent(ev)}>
                  <EditRegular fontSize={14} /> {isEditing ? 'Cancel Edit' : 'Edit'}
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => showingRsvps ? setViewRsvps(null) : loadRsvps(ev.id)}>
                  <PeopleRegular fontSize={14} /> {showingRsvps ? 'Hide RSVPs' : 'RSVPs'}
                </button>
                <button className="btn btn-outline btn-sm" onClick={() => copyReminder(ev)}>
                  <CopyRegular fontSize={14} /> Reminder
                </button>
                {ev.status === 'published' && (
                  <button className="btn btn-outline btn-sm" onClick={() => cancelEvent(ev.id)} style={{ color: '#f59e0b' }}>Cancel</button>
                )}
                {ev.status === 'cancelled' && (
                  <>
                    <button className="btn btn-outline btn-sm" onClick={() => republishEvent(ev.id)} style={{ color: '#22c55e' }}>Republish</button>
                    <button className="btn btn-outline btn-sm" onClick={() => deleteEvent(ev.id)} style={{ color: '#ef4444' }}>
                      <DeleteRegular fontSize={14} /> Delete
                    </button>
                  </>
                )}
              </div>

              {/* ── Inline Edit Form ── */}
              {isEditing && (
                <div className="my-listing-edit-form" style={{ marginTop: '0.75rem' }}>
                  <div className="user-edit-field">
                    <label>Event Title</label>
                    <input value={editForm.title} onChange={e => setEditForm(p => ({ ...p, title: e.target.value }))} />
                  </div>
                  <div className="user-edit-field">
                    <label>Short Description</label>
                    <textarea value={editForm.description} onChange={e => setEditForm(p => ({ ...p, description: e.target.value }))} rows={2} maxLength={200} />
                  </div>
                  <div className="user-edit-field">
                    <label>About / Details</label>
                    <textarea value={editForm.about} onChange={e => setEditForm(p => ({ ...p, about: e.target.value }))} rows={3} maxLength={1000} />
                  </div>
                  <div className="user-edit-row">
                    <div className="user-edit-field">
                      <label>Category</label>
                      <input value={editForm.category} onChange={e => setEditForm(p => ({ ...p, category: e.target.value }))} />
                    </div>
                    <div className="user-edit-field">
                      <label>Venue Type</label>
                      <select value={editForm.venue_type} onChange={e => setEditForm(p => ({ ...p, venue_type: e.target.value }))} className="ce-select">
                        <option value="physical">Physical</option>
                        <option value="virtual">Virtual</option>
                        <option value="hybrid">Hybrid</option>
                      </select>
                    </div>
                  </div>
                  <div className="user-edit-row">
                    <div className="user-edit-field">
                      <label>Venue Name</label>
                      <input value={editForm.venue_name} onChange={e => setEditForm(p => ({ ...p, venue_name: e.target.value }))} />
                    </div>
                    <div className="user-edit-field">
                      <label>Venue Address</label>
                      <input value={editForm.venue_address} onChange={e => setEditForm(p => ({ ...p, venue_address: e.target.value }))} />
                    </div>
                  </div>
                  {(editForm.venue_type === 'virtual' || editForm.venue_type === 'hybrid') && (
                    <div className="user-edit-field">
                      <label>Meeting Link</label>
                      <input value={editForm.meeting_link} onChange={e => setEditForm(p => ({ ...p, meeting_link: e.target.value }))} placeholder="https://meet.google.com/..." />
                    </div>
                  )}
                  <div className="user-edit-row">
                    <div className="user-edit-field">
                      <label>Start Date</label>
                      <input type="date" value={editForm.start_date} onChange={e => setEditForm(p => ({ ...p, start_date: e.target.value }))} />
                    </div>
                    <div className="user-edit-field">
                      <label>Start Time</label>
                      <input type="time" value={editForm.start_time} onChange={e => setEditForm(p => ({ ...p, start_time: e.target.value }))} />
                    </div>
                  </div>
                  <div className="user-edit-row">
                    <div className="user-edit-field">
                      <label>End Date</label>
                      <input type="date" value={editForm.end_date} onChange={e => setEditForm(p => ({ ...p, end_date: e.target.value }))} />
                    </div>
                    <div className="user-edit-field">
                      <label>End Time</label>
                      <input type="time" value={editForm.end_time} onChange={e => setEditForm(p => ({ ...p, end_time: e.target.value }))} />
                    </div>
                  </div>
                  <div className="user-edit-row">
                    <div className="user-edit-field">
                      <label>Pricing</label>
                      <select value={editForm.is_free ? 'free' : 'paid'} onChange={e => setEditForm(p => ({ ...p, is_free: e.target.value === 'free' }))} className="ce-select">
                        <option value="free">Free</option>
                        <option value="paid">Paid</option>
                      </select>
                    </div>
                    {!editForm.is_free && (
                      <div className="user-edit-field">
                        <label>Price (₦)</label>
                        <input type="number" value={editForm.price} onChange={e => setEditForm(p => ({ ...p, price: e.target.value }))} />
                      </div>
                    )}
                  </div>
                  {!editForm.is_free && (
                    <div className="user-edit-field">
                      <label>Payment Link</label>
                      <input value={editForm.payment_link} onChange={e => setEditForm(p => ({ ...p, payment_link: e.target.value }))} placeholder="Bank details or WhatsApp link" />
                    </div>
                  )}
                  <div className="user-edit-field">
                    <label>Visibility</label>
                    <select value={editForm.visibility} onChange={e => setEditForm(p => ({ ...p, visibility: e.target.value }))} className="ce-select">
                      <option value="public">Public (visible on Wanda)</option>
                      <option value="private">Private (invite link only)</option>
                    </select>
                  </div>
                  <div className="user-edit-actions">
                    <button className="btn btn-primary btn-sm" onClick={() => saveEventEdit(ev.id)} disabled={saving}>
                      {saving ? 'Saving...' : 'Save Changes'}
                    </button>
                    <button className="btn btn-outline btn-sm" onClick={() => setEditingId(null)}>Cancel</button>
                  </div>
                </div>
              )}

              {/* ── RSVP Viewer ── */}
              {showingRsvps && (
                <div style={{ marginTop: '0.75rem' }}>
                  {rsvpLoading ? (
                    <div className="de-empty"><div className="ed-spinner" style={{ margin: '0 auto', width: 20, height: 20 }} /></div>
                  ) : rsvpList.length === 0 ? (
                    <div className="de-empty">No RSVPs yet</div>
                  ) : (
                    <div style={{ background: 'var(--bg)', borderRadius: '0.5rem', padding: '0.5rem', maxHeight: 300, overflowY: 'auto' }}>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                        {rsvpList.length} total, {rsvpList.filter(r => r.status === 'interested').length} going, {rsvpList.filter(r => r.status === 'maybe').length} maybe
                      </div>
                      {rsvpList.map(r => {
                        const name = r.guest_name || r.profiles?.full_name || r.profiles?.username || 'Anonymous'
                        const contact = r.guest_email || r.profiles?.email || r.guest_phone || '—'
                        return (
                          <div key={r.id} style={{
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            padding: '0.4rem 0.5rem', borderBottom: '1px solid var(--border)',
                            fontSize: '0.85rem',
                          }}>
                            <div>
                              <div style={{ color: 'var(--text)', fontWeight: 500 }}>{name}</div>
                              <div style={{ color: 'var(--text-secondary)', fontSize: '0.75rem' }}>
                                {contact}
                              </div>
                            </div>
                            <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
                              <span className={`de-rsvp-badge ${r.status === 'interested' ? 'going' : 'maybe'}`}>
                                {r.status === 'interested' ? 'Going' : 'Maybe'}
                              </span>
                              {r.has_paid && <span className="de-rsvp-badge paid">Paid</span>}
                            </div>
                          </div>
                        )
                      })}
                      <div style={{ textAlign: 'center', marginTop: '0.5rem' }}>
                        <Link to={`/pass/${ev.slug}/ticket`} className="btn btn-outline btn-sm" style={{ fontSize: '0.75rem' }}>
                          View / Download Ticket
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* ── Attending Events ── */}
      <div className="de-section">
        <h3><PeopleRegular fontSize={18} /> Events I'm Attending ({attending.length})</h3>
        {attending.length === 0 ? (
          <div className="de-empty">You haven't RSVP'd to any events. <Link to="/pass" style={{ color: 'var(--primary)' }}>Browse events →</Link></div>
        ) : attending.map(r => (
          <Link to={`/pass/${r.events.slug}`} key={r.id} className="de-event-card">
            <div className="de-event-top">
              <div>
                <div className="de-event-title">{r.events.title}</div>
                <div className="de-event-meta">
                  <span>{formatDate(r.events.start_date)}</span>
                  <span>{r.events.category}</span>
                </div>
              </div>
              <div>
                <span className={`de-rsvp-badge ${r.status === 'interested' ? 'going' : 'maybe'}`}>
                  {r.status === 'interested' ? 'Going' : 'Maybe'}
                </span>
                {r.has_paid && <span className="de-rsvp-badge paid" style={{ marginLeft: 4 }}>Paid</span>}
              </div>
            </div>
          </Link>
        ))}
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  )
}

// ─── TOAST ───────────────────────────────────────────────
function Toast({ msg, type, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 3000); return () => clearTimeout(t) }, [onClose])
  return (
    <div className={`user-toast user-toast-${type}`}>
      {type === 'success' ? <CheckmarkCircleRegular style={{ verticalAlign: 'middle' }} /> : ''} {msg}
    </div>
  )
}
