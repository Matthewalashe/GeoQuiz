import { useState, useEffect } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { getOrCreateConversation } from '../lib/messaging.js'
import { getLevel } from '../engine/xp.js'
import { LocationRegular, ShareRegular, ChatRegular, ArrowLeftRegular, StarRegular, CallRegular, DeleteRegular, PersonRegular, SearchRegular, EditRegular, StoreMicrosoftRegular, LinkRegular, CopyRegular, CheckmarkRegular, FireRegular, WrenchRegular } from '@fluentui/react-icons'
import { parseStringArray } from '../lib/cms.js'
import { getProfilePosts, deletePost, timeAgo } from '../lib/sellerPosts.js'

function formatWhatsApp(number) {
  if (!number) return ''
  let digits = number.replace(/\D/g, '')
  if (digits.startsWith('0')) digits = '234' + digits.slice(1)
  else if (!digits.startsWith('234')) digits = '234' + digits
  return digits
}

export default function Profile() {
  const { userId } = useParams()
  const navigate = useNavigate()
  
  const [profile, setProfile] = useState(null)
  const [listings, setListings] = useState([])
  const [userPosts, setUserPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [currentUser, setCurrentUser] = useState(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setCurrentUser(data?.session?.user || null)
    })
  }, [])

  useEffect(() => {
    async function fetchProfile() {
      if (!userId) return
      setLoading(true)
      try {
        const { data: profData, error: profErr } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .single()
          
        if (profErr) throw profErr
        setProfile(profData)

        // Auto-generate referral code if missing (own profile only)
        if (profData && !profData.referral_code && currentUser?.id === userId) {
          const code = userId.slice(0, 8)
          supabase.from('profiles').update({ referral_code: code }).eq('id', userId)
            .then(() => setProfile(p => ({ ...p, referral_code: code })))
            .catch(() => {})
        }
        
        // Load user's business listings
        const { data: bizData } = await supabase
          .from('business_listings')
          .select('*')
          .eq('submitted_by', userId)
          .order('created_at', { ascending: false })
          
        setListings(bizData || [])

        // Load user's posts (all of them, no time filter)
        getProfilePosts(userId).then(posts => setUserPosts(posts || []))
        
        // Track profile view for notifications
        if (currentUser?.id && currentUser.id !== userId) {
          supabase.from('profile_views').insert({
            viewer_id: currentUser.id,
            viewed_user_id: userId
          }).then(() => {}).catch(() => {})
        }
        
      } catch (err) {
        console.error(err)
        setError('User not found.')
      } finally {
        setLoading(false)
      }
    }
    fetchProfile()
  }, [userId])
  const [msgLoading, setMsgLoading] = useState(false)
  const [msgError, setMsgError] = useState(null)

  const handleMessage = async () => {
    if (!currentUser) {
      navigate('/auth?redirect=' + encodeURIComponent(window.location.pathname))
      return
    }
    if (currentUser.id === userId) return
    
    setMsgLoading(true)
    setMsgError(null)
    try {
      const { conversation } = await getOrCreateConversation(currentUser.id, userId)
      if (conversation) {
        navigate(`/messages/${conversation.id}`)
      } else {
        setMsgError('Could not start conversation. Please try again.')
      }
    } catch (err) {
      console.error('Message error:', err)
      setMsgError("Messaging isn't ready yet. Try again in a moment.")
    }
    setMsgLoading(false)
  }

  const handleShare = () => {
    const url = window.location.href
    if (navigator.share) {
      navigator.share({ title: `${profile?.username || 'Profile'} on Wanda`, url })
    } else {
      navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const copyReferral = () => {
    const link = `${window.location.origin}/auth?ref=${profile?.referral_code || userId.slice(0, 8)}`
    if (navigator.share) {
      navigator.share({ title: 'Join me on Wanda!', text: 'Check out Wanda. Find local places, shops and events across Nigeria!', url: link })
    } else {
      navigator.clipboard.writeText(link)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div style={{ textAlign: 'center', color: 'var(--text-sub)' }}>
 <div style={{ fontSize: '2rem', marginBottom: '0.5rem', animation: 'pulse 1.5s infinite' }}></div>
          Loading profile...
        </div>
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center' }}>
 <div style={{ fontSize: '3rem', marginBottom: '1rem' }}></div>
        <h2 style={{ marginBottom: '0.5rem' }}>User not found</h2>
        <p style={{ color: 'var(--text-sub)', marginBottom: '1.5rem' }}>This profile doesn't exist.</p>
        <button onClick={() => navigate(-1)} className="btn btn-primary">Go Back</button>
      </div>
    )
  }

  const displayName = profile.full_name || profile.username || 'Explorer'
  const displayUsername = profile.username ? `@${profile.username}` : ''
  const initial = displayName.charAt(0).toUpperCase()
  const isOwnProfile = currentUser?.id === userId

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto', paddingBottom: '5rem' }}>
      
      {/* ── Back Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)' }}>
        <button onClick={() => navigate(-1)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text)', padding: '4px', marginRight: '0.75rem' }}>
          <ArrowLeftRegular fontSize={22} />
        </button>
        <span style={{ fontFamily: 'var(--font-head)', fontWeight: 700, fontSize: '1.1rem' }}>
          {isOwnProfile ? 'My Profile' : 'Profile'}
        </span>
      </div>

      {/* ── Hero Card ── */}
      <div style={{ position: 'relative', overflow: 'hidden' }}>
        {/* Gradient Banner */}
        <div style={{
          height: '120px',
          background: profile.cover_image 
            ? `url(${profile.cover_image}) center/cover no-repeat` 
            : '#0F1419',
          position: 'relative'
        }}>
          <div style={{ position: 'absolute', bottom: '-40px', left: '50%', transform: 'translateX(-50%)' }}>
            <div style={{
              width: 88, height: 88, borderRadius: '50%',
              background: '#0F1419',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontSize: '2.2rem', fontWeight: 'bold',
              border: '4px solid var(--bg)',
              overflow: 'hidden', boxShadow: '0 4px 20px rgba(0,0,0,0.3)'
            }}>
              {profile.avatar_url ? (
                <img src={profile.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : initial}
            </div>
          </div>
        </div>

        {/* Profile Info */}
        <div style={{ textAlign: 'center', paddingTop: '3rem', padding: '3rem 1.5rem 1.5rem' }}>
          <h1 style={{ margin: '0 0 0.15rem', fontSize: '1.35rem', fontFamily: 'var(--font-head)', fontWeight: 700 }}>{displayName}</h1>
          {listings.length > 0 && (
            <div style={{ color: 'var(--text-sub)', fontSize: '0.82rem', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: 'center' }}>
 Owner of {listings.map(l => l.name).join(', ')}
            </div>
          )}
          {displayUsername && <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', fontWeight: 500, marginBottom: '0.5rem' }}>{displayUsername}</div>}
          
          {profile.bio && (
            <p style={{ maxWidth: '380px', margin: '0.5rem auto 0', lineHeight: 1.5, color: 'var(--text-sub)', fontSize: '0.9rem' }}>{profile.bio}</p>
          )}
          
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap', color: 'var(--text-sub)', fontSize: '0.82rem', marginTop: '0.75rem' }}>
            {profile.location && (
              <span style={{ display: 'flex', alignItems: 'center', gap: '3px' }}><LocationRegular fontSize={14} /> {profile.location}</span>
            )}
            {profile.created_at && <span>Joined {new Date(profile.created_at).toLocaleDateString('en-NG', { month: 'short', year: 'numeric' })}</span>}
          </div>
        </div>
      </div>

      {/* ── Action Buttons ── */}
      {!isOwnProfile && (
        <>
          {/* Contact row: Call, WhatsApp (from business), Message, Challenge */}
          <div style={{ display: 'grid', gridTemplateColumns: listings.length > 0 && listings[0].phone ? (listings[0].whatsapp ? 'repeat(4, 1fr)' : 'repeat(3, 1fr)') : 'repeat(2, 1fr)', gap: '0.4rem', padding: '0 1rem', marginBottom: '0.5rem' }}>
            {listings.length > 0 && listings[0].phone && (
              <a href={`tel:${listings[0].phone}`} style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
                background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px',
                padding: '10px 6px', textDecoration: 'none', color: 'var(--text)', fontSize: '0.75rem', fontWeight: 600
              }}>
                <CallRegular fontSize={18} style={{ color: '#22c55e' }} />
                Call
              </a>
            )}
            {listings.length > 0 && listings[0].whatsapp && (
              <a href={`https://wa.me/${formatWhatsApp(listings[0].whatsapp)}`} target="_blank" rel="noopener noreferrer" style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
                background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px',
                padding: '10px 6px', textDecoration: 'none', color: 'var(--text)', fontSize: '0.75rem', fontWeight: 600
              }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="#25D366"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                WhatsApp
              </a>
            )}
            <button onClick={handleMessage} disabled={msgLoading} style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
              background: '#0F1419', border: 'none', borderRadius: '12px',
              padding: '10px 6px', color: '#fff', fontSize: '0.75rem', fontWeight: 600,
              cursor: msgLoading ? 'wait' : 'pointer', opacity: msgLoading ? 0.7 : 1
            }}>
              <ChatRegular fontSize={18} />
              {msgLoading ? '...' : 'Message'}
            </button>
            <button onClick={async () => {
              // Create challenge record (triggers notification)
              if (currentUser?.id) {
                try {
                  await supabase.from('game_challenges').insert({
                    challenger_id: currentUser.id,
                    challenged_id: userId,
                    game_slug: 'map_quiz',
                    status: 'pending'
                  })
                } catch(e) { console.warn('Challenge notify:', e) }
              }
              navigate(`/play?challenge=${userId}&name=${encodeURIComponent(profile?.username || profile?.full_name || 'Explorer')}`)
            }} style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
              background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '12px',
              padding: '10px 6px', color: 'var(--text)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer'
            }}>
 <span style={{ fontSize: '1.1rem' }}></span>
              Challenge
            </button>
          </div>
          {/* Share row */}
          <div style={{ display: 'flex', gap: '0.5rem', padding: '0 1rem', marginBottom: '1.25rem' }}>
            <button onClick={handleShare} style={{
              flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
              background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: '12px',
              padding: '9px 16px', fontWeight: 600, fontSize: '0.82rem', cursor: 'pointer'
            }}>
              <ShareRegular fontSize={16} /> {copied ? 'Copied!' : 'Share'}
            </button>
          </div>
        </>
      )}
      {isOwnProfile && (
        <div style={{ display: 'flex', gap: '0.5rem', padding: '0 1rem', marginBottom: '1.25rem' }}>
          <button onClick={handleShare} style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
            background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: '12px',
            padding: '11px 16px', fontWeight: 600, fontSize: '0.9rem', cursor: 'pointer'
          }}>
            <ShareRegular fontSize={18} /> {copied ? 'Copied!' : 'Share Profile'}
          </button>
          <button onClick={() => navigate('/dashboard')} style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
            background: '#0F1419', color: '#fff', border: 'none', borderRadius: '12px',
            padding: '11px 16px', fontWeight: 600, fontSize: '0.9rem', cursor: 'pointer'
          }}>
 Edit Profile
          </button>
        </div>
      )}
      {msgError && (
        <div style={{ padding: '0 1rem', marginBottom: '1rem' }}>
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '10px', padding: '0.75rem 1rem', fontSize: '0.82rem', color: '#dc2626' }}>
            {msgError}
          </div>
        </div>
      )}
      {/* ── Streak & XP ── */}
      <div style={{ display: 'flex', gap: '0.75rem', padding: '0 1rem', marginBottom: '1.5rem' }}>
        <div style={{
          flex: 1, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px',
          padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem'
        }}>
          <FireRegular style={{ fontSize: '1.8rem', color: '#f97316' }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.4rem', lineHeight: 1.1 }}>{profile.streak_days || 0}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Day Streak</div>
          </div>
        </div>
        <div style={{
          flex: 1, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '14px',
          padding: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem'
        }}>
          <StarRegular style={{ fontSize: '1.8rem', color: '#0F1419' }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: '1.4rem', lineHeight: 1.1 }}>{(profile.total_xp || 0).toLocaleString()}</div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Total XP</div>
          </div>
        </div>
      </div>

      {/* ── Updates (stays forever on profile) ── */}
      {userPosts.length > 0 && (
        <div style={{ padding: '0 1rem', marginBottom: '1.5rem' }}>
          <h3 style={{ fontFamily: 'var(--font-head)', fontSize: '1rem', marginBottom: '0.75rem' }}>
            {isOwnProfile ? 'My Updates' : 'Updates'}
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {userPosts.map(post => (
              <div key={post.id} style={{ background: 'var(--surface)', borderRadius: '12px', padding: '0.85rem', border: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.4rem' }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>{timeAgo(post.created_at)}</span>
                  {isOwnProfile && (
                    <button onClick={async () => {
                      if (!confirm('Delete this update?')) return
                      const ok = await deletePost(post.id)
                      if (ok) setUserPosts(prev => prev.filter(p => p.id !== post.id))
                    }} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '2px' }}>
                      <DeleteRegular fontSize={14} />
                    </button>
                  )}
                </div>
                <p style={{ fontSize: '0.85rem', lineHeight: 1.5, color: 'var(--text-primary)', margin: 0, whiteSpace: 'pre-wrap' }}>{post.body}</p>
                {post.image_url && (
                  <img src={post.image_url} alt="" style={{ width: '100%', borderRadius: '8px', marginTop: '0.5rem', maxHeight: '300px', objectFit: 'cover' }} loading="lazy" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Shop Listings ── */}
      {listings.filter(l => isOwnProfile || l.status === 'approved').length > 0 && (
        <div style={{ padding: '0 1rem', marginBottom: '1.5rem' }}>
          <h3 style={{ fontFamily: 'var(--font-head)', fontSize: '1rem', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {isOwnProfile ? 'My Shops' : `${profile.username || 'Their'}'s Shops`}
          </h3>
          <div style={{ display: 'grid', gap: '0.75rem' }}>
            {listings.filter(l => isOwnProfile || l.status === 'approved').map((biz, index) => {
              const photos = typeof biz.photos === 'string' ? parseStringArray(biz.photos) : (biz.photos || [])
              const imgSrc = (biz.logo_url && biz.logo_url.length > 5) ? biz.logo_url : (photos[0] || null)
              
              if (index === 0) {
                return (
                  <div key={biz.id} style={{
                    background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '16px',
                    overflow: 'hidden', marginBottom: '0.75rem'
                  }}>
                    {/* Photo banner if available */}
                    {imgSrc && (
                      <div style={{ height: '140px', overflow: 'hidden' }}>
                        <img src={imgSrc} alt={biz.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                    )}
                    <div style={{ padding: '1rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                        <div>
                          <h4 style={{ fontSize: '1.05rem', fontFamily: 'var(--font-head)', fontWeight: 700, margin: 0 }}>{biz.name}</h4>
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
 {biz.listing_type === 'handyman' ? ` ${biz.trade || 'Service'}` : biz.category}
                          </span>
                        </div>
                        {biz.rating > 0 && (
                          <span style={{ background: '#0F1419', color: '#fff', borderRadius: '8px', padding: '3px 8px', fontSize: '0.78rem', fontWeight: 700 }}>
 {biz.rating}
                          </span>
                        )}
                      </div>
                      {biz.description && (
                        <p style={{ fontSize: '0.85rem', color: 'var(--text-sub)', lineHeight: 1.5, margin: '0 0 0.75rem' }}>
                          {biz.description.length > 120 ? biz.description.slice(0, 120) + '…' : biz.description}
                        </p>
                      )}
                      {/* Contact Actions */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.4rem', marginBottom: '0.75rem' }}>
                        {biz.phone && (
                          <a href={`tel:${biz.phone}`} style={{
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px',
                            background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '10px',
                            padding: '8px 4px', textDecoration: 'none', color: 'var(--text)', fontSize: '0.72rem', fontWeight: 600
                          }}>
 Call
                          </a>
                        )}
                        {biz.whatsapp && (
                          <a href={`https://wa.me/${formatWhatsApp(biz.whatsapp)}`} target="_blank" rel="noopener noreferrer" style={{
                            display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px',
                            background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '10px',
                            padding: '8px 4px', textDecoration: 'none', color: 'var(--text)', fontSize: '0.72rem', fontWeight: 600
                          }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="#25D366"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                            WhatsApp
                          </a>
                        )}
                        <button onClick={async (e) => {
                          e.stopPropagation()
                          if (!currentUser) { navigate('/auth?redirect=' + encodeURIComponent(window.location.pathname)); return }
                          const btn = e.currentTarget; btn.disabled = true; btn.textContent = '...'
                          try {
                            const { conversation } = await getOrCreateConversation(currentUser.id, biz.submitted_by)
                            if (conversation) navigate(`/messages/${conversation.id}`)
                          } catch { btn.disabled = false }
                        }} style={{
                          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px',
                          background: '#0F1419', border: 'none', borderRadius: '10px',
                          padding: '8px 4px', color: '#fff', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer'
                        }}>
                          Message
                        </button>
                      </div>
                      <Link to={`/business/${biz.id}`} style={{
                        display: 'block', textAlign: 'center', color: 'var(--primary)', fontSize: '0.85rem',
                        fontWeight: 600, textDecoration: 'none'
                      }}>
                        View Full Page →
                      </Link>
                    </div>
                  </div>
                )
              }

              return (
                <div key={biz.id} style={{
                  display: 'flex', gap: '0.75rem', background: 'var(--surface)',
                  border: '1px solid var(--border)', borderRadius: '14px', overflow: 'hidden',
                  padding: '0.75rem', alignItems: 'center'
                }}>
                  <Link to={`/business/${biz.id}`} style={{ textDecoration: 'none', color: 'inherit', display: 'flex', gap: '0.75rem', flex: 1, alignItems: 'center', minWidth: 0 }}>
                    <div style={{
                      width: 64, height: 64, borderRadius: '12px', flexShrink: 0,
                      background: 'var(--bg)', overflow: 'hidden', display: 'flex',
                      alignItems: 'center', justifyContent: 'center'
                    }}>
                      {imgSrc ? (
                        <img src={imgSrc} alt={biz.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => { e.target.style.display = 'none' }} />
                      ) : null}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: '2px' }}>{biz.name}</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-sub)', display: 'flex', alignItems: 'center', gap: '4px', marginBottom: '4px' }}>
                        {biz.listing_type === 'handyman' ? `${biz.trade || 'Service'}` : biz.category}
                        {biz.area && ` · ${biz.area}`}
                      </div>
                      {biz.rating > 0 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', color: 'var(--primary)' }}>
                          <StarRegular fontSize={12} /> {biz.rating} rating
                        </div>
                      )}
                    </div>
                  </Link>
                  {/* Message Shop button - only for other users' shops */}
                  {!isOwnProfile && biz.submitted_by && (
                    <button
                      onClick={async (e) => {
                        e.stopPropagation()
                        if (!currentUser) { navigate('/auth?redirect=' + encodeURIComponent(window.location.pathname)); return }
                        const btn = e.currentTarget
                        btn.disabled = true
                        btn.textContent = '...'
                        try {
                          const { conversation } = await getOrCreateConversation(currentUser.id, biz.submitted_by)
                          if (conversation) navigate(`/messages/${conversation.id}`)
                          else { btn.disabled = false; btn.innerHTML = '<span style="font-size:1rem">Message</span>' }
                        } catch {
                          btn.disabled = false
                          btn.innerHTML = '<span style="font-size:1rem">Message</span>'
                        }
                      }}
                      style={{
                        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px',
                        background: '#0F1419', border: 'none', borderRadius: '10px',
                        padding: '8px 12px', color: '#fff', fontSize: '0.7rem', fontWeight: 600,
                        cursor: 'pointer', flexShrink: 0, transition: 'opacity 0.15s'
                      }}
                    >
                      <ChatRegular fontSize={16} />
                      <span>Message</span>
                    </button>
                  )}
                  {isOwnProfile && (
                    <Link to={`/business/${biz.id}`} style={{ color: 'var(--text-sub)', fontSize: '0.8rem', textDecoration: 'none', flexShrink: 0 }}>→</Link>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* No shops CTA for own profile */}
      {isOwnProfile && listings.length === 0 && (
        <div style={{ padding: '0 1rem', marginBottom: '1.5rem' }}>
          <div style={{
            background: 'var(--surface)', border: '1px dashed var(--border)', borderRadius: '14px',
            padding: '1.5rem', textAlign: 'center'
          }}>
 <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}></div>
            <p style={{ fontWeight: 600, marginBottom: '0.25rem' }}>No shop yet</p>
            <p style={{ color: 'var(--text-sub)', fontSize: '0.82rem', marginBottom: '1rem' }}>Open a shop so people can find you</p>
            <Link to="/list-your-business" style={{
              display: 'inline-flex', alignItems: 'center', gap: '0.5rem',
              background: '#0F1419', color: '#fff', border: 'none', borderRadius: '10px',
              padding: '10px 20px', fontWeight: 600, fontSize: '0.85rem', textDecoration: 'none'
            }}>
 Open a Shop
            </Link>
          </div>
        </div>
      )}

      {/* ── Referral Section (own profile only) ── */}
      {isOwnProfile && (
        <div style={{ padding: '0 1rem', marginBottom: '1.5rem' }}>
          <div style={{
            background: 'var(--surface)',
            border: '1px solid var(--border)', borderRadius: '14px', padding: '1.25rem'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <strong style={{ fontSize: '0.95rem' }}>Invite Friends</strong>
              {profile.referral_count > 0 && (
                <span style={{ background: '#0F1419', color: '#fff', borderRadius: '10px', padding: '2px 8px', fontSize: '0.72rem', fontWeight: 700 }}>
                  {profile.referral_count} invited
                </span>
              )}
            </div>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-sub)', marginBottom: '0.75rem', lineHeight: 1.4 }}>
              Share your link with friends
            </p>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                readOnly
                value={`${window.location.origin}/auth?ref=${profile.referral_code || userId.slice(0, 8)}`}
                onClick={e => e.target.select()}
                style={{ flex: 1, padding: '9px 10px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg)', color: 'var(--text)', fontSize: '0.8rem', minWidth: 0 }}
              />
              <button onClick={copyReferral} style={{
                padding: '9px 14px', borderRadius: '8px', background: '#0F1419',
                color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.82rem', whiteSpace: 'nowrap'
              }}>
 {copied ? ' Copied!' : ' Copy'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
