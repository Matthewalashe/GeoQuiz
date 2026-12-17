import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AddRegular } from '@fluentui/react-icons'
import { getRecentPosts } from '../lib/sellerPosts.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import './home.css'

const DAY = 864e5
const hide = (e) => { e.currentTarget.style.visibility = 'hidden' }
const STORY_TONES = [
  { background: '#0f1419', color: '#fff' }, { background: '#F5C518', color: '#0f1419' }, { background: '#14532d', color: '#fff' },
  { background: '#7c2d12', color: '#fff' }, { background: '#1e3a8a', color: '#fff' }, { background: '#581c87', color: '#fff' },
]

/**
 * The stories row: the latest update from each person or shop, like a WhatsApp status. The top row
 * of the Updates feed, and the Updates section on Home. Tapping "You" starts a new update.
 */
export default function StoriesRow({ session, profile }) {
  const [posts, setPosts] = useState(null)
  useEffect(() => {
    let live = true
    getRecentPosts(30)
      .then((ps) => {
        if (!live) return
        const now = Date.now(), seen = new Set()
        setPosts(ps.filter((p) => { const k = p.listing_id || p.user_id; if (seen.has(k)) return false; seen.add(k); return true })
          .slice(0, 12).map((p) => ({ ...p, fresh: now - new Date(p.created_at).getTime() < DAY })))
      })
      .catch(() => { if (live) setPosts([]) })
    return () => { live = false }
  }, [])
  const name = profile?.first_name || profile?.full_name || profile?.username || ''
  return (
    <div className="ho-stories">
      <Link to={session ? '/updates?new=1' : '/auth?redirect=%2Fupdates%3Fnew%3D1'} className="ho-story">
        <span className="ho-story-ring ho-story-ring--add">
          {isImageUrl(profile?.avatar_url) ? <img src={img(profile.avatar_url, 96)} alt="" onError={hide} /> : <span>{name ? name.charAt(0) : ''}</span>}
          <i aria-hidden="true"><AddRegular /></i>
        </span>
        <small>You</small>
      </Link>
      {posts === null ? Array.from({ length: 4 }, (_, i) => <div key={i} className="ho-story ho-skel" aria-hidden="true" />)
        : posts.map((p) => {
          const shop = p.business_listings?.id ? p.business_listings : null
          const who = shop?.name || p.profiles?.full_name || p.profiles?.username || 'Someone'
          // the photo that was posted, or the words on a colour
          const hash = [...p.id].reduce((n, c) => n + c.charCodeAt(0), 0)
          const tone = STORY_TONES[hash % STORY_TONES.length]
          // each person keeps their own ring colour (by who posted)
          const ringNo = [...String(p.listing_id || p.user_id || p.id)].reduce((n, c) => n + c.charCodeAt(0), 0) % 6
          return (
            <Link key={p.id} to={`/updates/${p.id}`} className="ho-story" aria-label={`Update from ${who}`}>
              <span className={`ho-story-ring ring-${ringNo} ${p.fresh ? 'fresh' : ''}`}>
                {isImageUrl(p.image_url)
                  ? <img src={img(p.image_url, 240)} alt="" loading="lazy" onError={hide} />
                  : <span className="ho-story-text" style={tone}><i>{(p.body || '').trim().slice(0, 60) || who}</i></span>}
              </span>
              <small>{who.split(' ')[0]}</small>
            </Link>
          )
        })}
    </div>
  )
}
