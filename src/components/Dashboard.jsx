import { useState, useEffect } from 'react'
import { img } from '../lib/imageOptimizer.js'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { goBack } from '../lib/nav.js'
import { WalletSection, OrdersSection } from './dashboard/MoneySections.jsx'
import MyEvents from './dashboard/MyEvents.jsx'
import { signOut, getProfile, getFavorites, toggleFavorite, supabase } from '../lib/supabase.js'
import ListBusiness from './ListBusiness.jsx'
import { ProfileImg } from './Header.jsx'
import { PersonRegular, EditRegular, CheckmarkCircleRegular, CompassNorthwestRegular, SettingsRegular, HeartRegular, StoreMicrosoftRegular, SignOutRegular, ChevronRightRegular, ArrowLeftRegular, DeleteRegular, CalendarRegular, ShareRegular, WalletRegular, ReceiptRegular, ArrowTrendingRegular, TaskListLtrRegular } from '@fluentui/react-icons'

import { UpdatesFeed } from './SellerPosts.jsx'
import Settings from './Settings.jsx'
import DeveloperEarnings from './DeveloperEarnings.jsx'
import DeveloperTasks from './DeveloperTasks.jsx'
import { isDeveloper } from '../lib/developers.js'
import { myAccountDrafts } from '../lib/accountDrafts.js'
import SEO from './SEO.jsx'
import { EmptyState } from './ui/index.jsx'
import './dashboard.css'



const SIDEBAR_SECTIONS = [
  { id: 'wallet', label: 'Wallet', icon: <WalletRegular /> },
  { id: 'orders', label: 'Orders', icon: <ReceiptRegular /> },
  { id: 'posts', label: 'Updates', icon: <ShareRegular /> },
  { id: 'events', label: 'My Events', icon: <CalendarRegular /> },
  { id: 'listings', label: 'My Shop', icon: <StoreMicrosoftRegular /> },
  { id: 'saved', label: 'Saved Places', icon: <HeartRegular /> },
  { id: 'account', label: 'Settings', icon: <SettingsRegular /> },
]
// shown to Wanda's business developers only
const EARNINGS = { id: 'earnings', label: 'Earnings', icon: <ArrowTrendingRegular /> }
const TASKS = { id: 'tasks', label: 'Tasks', icon: <TaskListLtrRegular /> }



