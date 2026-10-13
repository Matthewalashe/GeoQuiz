import { useState, useEffect, useRef, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  DeleteRegular, ImageRegular, SendFilled, DismissRegular, ShareRegular, ArrowDownloadRegular, CopyRegular,
  HeartRegular, HeartFilled, ChatRegular, MoreHorizontalRegular, LinkRegular, CheckmarkStarburstFilled, ArrowClockwiseRegular, ComposeRegular,
} from '@fluentui/react-icons'
import { shareLink, copyText, toast } from '../lib/share.js'
import { getFeed, getLikedIds, createPost, deletePost, uploadPostImage, checkPostImage, timeAgo, postUrl } from '../lib/sellerPosts.js'
import { toggleLike, getComments, addComment, deleteComment } from '../lib/reactions.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { supabase } from '../lib/supabase.js'
import { isVerified } from '../lib/plans.js'
import { trackFeature } from '../lib/analytics.js'
import { FullscreenViewer } from './PhotoGallery.jsx'
import { EmptyState } from './ui/index.jsx'
import './updates.css'

// ═══════════════════════════════════════════
// UPDATES: posts from people and shops, with likes, comments and sharing.
// Used on /updates, /updates/:id, profiles and shop pages.
// ═══════════════════════════════════════════

const DRAFT_KEY = 'wanda:update-draft'
const readDraft = () => { try { return localStorage.getItem(DRAFT_KEY) || '' } catch { return '' } }
const saveDraft = (v) => { try { v ? localStorage.setItem(DRAFT_KEY, v) : localStorage.removeItem(DRAFT_KEY) } catch { /* private mode */ } }

const initial = (s) => (s || '?').trim().charAt(0).toUpperCase()

/** Who an update is from: the shop when it's about one, otherwise the person. */
function authorOf(post) {
  const person = post.profiles || {}
  const shop = post.business_listings?.id ? post.business_listings : null
  const handle = person.username ? `@${person.username}` : person.full_name || 'Someone'
  if (shop) {
    return {
      name: shop.name, avatar: shop.logo_url, by: handle,
      to: shop.verified_brand && shop.brand_slug ? `/brand/${shop.brand_slug}` : `/business/${shop.id}`,
      verified: !!shop.verified_brand || isVerified(shop),
    }
  }
  return { name: person.full_name || person.username || 'Someone', avatar: person.avatar_url, by: person.full_name && person.username ? handle : '', to: `/profile/${post.user_id}`, verified: !!person.verified }
}

