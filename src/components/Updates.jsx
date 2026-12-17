import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { goBack } from '../lib/nav.js'
import { ArrowLeftRegular, ChatRegular } from '@fluentui/react-icons'
import { getPost, getLikedIds } from '../lib/sellerPosts.js'
import { UpdatesFeed, PostCard } from './SellerPosts.jsx'
import StoriesRow from './StoriesRow.jsx'
import SEO from './SEO.jsx'

// who an update is from: the shop it was posted as, or the person
const postAuthor = (post) => (post.business_listings?.name || post.profiles?.full_name || post.profiles?.username || 'Someone').trim()
import { EmptyState } from './ui/index.jsx'
import './updates.css'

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
    <section className="up-page">
      <div className="up-page-head">
        <div>
          <h1>Updates</h1>
          <p>New stock, promos and news from shops and people around Lagos.</p>
        </div>
      </div>
      {!session && (
        <div className="up-join" style={{ marginBottom: 12 }}>
          <div><b>Join the conversation</b><small>Sign in to post, like and comment.</small></div>
          <Link className="ui-btn" to="/auth?redirect=%2Fupdates">Sign in</Link>
        </div>
      )}
      <div className="up-stories"><StoriesRow session={session} profile={profile} /></div>
      <UpdatesFeed session={session} profile={profile} composer fab autoCompose={params.get('new') === '1'} />
    </section>
  )
}