// ─── MAIN DASHBOARD ───────────────────────────────────────
export default function Dashboard({ session: sessionProp, profile: profileProp }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab')
  const wide = typeof window !== 'undefined' && window.matchMedia?.('(min-width: 900px)').matches
  // phones open on the list of sections (like X's settings); wide screens show the wallet beside it
  // earnings: a link from a notification opens it; developers also see it in the list
  const active = [...SIDEBAR_SECTIONS.map((s) => s.id), 'seller', 'earnings', 'tasks'].includes(tab) ? tab : (wide ? 'wallet' : null)
  const [developer, setDeveloper] = useState(false)
  // The app passes session and profile; if it hasn't yet (straight after OAuth), look them up here.
  const [ownSession, setSession] = useState(null)
  const [ownProfile, setProfile] = useState(null)
  const [checking, setLoading] = useState(!sessionProp && !!supabase)
  // a newer profile from the app replaces one fetched here
  const [seenProfileProp, setSeenProfileProp] = useState(profileProp)
  if (profileProp !== seenProfileProp) { setSeenProfileProp(profileProp); setProfile(null) }
  const session = sessionProp || ownSession
  const profile = ownProfile || profileProp
  const loading = !sessionProp && checking

  useEffect(() => {
    if (sessionProp || !supabase) return

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (s) {
        setSession(s)
        // Also fetch profile
        getProfile(s.user.id).then((data) => { if (data) setProfile(data) }).catch(() => {})
      }
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      if (s?.user) {
        getProfile(s.user.id).then((data) => { if (data) setProfile(data) }).catch(() => {})
      }
    })
    return () => subscription.unsubscribe()
  }, [sessionProp])

  // PWA: When user returns from browser (after OAuth), re-check session
  useEffect(() => {
    if (!supabase) return
    function handleResume() {
      if (document.visibilityState !== 'visible') return
      supabase.auth.getSession().then(({ data: { session: s } }) => {
        if (s && !session) {
          setSession(s)
          setLoading(false)
          getProfile(s.user.id).then((data) => { if (data) setProfile(data) }).catch(() => {})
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

  const userId = session?.user?.id
  useEffect(() => { if (userId) isDeveloper(userId).then(setDeveloper) }, [userId])
  const sections = developer ? [...SIDEBAR_SECTIONS.slice(0, 5), TASKS, EARNINGS, ...SIDEBAR_SECTIONS.slice(5)] : SIDEBAR_SECTIONS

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

  const displayPlayerName = profile ? (profile.username || profile.full_name || session.user?.email?.split('@')[0] || 'Explorer') : 'Explorer'

  function handleNav(id) {
    setParams({ tab: id })
  }

  // no "Your space" start page any more: your profile links straight to each section
  if (!active) return <Navigate to="/me" replace />


  return (
    <div className="user-layout">
      <SEO title={[...SIDEBAR_SECTIONS, EARNINGS, TASKS].find((s) => s.id === active)?.label || 'Account'} noIndex />
      {/* sections: a sidebar on wide screens, the start page on phones */}
      <aside className={`user-sidebar ${active ? '' : 'user-sidebar--home'}`}>
        <Link to={`/profile/${session.user.id}`} className="user-sidebar-profile">
          <div className="user-sidebar-avatar"><ProfileImg profile={profile} size={40} /></div>
          <div className="user-sidebar-info">
            <div className="user-sidebar-name">{displayPlayerName}</div>
            <div className="user-sidebar-level" style={{ color: 'var(--text-secondary)' }}>View your profile</div>
          </div>
        </Link>
        <nav className="user-nav">
          <Link to={`/profile/${session.user.id}`} className="user-nav-item"><span className="user-nav-icon"><PersonRegular /></span><span className="user-nav-label">Your profile</span><ChevronRightRegular className="user-nav-arrow" fontSize={14} /></Link>
          {sections.map((s) => (
            <button key={s.id} className={`user-nav-item ${active === s.id ? 'active' : ''}`} onClick={() => handleNav(s.id)}>
              <span className="user-nav-icon">{s.icon}</span>
              <span className="user-nav-label">{s.label}</span>
              <ChevronRightRegular className="user-nav-arrow" fontSize={14} />
            </button>
          ))}
          <button className="user-nav-item user-signout-btn" onClick={() => { signOut(); navigate('/') }}>
            <span className="user-nav-icon"><SignOutRegular /></span>
            <span className="user-nav-label">Sign out</span>
          </button>
        </nav>
      </aside>

      {active && (
      <main className="user-main">
        <div className="user-mobile-header">
          <button className="user-menu-btn" aria-label="Back" onClick={() => goBack(navigate, '/dashboard')}><ArrowLeftRegular fontSize={22} /></button>
          <h2>{[...SIDEBAR_SECTIONS, EARNINGS, TASKS].find((s) => s.id === active)?.label || 'Account'}</h2>
        </div>

        <div className="user-content">
          {active === 'wallet' && <WalletSection session={session} />}
          {active === 'orders' && <OrdersSection session={session} />}
          {active === 'posts' && (
            <PostsTab session={session} profile={profile} />
          )}
          {active === 'listings' && <MyListingsSection session={session} />}
          {active === 'events' && <MyEvents session={session} />}
          {active === 'saved' && <SavedSection session={session} />}
          {active === 'seller' && <SellerSection session={session} />}
          {active === 'account' && <Settings session={session} profile={profile} />}
          {/* a business developer's tasks and earnings live in their dashboard (old links and notifications land here) */}
          {active === 'earnings' && (developer ? <Navigate to="/admin?tab=dev_earnings" replace /> : <DeveloperEarnings />)}
          {active === 'tasks' && (developer ? <Navigate to="/admin?tab=dev_tasks" replace /> : <DeveloperTasks />)}
        </div>
      </main>
      )}
    </div>
  )
}

// ─── SAVED PLACES ────────────────────────────────────────
function SavedSection({ session }) {
  const [favorites, setFavorites] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => { loadFavorites() }, []) // eslint-disable-line react-hooks/exhaustive-deps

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
      {loading ? (
        <div className="user-empty-state"><p>Loading...</p></div>
      ) : favorites.length === 0 ? (
        <EmptyState icon={<HeartRegular />} title="No saved places yet" action={<Link to="/explore" className="ui-btn ui-btn--primary">Explore Nigeria</Link>}>
          Tap the heart on any place to keep it here.
        </EmptyState>
      ) : (
        <div className="user-saved-grid">
          {favorites.map(fav => (
            <div key={fav.listing_id || fav.id} className="user-saved-card">
              <div className="user-saved-img">
                {fav.listing_photo
                  ? <img src={img(fav.listing_photo, 320)} alt={fav.listing_name} onError={e => { e.target.style.display = 'none' }} />
                  : <div className="user-saved-placeholder"><HeartRegular /></div>
                }
              </div>
              <div className="user-saved-info">
                <h4>{fav.listing_name || fav.listing_id}</h4>
                <p>{fav.listing_area && `${fav.listing_area}`} {fav.listing_category && `· ${fav.listing_category}`}</p>
              </div>
              <div className="user-saved-actions">
                <Link to={`/explore/${fav.listing_id}`} className="ui-btn ui-btn--primary">View</Link>
                <button className="ui-btn" aria-label={`Remove ${fav.listing_name || 'this place'} from saved`} onClick={() => removeFavorite(fav.listing_id)}><DeleteRegular /></button>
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

// ─── MY UPDATES ──────────────────────────────────────
function PostsTab({ session, profile }) {
  return (
    <div className="db-panel">
      <div className="user-section">
        <div className="user-saved-header">
          <h3>My updates</h3>
          <p className="user-saved-subtitle">Everything you post shows on your profile and in <Link to="/updates">Updates</Link>.</p>
        </div>
        <UpdatesFeed session={session} profile={profile} userId={session?.user?.id} composer
          empty={<p className="user-saved-subtitle">You haven’t posted yet. Share new stock, a promo or what you’re up to.</p>} />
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
  const [unfinished, setUnfinished] = useState([]) // listings saved for later

  useEffect(() => { loadMyListings() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true
    myAccountDrafts().then((d) => { if (live) setUnfinished(d.filter((x) => x.kind === 'listing')) })
    return () => { live = false }
  }, [])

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

  return (
    <div className="user-section">
      {unfinished.length > 0 && (
        <section className="mev-sec" style={{ marginBottom: 16 }}>
          <h3>Unfinished ({unfinished.length})</h3>
          {unfinished.map((d) => (
            <Link key={d.ref || 'new'} to={`/list-your-business/form${d.ref ? `?edit=${d.ref}` : ''}`} className="mev-card mev-draft">
              <span className="mev-draft-text"><b>{d.title || 'Your listing'}</b><small>Saved {new Date(d.updated_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</small></span>
              <span className="ui-btn ui-btn--soft">Continue</span>
            </Link>
          ))}
        </section>
      )}
      {loading ? (
        <div className="user-empty-state"><p>Loading your listings...</p></div>
      ) : listings.length === 0 ? (unfinished.length > 0 ? null : (
        <EmptyState icon={<StoreMicrosoftRegular />} title="No shop yet" action={<Link to="/list-your-business/form" className="ui-btn ui-btn--primary">Open a shop</Link>}>
          Add your business or trade so people can find you.
        </EmptyState>)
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
                    <img src={img(photo, 320)} alt={listing.name} className="my-listing-img"
                      onError={e => { e.target.style.display = 'none' }} />
                  )}
                  {!photo && <div className="my-listing-img-placeholder"><StoreMicrosoftRegular /></div>}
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

      {listings.length > 0 && (
        <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
          <Link to="/list-your-business/form" className="ui-btn">Add another shop</Link>
        </div>
      )}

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