/** Text with web links made tappable. */
function Linkified({ text }) {
  const parts = String(text || '').split(/(https?:\/\/[^\s]+)/g)
  return parts.map((p, i) => (i % 2
    ? <a key={i} href={p} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{p.replace(/^https?:\/\//, '').slice(0, 48)}{p.length > 56 ? '…' : ''}</a>
    : p))
}

function Avatar({ src, name, size = 40 }) {
  return (
    <span className="up-avatar" style={{ width: size, height: size }}>
      {isImageUrl(src) ? <img src={img(src, size * 2 > 96 ? 160 : 96)} alt="" loading="lazy" decoding="async" /> : initial(name)}
    </span>
  )
}

/** A small menu that slides up from the bottom. */
function Sheet({ title, items, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="up-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="up-sheet-panel" onClick={(e) => e.stopPropagation()}>
        <span className="up-sheet-grip" aria-hidden="true" />
        {items.filter(Boolean).map((it) => (
          <button key={it.label} type="button" className={it.danger ? 'danger' : ''} onClick={() => { onClose(); it.run() }}>
            {it.icon} {it.label}
          </button>
        ))}
        <button type="button" className="up-sheet-cancel" onClick={onClose}>Cancel</button>
      </div>
    </div>
  )
}

async function savePhoto(url, id) {
  try {
    const blob = await (await fetch(url)).blob()
    const href = URL.createObjectURL(blob)
    const a = Object.assign(document.createElement('a'), { href, download: `wanda-update-${String(id).slice(0, 8)}.jpg` })
    document.body.appendChild(a); a.click(); a.remove()
    URL.revokeObjectURL(href)
  } catch {
    window.open(url, '_blank', 'noopener')
  }
}

/* ─── Composer ─────────────────────────────────────────── */

/**
 * "Share an update". Collapsed it's a single line; tapping opens the full form (or, with
 * `onOpenRequest`, asks the feed to open the composer sheet). With `sheet` it is the form in
 * a bottom sheet. Paste or pick a photo, choose to post as yourself or one of your shops.
 */
export function Composer({ me, profile, onPosted, autoOpen = false, sheet = false, onClose, onOpenRequest }) {
  const [openState, setOpen] = useState(autoOpen)
  const open = sheet || openState
  const close = () => (sheet ? onClose?.() : setOpen(false))
  const [body, setBody] = useState(readDraft)
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [shops, setShops] = useState([])
  const [shopId, setShopId] = useState('')
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState(null)
  const textRef = useRef(null)

  useEffect(() => {
    if (!open || !me || !supabase) return
    let live = true
    supabase.from('business_listings').select('id, name, logo_url').eq('submitted_by', me).eq('status', 'approved')
      .then(({ data }) => { if (live) setShops(data || []) })
    textRef.current?.focus()
    return () => { live = false }
  }, [open, me])

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview) }, [preview])

  useEffect(() => {
    if (!sheet) return
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet, onClose])

  function pick(f) {
    if (!f) return
    const problem = checkPostImage(f)
    if (problem) { setError(problem); return }
    setError(null)
    setFile(f)
    setPreview(URL.createObjectURL(f))
  }

  function edit(v) {
    const text = v.slice(0, 500)
    setBody(text)
    saveDraft(text)
  }

  async function submit(e) {
    e.preventDefault()
    if (posting || (!body.trim() && !file)) return
    setPosting(true); setError(null)
    try {
      const imageUrl = file ? await uploadPostImage(me, file) : null
      const row = await createPost({ listingId: shopId || null, userId: me, body, imageUrl })
      const shop = shops.find((s) => s.id === shopId)
      onPosted?.({ ...row, profiles: profile ? { id: me, ...profile } : null, business_listings: shop || null })
      trackFeature('updates.post', { photo: !!file, shop: !!shopId })
      edit('')
      setFile(null); setPreview(null); close()
      toast('Update posted')
    } catch (err) {
      setError(err.message)
    }
    setPosting(false)
  }

  const name = profile?.full_name || profile?.username
  if (!open) {
    return (
      <button type="button" className="up-compose-closed" onClick={() => (onOpenRequest ? onOpenRequest() : setOpen(true))}>
        <Avatar src={profile?.avatar_url} name={name} />
        <span>{body ? body.slice(0, 60) : 'Share an update…'}</span>
        <ImageRegular />
      </button>
    )
  }

  const left = 500 - body.length
  const form = (
    <form className={`up-compose ${sheet ? 'up-compose--sheet' : ''}`} onSubmit={submit} onClick={(e) => e.stopPropagation()}>
      <div className="up-compose-top">
        <Avatar src={profile?.avatar_url} name={name} />
        <textarea
          ref={textRef} value={body} rows={3} maxLength={500}
          placeholder={shops.length ? 'New stock, a promo, an event? Tell people.' : 'What’s happening? Share it with Lagos.'}
          onChange={(e) => edit(e.target.value)}
          onPaste={(e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); pick(f) } }}
        />
        <button type="button" className="cv-icon" aria-label="Close" onClick={close}><DismissRegular /></button>
      </div>

      {preview && (
        <div className="up-compose-photo">
          <img src={preview} alt="Your photo" />
          <button type="button" aria-label="Remove photo" onClick={() => { setFile(null); setPreview(null) }}><DismissRegular /></button>
        </div>
      )}

      {shops.length > 0 && (
        <div className="up-as" role="radiogroup" aria-label="Post as">
          <span>Post as</span>
          <button type="button" role="radio" aria-checked={!shopId} className={!shopId ? 'on' : ''} onClick={() => setShopId('')}>Me</button>
          {shops.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={shopId === s.id} className={shopId === s.id ? 'on' : ''} onClick={() => setShopId(s.id)}>{s.name}</button>
          ))}
        </div>
      )}

      {error && <p className="up-error" role="alert">{error}</p>}

      <div className="up-compose-bar">
        <label className="up-tool" aria-label="Add a photo">
          <ImageRegular /> <span>Photo</span>
          <input type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {left <= 60 && <small className={left <= 10 ? 'up-left warn' : 'up-left'}>{left}</small>}
        <button className="ui-btn ui-btn--primary" disabled={posting || (!body.trim() && !file)}>
          {posting ? (file ? 'Uploading…' : 'Posting…') : 'Post'}
        </button>
      </div>
    </form>
  )
  return sheet
    ? <div className="up-sheet" role="dialog" aria-modal="true" aria-label="New update" onClick={posting ? undefined : close}>{form}</div>
    : form
}

