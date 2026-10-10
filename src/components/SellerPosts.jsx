import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { shareLink, copyText } from '../lib/share.js'
import { getPostsByListing, getRecentPosts, createPost, deletePost, uploadPostImage, timeAgo } from '../lib/sellerPosts.js'
import { toggleLike, getComments, addComment, deleteComment } from '../lib/reactions.js'
import { DeleteRegular, ImageRegular, SendRegular, DismissRegular, ShareRegular, ArrowDownloadRegular, CopyRegular, HeartRegular, HeartFilled, CommentRegular } from '@fluentui/react-icons'
import { compressImage, img } from '../lib/imageOptimizer.js'
import { supabase } from '../lib/supabase.js'

// ═══════════════════════════════════════════
// POSTS: updates feed for all users
// Posts stay on user profiles forever, visible publicly for 24h
// ═══════════════════════════════════════════

/**
 * Post creation form. Works for any authenticated user.
 */
export function CreatePostForm({ listings = [], userId, onPostCreated }) {
  const [body, setBody] = useState('')
  const [pickedListing, setSelectedListing] = useState('')
  const selectedListing = pickedListing || listings?.[0]?.id || ''
  const [imageFile, setImageFile] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState(null)


  async function handleImageSelect(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 25 * 1024 * 1024) {
      setError('File must be under 25MB')
      return
    }
    // Silently compress the image
    const optimized = await compressImage(file)
    setImageFile(optimized)
    setImagePreview(URL.createObjectURL(optimized))
    setError(null)
  }

  function removeImage() {
    setImageFile(null)
    if (imagePreview) URL.revokeObjectURL(imagePreview)
    setImagePreview(null)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!body.trim() || !userId) return
    setPosting(true)
    setError(null)
    try {
      let imageUrl = null
      if (imageFile) {
        imageUrl = await uploadPostImage(userId, imageFile)
        if (!imageUrl) throw new Error('Image upload failed')
      }
      const post = await createPost({
        listingId: selectedListing || null,
        userId,
        body: body.trim(),
        imageUrl,
      })
      if (!post) throw new Error('Failed to post. You may need a business listing.')
      setBody('')
      removeImage()
      onPostCreated?.(post)
    } catch (err) {
      setError(err.message || 'Failed to post')
    }
    setPosting(false)
  }

  return (
    <form className="sp-create-form" onSubmit={handleSubmit}>
      <div className="sp-create-header">
        <span className="sp-create-title">Post an Update</span>
        <span className="sp-create-hint">Visible to everyone for 24h, stays on your profile</span>
      </div>

      {listings?.length > 1 && (
        <select
          className="sp-listing-select"
          value={selectedListing}
          onChange={e => setSelectedListing(e.target.value)}
        >
          {listings.map(l => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </select>
      )}

      <textarea
        className="sp-body-input"
        value={body}
        onChange={e => setBody(e.target.value.slice(0, 500))}
        placeholder={listings?.length > 0
          ? "What's new with your business? Share a project, promo, or update..."
          : "Share what you're working on, what you offer, or something cool..."
        }
        rows={3}
        maxLength={500}
      />
      <div className="sp-body-count">{body.length}/500</div>

      {imagePreview && (
        <div className="sp-image-preview">
          <img src={imagePreview} alt="Preview" />
          <button type="button" className="sp-remove-img" onClick={removeImage} aria-label="Remove photo"><DismissRegular /></button>
        </div>
      )}

      {error && <div className="sp-error">{error}</div>}

      <div className="sp-create-actions">
        <label className="sp-attach-btn">
          <ImageRegular fontSize={18} />
          <span>Photo</span>
          <input type="file" accept="image/*" onChange={handleImageSelect} hidden />
        </label>
        <button
          type="submit"
          className="sp-post-btn"
          disabled={posting || !body.trim()}
        >
          {posting ? 'Posting...' : <><SendRegular fontSize={16} /> Post</>}
        </button>
      </div>
    </form>
  )
}

/**
 * Single post card with like/comment reactions.
 */
function PostCard({ post, isOwner, currentUserId, onDelete, onViewFull, onNeedSignIn }) {
  const [deleting, setDeleting] = useState(false)
  const [liked, setLiked] = useState(false)
  const [likeCount, setLikeCount] = useState(post.like_count || 0)
  const [commentCount, setCommentCount] = useState(post.comment_count || 0)
  const [showComments, setShowComments] = useState(false)
  const [comments, setComments] = useState([])
  const [commentText, setCommentText] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [showMenu, setShowMenu] = useState(false)
  const likePending = useRef(false)
  const [actionError, setActionError] = useState(null)

  const seller = post.profiles || {}
  const listing = post.business_listings || {}
  const displayName = listing.name || seller.full_name || seller.username || 'Someone'
  const profileLink = post.user_id ? `/profile/${post.user_id}` : '#'

  // Check if user already liked
  useEffect(() => {
    if (!currentUserId || !post.id) return
    supabase.from('post_likes').select('id').eq('post_id', post.id).eq('user_id', currentUserId).maybeSingle()
      .then(({ data }) => { if (data) setLiked(true) })
  }, [currentUserId, post.id])

  async function handleLike(e) {
    e.stopPropagation()
    if (!currentUserId) { onNeedSignIn?.(); return }
    if (likePending.current) return
    likePending.current = true
    // Optimistic update
    const wasLiked = liked
    setLiked(!wasLiked)
    setLikeCount(c => wasLiked ? Math.max(c - 1, 0) : c + 1)
    try {
      await toggleLike(post.id, currentUserId)
    } catch {
      setLiked(wasLiked)
      setLikeCount(c => wasLiked ? c + 1 : Math.max(c - 1, 0))
      setActionError('Could not save your like. Check your connection and try again.')
    }
    likePending.current = false
  }

  async function handleToggleComments() {
    if (showComments) { setShowComments(false); return }
    setShowComments(true)
    const data = await getComments(post.id)
    setComments(data)
  }

  async function handleAddComment(e) {
    e.preventDefault()
    if (!commentText.trim() || !currentUserId || submitting) return
    setSubmitting(true)
    try {
      const c = await addComment(post.id, currentUserId, commentText)
      if (c) {
        setComments(prev => [...prev, c])
        setCommentCount(n => n + 1)
      }
      setCommentText('')
    } catch {
      setActionError('Could not post your comment. Try again.')
    } finally { setSubmitting(false) }
  }

  async function handleDeleteComment(commentId) {
    try {
      await deleteComment(commentId)
      setComments(prev => prev.filter(c => c.id !== commentId))
      setCommentCount(n => Math.max(n - 1, 0))
    } catch {
      setActionError('Could not delete that comment.')
    }
  }

  async function handleDelete(e) {
    e.stopPropagation()
    if (!confirm('Delete this post?')) return
    setDeleting(true)
    const ok = await deletePost(post.id)
    if (ok) { onDelete?.(post.id); return }
    setDeleting(false)
  }



  return (
    <div className="sp-card">
      <div className="sp-card-header">
        <Link to={profileLink} className="sp-avatar" onClick={e => e.stopPropagation()}>
          {seller.avatar_url
            ? <img src={img(seller.avatar_url, 96)} alt="" />
            : <span className="sp-avatar-placeholder">{(seller.full_name || seller.username || 'U').charAt(0).toUpperCase()}</span>
          }
        </Link>
        <div className="sp-card-meta">
          <Link to={profileLink} className="sp-card-name" onClick={e => e.stopPropagation()}>{displayName}</Link>
          <span className="sp-card-time">{timeAgo(post.created_at)}</span>
        </div>
        {isOwner && (
          <button type="button" className="sp-delete-btn" onClick={handleDelete} disabled={deleting} title="Delete">
            <DeleteRegular fontSize={15} />
          </button>
        )}
      </div>

      <p className="sp-card-body" style={{ userSelect: 'text', cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); onViewFull?.(post) }}>{post.body}</p>

      {post.image_url && (
        <div className="sp-card-image" style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); onViewFull?.(post) }}>
          <img src={img(post.image_url, 640)} alt="" loading="lazy" decoding="async" />
        </div>
      )}

      {/* Reaction bar: Like + Comment + Share */}
      <div className="sp-reactions">
        <button type="button" className={`sp-react-btn ${liked ? 'sp-liked' : ''}`} onClick={(e) => { e.stopPropagation(); e.preventDefault(); handleLike(e) }}>
          {liked ? <HeartFilled fontSize={18} /> : <HeartRegular fontSize={18} />}
          {likeCount > 0 && <span className="sp-react-count">{likeCount}</span>}
        </button>
        <button type="button" className="sp-react-btn" onClick={(e) => { e.stopPropagation(); e.preventDefault(); handleToggleComments() }}>
          <CommentRegular fontSize={18} />
          {commentCount > 0 && <span className="sp-react-count">{commentCount}</span>}
        </button>
        <button type="button" className="sp-react-btn" disabled={showMenu} onClick={(e) => { e.stopPropagation(); e.preventDefault(); if (!showMenu) setShowMenu(true) }}>
          <ShareRegular fontSize={18} />
        </button>
      </div>

      {actionError && <div className="sp-error" role="alert" onClick={() => setActionError(null)}>{actionError}</div>}

      {/* Comments section */}
      {showComments && (
        <div className="sp-comments" onClick={e => e.stopPropagation()}>
          {comments.length === 0 && <div className="sp-no-comments">No comments yet</div>}
          {comments.map(c => {
            const cp = c.profiles || {}
            return (
              <div key={c.id} className="sp-comment">
                <Link to={`/profile/${c.user_id}`} className="sp-comment-name">
                  {cp.username || cp.full_name || 'User'}
                </Link>
                <span className="sp-comment-body">{c.body}</span>
                <span className="sp-comment-time">{timeAgo(c.created_at)}</span>
                {c.user_id === currentUserId && (
                  <button className="sp-comment-del" onClick={() => handleDeleteComment(c.id)}>
                    <DismissRegular fontSize={12} />
                  </button>
                )}
              </div>
            )
          })}
          {!currentUserId && <button type="button" className="sp-signin-hint" onClick={() => onNeedSignIn?.()}>Sign in to comment</button>}
          {currentUserId && (
            <form className="sp-comment-form" onSubmit={handleAddComment}>
              <input
                type="text"
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                placeholder="Write a comment..."
                maxLength={500}
                className="sp-comment-input"
              />
              <button type="submit" disabled={submitting || !commentText.trim()} className="sp-comment-send">
                <SendRegular fontSize={16} />
              </button>
            </form>
          )}
        </div>
      )}

      {/* Long-press context menu */}
      {showMenu && (
        <div className="sp-context-menu" onClick={e => e.stopPropagation()}>
          <div className="sp-context-overlay" onClick={() => setShowMenu(false)} />
          <div className="sp-context-sheet">
            <button onClick={async () => {
              const shareData = { title: `${displayName} on Wanda`, text: post.body || 'Check this out on Wanda', url: `${window.location.origin}${post.listing_id ? `/business/${post.listing_id}` : profileLink}` }
              await shareLink(shareData)
              setShowMenu(false)
            }}><ShareRegular fontSize={18} /> Share</button>
            {post.body && <button onClick={async () => {
              await copyText(post.body, 'Text copied'); setShowMenu(false)
            }}><CopyRegular fontSize={18} /> Copy text</button>}
            {post.image_url && <button onClick={async () => {
              try { const r = await fetch(post.image_url); const b = await r.blob(); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = `wanda-${post.id?.slice(0,8)}.jpg`; document.body.appendChild(a); a.click(); document.body.removeChild(a); URL.revokeObjectURL(u) } catch { window.open(post.image_url, '_blank') }
              setShowMenu(false)
            }}><ArrowDownloadRegular fontSize={18} /> Save image</button>}
            <button onClick={() => setShowMenu(false)} className="sp-context-cancel">Cancel</button>
          </div>
        </div>
      )}

      {listing.area && (
        <div className="sp-card-location">{listing.area}</div>
      )}
    </div>
  )
}

