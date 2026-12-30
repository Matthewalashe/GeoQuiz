import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { img } from '../lib/imageOptimizer.js'
import { goBack } from '../lib/nav.js'
import { ArrowLeftRegular, ChatRegular, ComposeRegular } from '@fluentui/react-icons'
import { getPost, getLikedIds } from '../lib/sellerPosts.js'
import { UpdatesFeed, PostCard } from './SellerPosts.jsx'
import SEO from './SEO.jsx'
import { supabase } from '../lib/supabase.js'
import { eventStatus, isLearning, notOver, onePerSeries, soonFirst } from '../lib/events.js'
import { STORIES } from '../data/stories.js'

// who an update is from: the shop it was posted as, or the person
const postAuthor = (post) => (post.business_listings?.name || post.profiles?.full_name || post.profiles?.username || 'Someone').trim()
import { EmptyState } from './ui/index.jsx'
import './updates.css'

const shortDate = (e) => ((eventStatus(e, Date.now()).live || eventStatus(e, Date.now()).ongoing) ? 'On now' : new Date(e.start_date).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' }))

/** Wide screens: what's on and the latest stories beside the feed. */
function UpdatesRail({ session }) {
  const [events, setEvents] = useState([])
  useEffect(() => {
    if (!supabase) return
    let live = true
    supabase.from('events')
      .select('id, title, slug, start_date, end_date, start_time, end_time, image_url, venue_name, category')
      .eq('visibility', 'public').eq('status', 'published')
      .or(notOver())
      .order('start_date').limit(40)
      .then(({ data }) => { if (live) setEvents((data || []).filter((e) => e.image_url && !isLearning(e) && !eventStatus(e, Date.now()).ended).filter(onePerSeries).sort(soonFirst()).slice(0, 4)) }, () => {})
    return () => { live = false }
  }, [])
  return (
    <aside className="up-rail">
      {session ? (
        <button type="button" className="ui-btn up-rail-post" onClick={() => window.dispatchEvent(new Event('wanda:compose'))}><ComposeRegular /> Post an update</button>
      ) : (
        <div className="up-join up-join--rail">
          <div><b>Join the conversation</b><small>Sign in to post, like and comment.</small></div>
          <Link className="ui-btn" to="/auth?redirect=%2Fupdates">Sign in</Link>
        </div>
      )}
      {events.length > 0 && (
        <div className="up-rail-card">
          <div className="up-rail-head"><h2>Coming up</h2><Link to="/pass">See all</Link></div>
          {events.map((e) => (
            <Link key={e.id} to={`/pass/${e.slug || e.id}`} className="up-rail-row">
              <img src={img(e.image_url, 96)} alt="" loading="lazy" />
              <span><b>{e.title}</b><small>{shortDate(e)}{e.venue_name ? ` · ${e.venue_name.split(',')[0]}` : ''}</small></span>
            </Link>
          ))}
        </div>
      )}
      <div className="up-rail-card">
        <div className="up-rail-head"><h2>Magazine</h2><Link to="/things-to-do">See all</Link></div>
        {STORIES.slice(0, 3).map((st) => (
          <Link key={st.slug} to={`/things-to-do/${st.slug}`} className="up-rail-row">
            <img src={img(st.cover, 96)} alt="" loading="lazy" />
            <span><b>{st.title}</b><small>{st.kicker}</small></span>
          </Link>
        ))}
      </div>
    </aside>
  )
}

/** One update with its comments, at /updates/:id (the link people share). */
function OneUpdate({ id, session }) {
  const navigate = useNavigate()
  const me = session?.user?.id || null
  const [post, setPost] = useState(undefined)
  const [liked, setLiked] = useState(false)

  useEffect(() => {
    let live = true
    getPost(id)
      .then(async (p) => {
        const likedIds = p ? await getLikedIds([p.id], me) : new Set()
        if (live) { setLiked(likedIds.has(id)); setPost(p) }
      })
      .catch(() => { if (live) setPost(null) })
    return () => { live = false }
  }, [id, me])

  const back = () => goBack(navigate, '/updates')

  return (
    <section className="up-page">
      <div className="up-page-head">
        <button className="cv-icon" onClick={back} aria-label="Back"><ArrowLeftRegular /></button>
        <h1 style={{ fontSize: '1.25rem' }}>Update</h1>
      </div>
      {post === undefined ? <div className="up-card up-skel"><span className="up-skel-line" /><span className="up-skel-line" style={{ width: '60%' }} /></div>
        : post === null ? (
          <EmptyState icon={<ChatRegular />} title="This update isn’t available" action={<Link className="ui-btn ui-btn--primary" to="/updates">See the latest updates</Link>}>
            It may have been deleted.
          </EmptyState>
        ) : (
          <>
            <SEO title={`${postAuthor(post)} on Wanda${post.body ? `: ${String(post.body).replace(/\s+/g, ' ').trim().slice(0, 50)}` : ''}`}
              description={String(post.body || `An update from ${postAuthor(post)} on Wanda.`).replace(/\s+/g, ' ').trim().slice(0, 160)} image={post.image_url || undefined} type="article" />
            <PostCard key={post.id} post={post} me={me} liked={liked} detail
              onDeleted={() => navigate('/updates', { replace: true })}
              onNeedSignIn={() => navigate(`/auth?redirect=${encodeURIComponent(`/updates/${id}`)}`)} />
            <Link to="/updates" className="up-more-link">See more updates</Link>
          </>
        )}
    </section>
  )
}

/** /updates: what people and shops are sharing, with the composer for signed-in people. */
export default function Updates({ session, profile }) {
  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const tag = (params.get('tag') || '').replace(/^#/, '').trim().toLowerCase()
  if (id) return <OneUpdate id={id} session={session} />

  // /updates?tag=lagosfood: every update with that #hashtag
  if (tag) {
    return (
      <section className="up-page">
        <SEO title={`#${tag} on Wanda`} description={`Updates tagged #${tag} on Wanda.`} />
        <div className="up-page-head">
          <button className="cv-icon" onClick={() => goBack(navigate, '/updates')} aria-label="Back"><ArrowLeftRegular /></button>
          <div>
            <h1>#{tag}</h1>
            <p>Updates tagged #{tag}</p>
          </div>
        </div>
        <UpdatesFeed key={tag} session={session} profile={profile} tag={tag}
          empty={<EmptyState icon={<ChatRegular />} title={`No updates tagged #${tag} yet`}>Add #{tag} to an update and it will show here.</EmptyState>} />
      </section>
    )
  }

  return (
    <div className="up-wide">
    <section className="up-page">
      <div className="up-page-head">
        <div>
          <h1>Updates</h1>
        </div>
      </div>
      {!session && (
        <div className="up-join up-join--feed" style={{ marginBottom: 12 }}>
          <div><b>Join the conversation</b><small>Sign in to post, like and comment.</small></div>
          <Link className="ui-btn" to="/auth?redirect=%2Fupdates">Sign in</Link>
        </div>
      )}
      <UpdatesFeed session={session} profile={profile} fab autoCompose={params.get('new') === '1'} />
    </section>
    <UpdatesRail session={session} />
    </div>
  )
}