/* ─── Comments ─────────────────────────────────────────── */

function Comments({ post, me, onCount, onNeedSignIn, autoFocus }) {
  const [list, setList] = useState(null)
  const [failed, setFailed] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const inputRef = useRef(null)
  const isPostOwner = me && me === post.user_id

  const load = useCallback(() => getComments(post.id).then((l) => { setList(l); setFailed(false) }).catch(() => setFailed(true)), [post.id])
  useEffect(() => { load() }, [load])
  useEffect(() => { if (autoFocus && me) inputRef.current?.focus() }, [autoFocus, me])

  async function send(e) {
    e?.preventDefault()
    const body = text.trim()
    if (!body || sending) return
    setSending(true)
    try {
      const c = await addComment(post.id, me, body)
      setList((l) => [...(l || []), c])
      onCount(1)
      setText('')
      trackFeature('updates.comment')
    } catch {
      toast('Your comment didn’t send. Try again.')
    }
    setSending(false)
  }

  async function remove(c) {
    if (!window.confirm('Delete this comment?')) return
    try {
      await deleteComment(c.id)
      setList((l) => l.filter((x) => x.id !== c.id))
      onCount(-1)
    } catch {
      toast('Couldn’t delete that comment.')
    }
  }

  return (
    <div className="up-comments">
      {failed ? <button type="button" className="up-retry" onClick={load}><ArrowClockwiseRegular /> Comments didn’t load. Retry</button>
        : list === null ? <div className="up-skel-line" />
          : list.length === 0 ? <p className="up-muted">No comments yet. Start the conversation.</p>
            : list.map((c) => {
              const p = c.profiles || {}
              return (
                <div key={c.id} className="up-comment">
                  <Link to={`/profile/${c.user_id}`}><Avatar src={p.avatar_url} name={p.full_name || p.username} size={30} /></Link>
                  <div className="up-comment-bubble">
                    <Link to={`/profile/${c.user_id}`} className="up-comment-name">{p.full_name || p.username || 'Someone'}</Link>
                    <p><Linkified text={c.body} /></p>
                  </div>
                  <div className="up-comment-meta">
                    <time>{timeAgo(c.created_at)}</time>
                    {(c.user_id === me || isPostOwner) && <button type="button" onClick={() => remove(c)}>Delete</button>}
                  </div>
                </div>
              )
            })}

      {me ? (
        <form className="up-reply" onSubmit={send}>
          <textarea
            ref={inputRef} rows={1} value={text} maxLength={500} placeholder="Add a comment…" aria-label="Add a comment"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
          />
          <button className="up-send" aria-label="Send comment" disabled={sending || !text.trim()}><SendFilled /></button>
        </form>
      ) : (
        <button type="button" className="up-signin" onClick={onNeedSignIn}>Sign in to comment</button>
      )}
    </div>
  )
}

/* ─── One update ───────────────────────────────────────── */

/**
 * An update with like, comment and share. `detail` is the single-update page: comments open
 * and the text isn't shortened.
 */