/**
 * Fullscreen post viewer overlay.
 */
function PostFullscreen({ post, onClose }) {
  if (!post) return null
  const seller = post.profiles || {}
  const listing = post.business_listings || {}
  const displayName = listing.name || seller.full_name || seller.username || 'Someone'
  const profileLink = post.user_id ? `/profile/${post.user_id}` : '#'

  return (
    <div className="sp-fullscreen-overlay" onClick={onClose}>
      <div className="sp-fullscreen-content" onClick={e => e.stopPropagation()}>
        <button className="sp-fullscreen-close" onClick={onClose}><DismissRegular fontSize={22} /></button>
        <div className="sp-fullscreen-header">
          <Link to={profileLink} className="sp-avatar" onClick={onClose}>
            {seller.avatar_url
              ? <img src={img(seller.avatar_url, 96)} alt="" />
              : <span className="sp-avatar-placeholder">{(seller.full_name || seller.username || 'U').charAt(0).toUpperCase()}</span>
            }
          </Link>
          <div className="sp-card-meta">
            <Link to={profileLink} className="sp-card-name" onClick={onClose}>{displayName}</Link>
            <span className="sp-card-time">{timeAgo(post.created_at)}</span>
          </div>
        </div>
        <p className="sp-fullscreen-body" style={{ userSelect: 'text' }}>{post.body}</p>
        {post.image_url && (
          <div className="sp-fullscreen-image">
            <img src={img(post.image_url, 1280)} alt="" />
          </div>
        )}

        {/* Share / Download / Copy actions */}
        <div className="sp-actions sp-actions-full">
          <button className="sp-action-btn" title="Share" onClick={async () => {
            const shareData = {
              title: `${displayName} on Wanda`,
              text: post.body || 'Check this out on Wanda',
              url: `${window.location.origin}/profile/${post.user_id}`
            }
            await shareLink(shareData)
          }}><ShareRegular fontSize={16} /> <span>Share</span></button>

          {post.image_url && (
            <button className="sp-action-btn" title="Download image" onClick={async () => {
              try {
                const resp = await fetch(post.image_url)
                const blob = await resp.blob()
                const url = URL.createObjectURL(blob)
                const a = document.createElement('a')
                a.href = url; a.download = `wanda-update-${post.id?.slice(0, 8) || 'img'}.jpg`
                document.body.appendChild(a); a.click(); document.body.removeChild(a)
                URL.revokeObjectURL(url)
              } catch { window.open(post.image_url, '_blank') }
            }}><ArrowDownloadRegular fontSize={16} /> <span>Save</span></button>
          )}

          {post.body && (
            <button className="sp-action-btn" title="Copy text" onClick={async () => {
              await copyText(post.body, 'Text copied')
            }}><CopyRegular fontSize={16} /> <span>Copy</span></button>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * Post feed for a business listing page.
 */
export function ListingPostFeed({ listingId, currentUserId: userIdProp, session }) {
  const currentUserId = userIdProp || session?.user?.id || null
  const navigate = useNavigate()
  const signIn = () => navigate(`/auth?redirect=${encodeURIComponent(window.location.pathname)}`)
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [viewPost, setViewPost] = useState(null)

  useEffect(() => {
    if (!listingId) return
    let live = true
    getPostsByListing(listingId)
      .then((data) => { if (live) setPosts(data) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [listingId])

  function handleDelete(postId) {
    setPosts(prev => prev.filter(p => p.id !== postId))
  }

  if (loading) return <div className="sp-loading">Loading posts...</div>
  if (posts.length === 0) return <div className="sp-empty"><p>No updates yet.</p></div>

  return (
    <div className="sp-feed">
      {posts.map(post => (
        <PostCard
          key={post.id}
          post={post}
          isOwner={currentUserId && currentUserId === post.user_id}
          currentUserId={currentUserId}
          onDelete={handleDelete}
          onViewFull={setViewPost}
          onNeedSignIn={signIn}
        />
      ))}
      <PostFullscreen post={viewPost} onClose={() => setViewPost(null)} />
    </div>
  )
}

/**
 * Updates feed in Dashboard. Shows ALL users' recent posts (public feed).
 * Users can create new posts and see what everyone is sharing.
 */
export function DashboardPosts({ listings = [], userId }) {
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [viewPost, setViewPost] = useState(null)

  useEffect(() => {
    let live = true
    getRecentPosts(50)
      .then((data) => { if (live) setPosts(data) })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [])

  function handlePostCreated(newPost) {
    setPosts(prev => [newPost, ...prev])
  }

  function handleDelete(postId) {
    setPosts(prev => prev.filter(p => p.id !== postId))
  }

  return (
    <div className="sp-dashboard">
      <CreatePostForm
        listings={listings}
        userId={userId}
        onPostCreated={handlePostCreated}
      />

      {loading ? (
        <div className="sp-loading">Loading updates...</div>
      ) : posts.length === 0 ? (
        <div className="sp-empty">
          <p>No updates yet. Be the first to post something.</p>
        </div>
      ) : (
        <div className="sp-feed">
          <div className="sp-feed-label">Recent Updates</div>
          {posts.map(post => (
            <PostCard
              key={post.id}
              post={post}
              isOwner={userId && userId === post.user_id}
              currentUserId={userId}
              onDelete={handleDelete}
              onViewFull={setViewPost}
            />
          ))}
        </div>
      )}
      <PostFullscreen post={viewPost} onClose={() => setViewPost(null)} />
    </div>
  )
}