export function PostCard({ post, me, liked: likedAtStart = false, detail = false, onDeleted, onNeedSignIn }) {
  const navigate = useNavigate()
  const [liked, setLiked] = useState(likedAtStart)
  const [likes, setLikes] = useState(post.like_count || 0)
  const [comments, setComments] = useState(post.comment_count || 0)
  const [showComments, setShowComments] = useState(detail)
  const [expanded, setExpanded] = useState(detail)
  const [menu, setMenu] = useState(false)
  const [viewer, setViewer] = useState(false)
  const [burst, setBurst] = useState(0)
  const busy = useRef(false)
  const lastTap = useRef(0)
  const tapTimer = useRef(null)
  const a = authorOf(post)
  const mine = !!me && me === post.user_id
  const long = (post.body || '').length > 280 || (post.body || '').split('\n').length > 6
  const open = () => { if (!detail) navigate(`/updates/${post.id}`) }

  useEffect(() => () => clearTimeout(tapTimer.current), [])

  async function like(force) {
    if (!me) { onNeedSignIn(); return }
    if (busy.current || (force && liked)) return
    busy.current = true
    const was = liked
    setLiked(!was); setLikes((n) => Math.max(0, n + (was ? -1 : 1)))
    try {
      await toggleLike(post.id, me)
      if (!was) trackFeature('updates.like')
    } catch {
      setLiked(was); setLikes((n) => Math.max(0, n + (was ? 1 : -1)))
      toast('Your like didn’t save. Check your connection.')
    }
    busy.current = false
  }

  // photo: double tap likes, single tap opens it full screen
  function tapPhoto() {
    const now = Date.now()
    if (now - lastTap.current < 280) {
      clearTimeout(tapTimer.current)
      lastTap.current = 0
      setBurst((b) => b + 1)
      like(true)
      return
    }
    lastTap.current = now
    tapTimer.current = setTimeout(() => setViewer(true), 280)
  }

  function share() {
    trackFeature('updates.share')
    shareLink({ title: `${a.name} on Wanda`, text: post.body ? post.body.slice(0, 120) : `An update from ${a.name}`, url: postUrl(post.id) })
  }

  async function remove() {
    if (!window.confirm('Delete this update? This can’t be undone.')) return
    if (await deletePost(post.id)) { toast('Update deleted'); onDeleted?.(post.id) } else toast('Couldn’t delete it. Try again.')
  }

  return (
    <article className={`up-card ${detail ? 'up-card--detail' : ''}`}>
      <header className="up-head">
        <Link to={a.to}><Avatar src={a.avatar} name={a.name} size={detail ? 48 : 42} /></Link>
        <div className="up-who">
          <Link to={a.to} className="up-name">{a.name}{a.verified && <CheckmarkStarburstFilled className="up-verified" aria-label="Verified" />}</Link>
          <span className="up-sub">
            {a.by && <>{a.by} · </>}
            {detail ? <time dateTime={post.created_at}>{timeAgo(post.created_at)}</time> : <Link to={`/updates/${post.id}`}><time dateTime={post.created_at}>{timeAgo(post.created_at)}</time></Link>}
          </span>
        </div>
        <button type="button" className="cv-icon" aria-label="More options" onClick={() => setMenu(true)}><MoreHorizontalRegular /></button>
      </header>

      {post.body && (
        <div className={`up-body ${long && !expanded ? 'clamped' : ''}`} onClick={open}>
          <p><Linkified text={post.body} /></p>
          {long && !expanded && <button type="button" className="up-more" onClick={(e) => { e.stopPropagation(); setExpanded(true) }}>Show more</button>}
        </div>
      )}

      {post.image_url && (
        <div className="up-photo" onClick={tapPhoto} role="button" tabIndex={0} aria-label="Open photo, double tap to like"
          onKeyDown={(e) => e.key === 'Enter' && setViewer(true)}>
          <img src={img(post.image_url, 960)} alt="" loading={detail ? 'eager' : 'lazy'} decoding="async" />
          {burst > 0 && <HeartFilled key={burst} className="up-burst" aria-hidden="true" />}
        </div>
      )}

      <footer className="up-actions">
        <button type="button" className={`up-act ${liked ? 'liked' : ''}`} aria-pressed={liked} aria-label={liked ? 'Unlike' : 'Like'} onClick={() => like(false)}>
          {liked ? <HeartFilled /> : <HeartRegular />}<span>{likes > 0 ? likes : ''}</span>
        </button>
        <button type="button" className={`up-act ${showComments ? 'on' : ''}`} aria-expanded={showComments} aria-label="Comments" onClick={() => setShowComments((v) => !v)}>
          <ChatRegular /><span>{comments > 0 ? comments : ''}</span>
        </button>
        <button type="button" className="up-act" aria-label="Share" onClick={share}><ShareRegular /></button>
      </footer>

      {showComments && <Comments post={post} me={me} autoFocus={!detail} onCount={(d) => setComments((n) => Math.max(0, n + d))} onNeedSignIn={onNeedSignIn} />}

      {menu && (
        <Sheet title="Update options" onClose={() => setMenu(false)} items={[
          { label: 'Share', icon: <ShareRegular />, run: share },
          { label: 'Copy link', icon: <LinkRegular />, run: () => copyText(postUrl(post.id), 'Link copied') },
          post.body && { label: 'Copy text', icon: <CopyRegular />, run: () => copyText(post.body, 'Text copied') },
          post.image_url && { label: 'Save photo', icon: <ArrowDownloadRegular />, run: () => savePhoto(post.image_url, post.id) },
          mine && { label: 'Delete update', icon: <DeleteRegular />, danger: true, run: remove },
        ]} />
      )}
      {viewer && <FullscreenViewer images={[img(post.image_url, 1600)]} startIndex={0} onClose={() => setViewer(false)} />}
    </article>
  )
}

/* ─── Feed ─────────────────────────────────────────────── */

function Skeleton() {
  return (
    <div className="up-card up-skel" aria-hidden="true">
      <div className="up-head"><span className="up-avatar" /><div className="up-who"><span className="up-skel-line" style={{ width: '40%' }} /><span className="up-skel-line" style={{ width: '25%' }} /></div></div>
      <span className="up-skel-line" /><span className="up-skel-line" style={{ width: '70%' }} />
    </div>
  )
}

/**
 * Updates, newest first, loading more as you scroll. Filter with `userId` or `listingId`.
 * With `composer`, signed-in people can post at the top.
 */
export function UpdatesFeed({ session, profile, userId = null, listingId = null, composer = false, autoCompose = false, fab = false, empty }) {
  const navigate = useNavigate()
  const me = session?.user?.id || null
  const [composing, setComposing] = useState(autoCompose)
  const closeComposer = useCallback(() => setComposing(false), [])
  const [posts, setPosts] = useState([])
  const [liked, setLiked] = useState(() => new Set())
  const [state, setState] = useState('loading') // loading | ready | more | done | error
  const sentinel = useRef(null)
  const signIn = useCallback(() => navigate(`/auth?redirect=${encodeURIComponent(window.location.pathname)}`), [navigate])

  // first page when before is null; state is set to 'more' by whoever asks for the next page
  const load = useCallback((before) => getFeed({ before, userId, listingId })
    .then(async (page) => {
      const likedNow = await getLikedIds(page.map((p) => p.id), me)
      setPosts((list) => (before ? [...list, ...page] : page))
      setLiked((s) => (before ? new Set([...s, ...likedNow]) : likedNow))
      setState(page.length < 20 ? 'done' : 'ready')
    })
    .catch(() => setState('error')), [userId, listingId, me])

  useEffect(() => { load(null) }, [load])

  // load the next page when the end of the list scrolls into view
  useEffect(() => {
    const el = sentinel.current
    if (!el || state !== 'ready') return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) more() }, { rootMargin: '600px' })
    io.observe(el)
    return () => io.disconnect()
  })

  function more() { setState('more'); load(posts[posts.length - 1]?.created_at) }
  function retry() { setState('loading'); load(null) }
  const removeOne = (id) => setPosts((list) => list.filter((p) => p.id !== id))

  return (
    <div className="up-feed">
      {composer && me && <Composer me={me} profile={profile} onOpenRequest={() => setComposing(true)} />}
      {composer && me && composing && <Composer sheet me={me} profile={profile} onClose={closeComposer} onPosted={(p) => setPosts((list) => [p, ...list])} />}
      {fab && !composing && (
        <button type="button" className="up-fab" aria-label="Post an update" onClick={() => (me ? setComposing(true) : signIn())}><ComposeRegular /></button>
      )}

      {state === 'loading' ? <><Skeleton /><Skeleton /></>
        : state === 'error' && posts.length === 0 ? (
          <EmptyState icon={<ArrowClockwiseRegular />} title="Updates didn’t load" action={<button className="ui-btn" onClick={retry}>Try again</button>}>
            Check your connection and try again.
          </EmptyState>
        ) : posts.length === 0 ? (empty || <EmptyState icon={<ChatRegular />} title="No updates yet">Be the first to share something.</EmptyState>)
          : posts.map((p) => <PostCard key={p.id} post={p} me={me} liked={liked.has(p.id)} onDeleted={removeOne} onNeedSignIn={signIn} />)}

      {state === 'more' && <Skeleton />}
      {state === 'error' && posts.length > 0 && <button type="button" className="up-retry" onClick={more}><ArrowClockwiseRegular /> Couldn’t load more. Retry</button>}
      {state === 'ready' && <div ref={sentinel} className="up-sentinel" />}
      {state === 'done' && posts.length > 4 && <p className="up-end">You’re all caught up</p>}
    </div>
  )
}

/** Updates on a shop page. */
export function ListingPostFeed({ listingId, session }) {
  return <UpdatesFeed session={session} listingId={listingId} empty={<EmptyState icon={<ChatRegular />} title="No updates yet">News, promos and new stock from this shop will show here.</EmptyState>} />
}
