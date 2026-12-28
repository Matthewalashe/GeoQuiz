import { useState, useEffect, useRef, useCallback, useLayoutEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  DeleteRegular, ImageRegular, SendFilled, DismissRegular, ShareRegular, ArrowDownloadRegular, CopyRegular,
  HeartRegular, HeartFilled, ChatRegular, MoreHorizontalRegular, LinkRegular, CheckmarkStarburstFilled, ArrowClockwiseRegular, ComposeRegular, EditRegular, StickerRegular,
  CameraRegular, GifRegular, PollRegular, AddRegular, CheckmarkCircleFilled, ChevronLeftRegular, ChevronRightRegular, FolderOpenRegular,
  Speaker2Regular, SpeakerMuteRegular,
} from '@fluentui/react-icons'
import { shareLink, copyText, toast } from '../lib/share.js'
import { getFeed, getLikedIds, createPost, deletePost, uploadPostImage, checkPostImage, timeAgo, postUrl, postPhotos, MAX_PHOTOS, createPoll, votePoll, POLL_CHOICE_MAX,
  isVideoUrl, isVideoFile, canPostVideo, checkPostVideo, uploadPostVideo, videoSize } from '../lib/sellerPosts.js'
import { toggleLike, getComments, addComment, deleteComment, getLikedCommentIds, toggleCommentLike } from '../lib/reactions.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import { RichText, MentionSuggest } from './Mentions.jsx'
import TeamBadge from './TeamBadge.jsx'
import { isTeam } from '../lib/team.js'
import { supabase } from '../lib/supabase.js'
import { isVerified } from '../lib/plans.js'
import { trackFeature } from '../lib/analytics.js'
import { FullscreenViewer } from './PhotoGallery.jsx'
import { editImage } from '../lib/editImage.jsx'
import { imageSize, mediaOf, textOf } from '../lib/media.js'
import MediaPicker, { MediaView } from './MediaPicker.jsx'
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
      verified: isVerified(shop), // the badge is a paid plan, brands included
    }
  }
  return { name: person.full_name || person.username || 'Someone', avatar: person.avatar_url, by: person.full_name && person.username ? handle : '', to: `/profile/${post.user_id}`, verified: !!person.verified || isTeam(person), team: isTeam(person) }
}


function Avatar({ src, name, size = 40 }) {
  return (
    <span className="up-avatar" style={{ width: size, height: size }}>
      {isImageUrl(src) ? <img src={img(src, size * 2 > 96 ? 160 : 96)} alt="" loading="lazy" decoding="async" /> : initial(name)}
    </span>
  )
}

/** A small menu that drops down from the post's ⋯ button. Tap outside or press Escape to close. */
function Dropdown({ title, items, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <>
      <div className="up-drop-catch" onClick={onClose} aria-hidden="true" />
      <div className="up-drop" role="menu" aria-label={title}>
        {items.filter(Boolean).map((it) => (
          <button key={it.label} type="button" role="menuitem" className={it.danger ? 'danger' : ''} onClick={() => { onClose(); it.run() }}>
            {it.icon} {it.label}
          </button>
        ))}
      </div>
    </>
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
  const [photos, setPhotos] = useState([]) // [{ file, url }]
  const [gif, setGif] = useState(null) // a GIF replaces photos, like X
  const [picker, setPicker] = useState(false)
  const [poll, setPoll] = useState(null) // { options: ['', ''], days, hours, minutes }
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
    return () => { live = false }
  }, [open, me])

  // focus in the same tap that opened the composer: the keyboard and the sheet arrive together,
  // and nothing moves afterwards (a late focus made phones open the keyboard on their own and shift the page)
  useLayoutEffect(() => {
    if (!open || !me) return
    const t = textRef.current; if (!t) return
    t.focus({ preventScroll: true })
    const end = t.value.length; t.setSelectionRange(end, end)
  }, [open, me])

  // the sheet: hold the page still, and fit the composer to the space above the keyboard
  useEffect(() => {
    if (!sheet) return undefined
    const y = window.scrollY
    const body = document.body
    const prev = body.getAttribute('style') || ''
    body.style.position = 'fixed'; body.style.top = `-${y}px`; body.style.left = '0'; body.style.right = '0'; body.style.overflow = 'hidden'
    const vv = window.visualViewport
    const root = document.documentElement
    // only the height follows the keyboard; the sheet itself never moves. If the phone pans the
    // page anyway, put it straight back.
    let raf = 0
    const fit = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const h = Math.round(vv ? vv.height : window.innerHeight)
        if (root.style.getPropertyValue('--up-vvh') !== `${h}px`) root.style.setProperty('--up-vvh', `${h}px`)
        if (vv && vv.offsetTop > 0) window.scrollTo(0, 0)
      })
    }
    fit()
    vv?.addEventListener('resize', fit); vv?.addEventListener('scroll', fit)
    return () => {
      cancelAnimationFrame(raf)
      vv?.removeEventListener('resize', fit); vv?.removeEventListener('scroll', fit)
      body.setAttribute('style', prev); window.scrollTo(0, y)
      root.style.removeProperty('--up-vvh')
    }
  }, [sheet])

  // the text box grows with what you write, like X, so photos sit right under the words
  useEffect(() => { const t = textRef.current; if (!t) return; t.style.height = 'auto'; t.style.height = `${t.scrollHeight}px` }, [body, open])

  const photosRef = useRef(photos)
  useEffect(() => { photosRef.current = photos }, [photos])
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.url)), [])

  useEffect(() => {
    if (!sheet) return
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sheet, onClose])

  const canVideo = canPostVideo(profile)
  async function pick(list) {
    const files = [...(list || [])]
    if (!files.length) return
    const room = MAX_PHOTOS - photosRef.current.length
    if (room <= 0) { setError(`Up to ${MAX_PHOTOS} photos per update.`); return }
    const ok = []
    let problem = files.length > room ? `Up to ${MAX_PHOTOS} photos per update. The first ${room} were added.` : null
    for (const f of files.slice(0, room)) {
      if (isVideoFile(f)) {
        // videos are Wanda's own account only, for now
        const p = canVideo ? checkPostVideo(f) : 'Only photos can be added to an update.'
        if (p) problem = p
        else ok.push({ file: f, url: URL.createObjectURL(f), video: true })
        continue
      }
      const p = await checkPostImage(f)
      if (p) problem = p
      else ok.push({ file: f, url: URL.createObjectURL(f) })
    }
    setError(problem)
    if (ok.length) setPhotos((ps) => [...ps, ...ok].slice(0, MAX_PHOTOS))
  }

  async function retouch(i) {
    const p = photosRef.current[i]
    if (!p) return
    const edited = await editImage(p.file, { title: 'Edit photo', ratios: ['original', '1:1', '4:5', '16:9'] })
    if (!edited) return
    setPhotos((ps) => ps.map((x, k) => { if (k !== i) return x; URL.revokeObjectURL(x.url); return { file: edited, url: URL.createObjectURL(edited) } }))
  }

  function unpick(i) {
    setPhotos((ps) => { URL.revokeObjectURL(ps[i].url); return ps.filter((_, k) => k !== i) })
  }

  function edit(v) {
    const text = v.slice(0, 500)
    setBody(text)
    saveDraft(text)
  }

  async function submit(e) {
    e.preventDefault()
    if (!canPost) return
    setPosting(true); setError(null)
    try {
      let images, imageMeta
      if (gif) { images = [gif.url]; imageMeta = [gif.w && gif.h ? { w: gif.w, h: gif.h } : null] }
      else {
        ;[images, imageMeta] = await Promise.all([
          Promise.all(photos.map((p) => (p.video ? uploadPostVideo(me, p.file) : uploadPostImage(me, p.file)))),
          Promise.all(photos.map((p) => (p.video ? videoSize(p.file) : imageSize(p.file)))),
        ])
      }
      const row = await createPost({ listingId: shopId || null, userId: me, body, images, imageMeta })
      let made = null
      if (poll) {
        // a poll without its question makes no sense: if the poll can't be saved, take the update back down
        try { made = await createPoll(row.id, poll.options, pollMinutes) }
        catch (err) { await deletePost(row.id).catch(() => {}); throw err }
      }
      const shop = shops.find((s) => s.id === shopId)
      onPosted?.({ ...row, ...(made ? { poll: made } : {}), profiles: profile ? { id: me, ...profile } : null, business_listings: shop || null })
      trackFeature('updates.post', { photo: photos.length, gif: !!gif, poll: !!poll, shop: !!shopId })
      edit('')
      photos.forEach((p) => URL.revokeObjectURL(p.url))
      setPhotos([]); setGif(null); setPoll(null); close()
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
  const pollMinutes = poll ? poll.days * 1440 + poll.hours * 60 + poll.minutes : 0
  const pollReady = !poll || (poll.options.filter((o) => o.trim()).length >= 2 && pollMinutes >= 5 && !!body.trim())
  const canPost = !posting && pollReady && (!!body.trim() || photos.length > 0 || !!gif)
  const setChoice = (i, v) => setPoll((p) => ({ ...p, options: p.options.map((o, k) => (k === i ? v.slice(0, POLL_CHOICE_MAX) : o)) }))
  const startPoll = () => { setPoll({ options: ['', ''], days: 1, hours: 0, minutes: 0 }); setError(null); requestAnimationFrame(() => document.getElementById('up-choice-0')?.focus({ preventScroll: true })) }
  const form = (
    <form className={`up-compose ${sheet ? 'up-compose--sheet' : ''} ${poll || gif || photos.length ? 'has-attach' : ''}`} onSubmit={submit} onClick={(e) => e.stopPropagation()}>
      {sheet && (
        <div className="up-compose-head">
          <button type="button" className="up-cancel" onClick={close} disabled={posting}>Cancel</button>
          <button className="up-post" disabled={!canPost}>{posting ? (photos.length ? 'Uploading…' : 'Posting…') : 'Post'}</button>
        </div>
      )}
      <div className="up-compose-scroll">
      <div className="up-compose-top">
        <Avatar src={profile?.avatar_url} name={name} />
        <textarea
          ref={textRef} value={body} rows={3} maxLength={500}
          placeholder={poll ? 'Ask a question' : shops.length ? 'New stock, a promo, an event? Tell people.' : 'What’s happening? Share it on Wanda.'}
          onChange={(e) => edit(e.target.value)}
          onPaste={(e) => { const fs = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith('image/')); if (fs.length) { e.preventDefault(); pick(fs) } }}
        />
        {!sheet && <button type="button" className="up-x" aria-label="Close" onClick={close}><DismissRegular /></button>}
      </div>
      <MentionSuggest inputRef={textRef} onPick={edit} />


      {gif && (
        <div className="up-compose-photo up-compose-gif">
          <MediaView media={gif} max={420} />
          <button type="button" aria-label="Remove GIF" onClick={() => setGif(null)}><DismissRegular /></button>
        </div>
      )}
      {picker && <MediaPicker only="gif" onPick={(m) => { setGif(m); setError(null) }} onClose={() => setPicker(false)} />}

      {poll && (
        <fieldset className="up-poll-edit">
          <legend className="sr-only">Poll</legend>
          <div className="up-poll-choices">
            {poll.options.map((o, i) => (
              <div key={i} className="up-poll-row">
                <label className="up-poll-field">
                  <span>{`Choice ${i + 1}${i > 1 ? ' (optional)' : ''}`}</span>
                  <input id={`up-choice-${i}`} value={o} maxLength={POLL_CHOICE_MAX} onChange={(e) => setChoice(i, e.target.value)} enterKeyHint="next" />
                  <small aria-hidden="true">{o.length}/{POLL_CHOICE_MAX}</small>
                </label>
                {i === poll.options.length - 1 && poll.options.length < 4 && (
                  <button type="button" className="up-poll-add" aria-label="Add a choice"
                    onClick={() => { setPoll((p) => ({ ...p, options: [...p.options, ''] })); requestAnimationFrame(() => document.getElementById(`up-choice-${i + 1}`)?.focus()) }}><AddRegular /></button>
                )}
              </div>
            ))}
          </div>
          <div className="up-poll-len">
            <b>Poll length</b>
            <div className="up-poll-selects">
              <label><span>Days</span><select value={poll.days} onChange={(e) => setPoll((p) => ({ ...p, days: +e.target.value, ...(+e.target.value === 7 ? { hours: 0, minutes: 0 } : {}) }))}>{Array.from({ length: 8 }, (_, d) => <option key={d} value={d}>{d}</option>)}</select></label>
              <label><span>Hours</span><select value={poll.hours} disabled={poll.days === 7} onChange={(e) => setPoll((p) => ({ ...p, hours: +e.target.value }))}>{Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{h}</option>)}</select></label>
              <label><span>Minutes</span><select value={poll.minutes} disabled={poll.days === 7} onChange={(e) => setPoll((p) => ({ ...p, minutes: +e.target.value }))}>{Array.from({ length: 60 }, (_, m) => <option key={m} value={m}>{m}</option>)}</select></label>
            </div>
            {pollMinutes < 5 && <p className="up-poll-hint" role="status">A poll runs for at least 5 minutes.</p>}
          </div>
          <button type="button" className="up-poll-remove" onClick={() => setPoll(null)}>Remove poll</button>
        </fieldset>
      )}

      {photos.length > 0 && (
        <div className={`up-compose-photos ${photos.length > 1 ? 'strip' : 'n1'}`} aria-label={photos.length > 1 ? `${photos.length} of ${MAX_PHOTOS} photos, posted as a carousel in this order` : undefined}>
          {photos.map((p, i) => (
            <div key={p.url} className="up-compose-photo">
              {p.video ? <video src={p.url} muted playsInline preload="metadata" aria-label={`Video ${i + 1}`} /> : <img src={p.url} alt={`Photo ${i + 1}`} />}
              {photos.length > 1 && <span className="up-compose-num" aria-hidden="true">{i + 1}</span>}
              <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => unpick(i)}><DismissRegular /></button>
              {!p.video && <button type="button" className="up-photo-edit" aria-label={`Edit photo ${i + 1}`} onClick={() => retouch(i)}><EditRegular /></button>}
            </div>
          ))}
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
      </div>

      <div className="up-compose-bar">
        <label className={`up-tool ${photos.length >= MAX_PHOTOS || gif || poll ? 'off' : ''}`} aria-label={photos.length ? `Add photos (${photos.length} of ${MAX_PHOTOS})` : 'Add photos'} title="Photos">
          <ImageRegular />
          {/* accept lists types as well as image/*: some installed (PWA) pickers on Android hide gallery apps for image/* alone */}
          <input type="file" accept={`image/*,.jpg,.jpeg,.png,.webp,.gif,.heic${canVideo ? ',video/*,.mp4,.mov,.webm' : ''}`} multiple hidden disabled={photos.length >= MAX_PHOTOS || !!gif || !!poll}
            onChange={(e) => { const fs = [...(e.target.files || [])]; e.target.value = ''; pick(fs) }} />
        </label>
        {/* only file types, no image/*: phones then open the full file chooser (Google Drive, Google Photos,
            iCloud Drive, OneDrive, Dropbox, Files) instead of just the gallery */}
        <label className={`up-tool ${photos.length >= MAX_PHOTOS || gif || poll ? 'off' : ''}`} aria-label="Add from Drive or files" title="Drive and files">
          <FolderOpenRegular />
          <input type="file" accept={`.jpg,.jpeg,.png,.webp,.gif${canVideo ? ',.mp4,.mov,.m4v,.webm' : ''}`} multiple hidden disabled={photos.length >= MAX_PHOTOS || !!gif || !!poll}
            onChange={(e) => { const fs = [...(e.target.files || [])]; e.target.value = ''; pick(fs) }} />
        </label>
        <label className={`up-tool up-cam ${photos.length >= MAX_PHOTOS || gif || poll ? 'off' : ''}`} aria-label="Take a photo" title="Camera">
          <CameraRegular />
          <input type="file" accept="image/*" capture="environment" hidden disabled={photos.length >= MAX_PHOTOS || !!gif || !!poll}
            onChange={(e) => { const fs = [...(e.target.files || [])]; e.target.value = ''; pick(fs) }} />
        </label>
        <button type="button" className={`up-tool ${photos.length || gif || poll ? 'off' : ''}`} aria-label="Add a GIF" title="GIF" disabled={photos.length > 0 || !!gif || !!poll} onClick={() => setPicker(true)}>
          <GifRegular />
        </button>
        <button type="button" className={`up-tool ${photos.length || gif || poll ? 'off' : ''}`} aria-label="Add a poll" title="Poll" disabled={photos.length > 0 || !!gif || !!poll} onClick={startPoll}>
          <PollRegular />
        </button>
        <span className="up-bar-gap" />
        {body.length > 0 && (
          <span className={`up-ring ${left <= 0 ? 'full' : left <= 20 ? 'warn' : ''}`} aria-label={`${left} characters left`} role="img">
            <svg viewBox="0 0 36 36" width="30" height="30" aria-hidden="true">
              <circle cx="18" cy="18" r="15" fill="none" stroke="var(--border-strong)" strokeWidth="3" />
              <circle cx="18" cy="18" r="15" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${Math.min(1, body.length / 500) * 94.2} 94.2`} transform="rotate(-90 18 18)" />
            </svg>
            {left <= 20 && <b>{left}</b>}
          </span>
        )}
        {!sheet && <button className="up-post" disabled={!canPost}>{posting ? (photos.length ? 'Uploading…' : 'Posting…') : 'Post'}</button>}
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
  const [replyTo, setReplyTo] = useState(null) // the comment being answered
  const [media, setMedia] = useState(null) // a GIF or sticker to send
  const [picker, setPicker] = useState(false)
  const [likedIds, setLikedIds] = useState(() => new Set())
  const [openThreads, setOpenThreads] = useState(() => new Set())
  const inputRef = useRef(null)
  const isPostOwner = me && me === post.user_id

  const load = useCallback(() => getComments(post.id).then(async (l) => {
    setList(l); setFailed(false)
    if (me) setLikedIds(await getLikedCommentIds(l.map((c) => c.id), me))
  }).catch(() => setFailed(true)), [post.id, me])
  useEffect(() => { load() }, [load])
  useEffect(() => { if (autoFocus && me) inputRef.current?.focus() }, [autoFocus, me])

  function reply(c) {
    if (!me) { onNeedSignIn(); return }
    const root = c.parent_id ? list.find((x) => x.id === c.parent_id) || c : c
    setReplyTo(root)
    const p = c.profiles || {}
    const handle = p.username ? `@${p.username} ` : ''
    if (c.parent_id && handle && !text.startsWith(handle)) setText(handle + text)
    setOpenThreads((s) => new Set(s).add(root.id))
    inputRef.current?.focus()
  }

  async function send(e) {
    e?.preventDefault()
    const body = text.trim()
    if ((!body && !media) || sending) return
    setSending(true)
    try {
      const c = await addComment(post.id, me, body, replyTo?.id || null, media)
      setList((l) => [...(l || []).map((x) => (x.id === replyTo?.id ? { ...x, reply_count: (x.reply_count || 0) + 1 } : x)), c])
      onCount(1)
      setText(''); setReplyTo(null); setMedia(null)
      trackFeature(replyTo ? 'updates.reply' : 'updates.comment')
    } catch {
      toast('Your comment didn’t send. Try again.')
    }
    setSending(false)
  }

  async function like(c) {
    if (!me) { onNeedSignIn(); return }
    const was = likedIds.has(c.id)
    const bump = (d) => setList((l) => l.map((x) => (x.id === c.id ? { ...x, like_count: Math.max(0, (x.like_count || 0) + d) } : x)))
    setLikedIds((s) => { const n = new Set(s); was ? n.delete(c.id) : n.add(c.id); return n })
    bump(was ? -1 : 1)
    try {
      await toggleCommentLike(c.id, me, was)
    } catch (err) {
      setLikedIds((s) => { const n = new Set(s); was ? n.add(c.id) : n.delete(c.id); return n })
      bump(was ? 1 : -1)
      toast(err.message || 'That didn’t save. Try again.')
    }
  }

  async function remove(c) {
    if (!window.confirm('Delete this comment?')) return
    try {
      await deleteComment(c.id)
      const gone = 1 + list.filter((x) => x.parent_id === c.id).length
      setList((l) => l.filter((x) => x.id !== c.id && x.parent_id !== c.id))
      onCount(-gone)
    } catch {
      toast('Couldn’t delete that comment.')
    }
  }

  const ids = new Set((list || []).map((c) => c.id))
  const roots = (list || []).filter((c) => !c.parent_id || !ids.has(c.parent_id))
  const repliesOf = (id) => (list || []).filter((c) => c.parent_id === id)

  const row = (c, isReply) => {
    const p = c.profiles || {}
    const liked = likedIds.has(c.id)
    return (
      <div key={c.id} className={`up-comment ${isReply ? 'up-comment--reply' : ''}`}>
        <Link to={`/profile/${c.user_id}`}><Avatar src={p.avatar_url} name={p.full_name || p.username} size={isReply ? 26 : 30} /></Link>
        <div className="up-comment-bubble">
          <Link to={`/profile/${c.user_id}`} className="up-comment-name">{p.full_name || p.username || 'Someone'}</Link>
          {textOf(c) && <p><RichText text={textOf(c)} /></p>}
          {mediaOf(c) && <MediaView media={mediaOf(c)} max={isReply ? 180 : 220} />}
        </div>
        <div className="up-comment-meta">
          <time>{timeAgo(c.created_at)}</time>
          <button type="button" className={`up-clike ${liked ? 'liked' : ''}`} aria-pressed={liked} aria-label={liked ? 'Unlike comment' : 'Like comment'} onClick={() => like(c)}>
            {liked ? <HeartFilled /> : <HeartRegular />}{c.like_count > 0 && <span>{c.like_count}</span>}
          </button>
          <button type="button" onClick={() => reply(c)}>Reply</button>
          {(c.user_id === me || isPostOwner) && <button type="button" onClick={() => remove(c)}>Delete</button>}
        </div>
      </div>
    )
  }

  return (
    <div className="up-comments">
      {failed ? <button type="button" className="up-retry" onClick={load}><ArrowClockwiseRegular /> Comments didn’t load. Retry</button>
        : list === null ? <div className="up-skel-line" />
          : roots.length === 0 ? <p className="up-muted">No comments yet. Start the conversation.</p>
            : roots.map((c) => {
              const kids = repliesOf(c.id)
              const shown = openThreads.has(c.id) || kids.length <= 1
              return (
                <div key={c.id} className="up-thread">
                  {row(c, false)}
                  {kids.length > 0 && (shown
                    ? <div className="up-replies">{kids.map((k) => row(k, true))}</div>
                    : <button type="button" className="up-show-replies" onClick={() => setOpenThreads((s) => new Set(s).add(c.id))}>Show {kids.length} replies</button>)}
                </div>
              )
            })}

      {me ? (
        <form className="up-reply" onSubmit={send}>
          {replyTo && (
            <div className="up-replying">
              Replying to <b>{replyTo.profiles?.full_name || replyTo.profiles?.username || 'a comment'}</b>
              <button type="button" aria-label="Cancel reply" onClick={() => setReplyTo(null)}><DismissRegular /></button>
            </div>
          )}
          <textarea
            ref={inputRef} rows={1} value={text} maxLength={500} placeholder={replyTo ? 'Post your reply…' : 'Add a comment…'} aria-label={replyTo ? 'Reply' : 'Add a comment'}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
          />
          <MentionSuggest inputRef={inputRef} onPick={setText} place="above" />
          <button type="button" className="up-media-btn" aria-label="GIFs and stickers" onClick={() => setPicker(true)}><StickerRegular /></button>
          <button className="up-send" aria-label="Send comment" disabled={sending || (!text.trim() && !media)}><SendFilled /></button>
          {media && (
            <div className="up-reply-media">
              <MediaView media={media} max={120} />
              <button type="button" aria-label="Remove" onClick={() => setMedia(null)}><DismissRegular /></button>
            </div>
          )}
          {picker && <MediaPicker onPick={setMedia} onClose={() => setPicker(false)} />}
        </form>
      ) : (
        <button type="button" className="up-signin" onClick={onNeedSignIn}>Sign in to comment</button>
      )}
    </div>
  )
}

/* ─── One update ───────────────────────────────────────── */

// the frame takes the photo's own shape (very tall or very wide ones are held in and shown whole, never cropped)
const fitRatio = (w, h) => (w && h ? Math.max(9 / 16, w / h) : null)

/**
 * A video in an update, the Instagram way: plays muted on a loop while most of it is on screen,
 * pauses when it scrolls away; tap it (or the speaker) for sound.
 */
function PostVideo({ src, label, onMeasure }) {
  const ref = useRef(null)
  const [muted, setMuted] = useState(true)
  useEffect(() => {
    const v = ref.current
    if (!v || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && e.intersectionRatio >= 0.6) v.play().catch(() => {})
      else v.pause()
    }, { threshold: [0, 0.6, 1] })
    io.observe(v)
    return () => io.disconnect()
  }, [])
  const toggle = (e) => {
    e.stopPropagation()
    const v = ref.current; if (!v) return
    v.muted = !v.muted; setMuted(v.muted)
    if (v.paused) v.play().catch(() => {})
  }
  return (
    <div className="up-video" onClick={toggle} role="button" tabIndex={0} aria-label={`${label}. Tap for sound`} onKeyDown={(e) => e.key === 'Enter' && toggle(e)}>
      {/* #t=0.1 shows the first frame before it plays (iPhones show black otherwise) */}
      <video ref={ref} src={`${src}#t=0.1`} muted loop playsInline preload="metadata"
        onLoadedMetadata={onMeasure ? (e) => onMeasure(fitRatio(e.currentTarget.videoWidth, e.currentTarget.videoHeight)) : undefined} />
      <span className="up-video-sound" aria-hidden="true">{muted ? <SpeakerMuteRegular /> : <Speaker2Regular />}</span>
    </div>
  )
}

/**
 * Two to ten photos as one swipeable series, like an Instagram carousel: every slide takes the
 * first photo's shape (4:5 to 2:1), with a 2/5 counter, dots, and arrows on computers.
 * Tap opens a photo full screen; double tap likes.
 */
function PhotoCarousel({ pics, ratio, eager, onMeasure, onTap, onOpen, burst }) {
  const track = useRef(null)
  const [at, setAt] = useState(0)
  const n = pics.length
  const onScroll = () => {
    const el = track.current
    if (el && el.clientWidth) setAt(Math.min(n - 1, Math.max(0, Math.round(el.scrollLeft / el.clientWidth))))
  }
  const go = (i) => {
    const el = track.current
    if (el) el.scrollTo({ left: Math.min(n - 1, Math.max(0, i)) * el.clientWidth, behavior: 'smooth' })
  }
  return (
    <div className="up-car-wrap" onClick={(e) => e.stopPropagation()}>
      <div className="up-carousel" style={{ aspectRatio: String(ratio || 1) }}>
        <div ref={track} className="up-car-track" onScroll={onScroll} role="group" aria-roledescription="carousel" aria-label={`${n} photos`} tabIndex={-1}
          onKeyDown={(e) => { if (e.key === 'ArrowRight') { e.preventDefault(); go(at + 1) } if (e.key === 'ArrowLeft') { e.preventDefault(); go(at - 1) } }}>
          {pics.map((src, i) => (
            isVideoUrl(src) ? (
              <div key={`${src}-${i}`} className="up-car-slide" aria-roledescription="slide">
                <PostVideo src={src} label={`Video ${i + 1} of ${n}`} onMeasure={i === 0 ? onMeasure : null} />
              </div>
            ) : (
            <div key={`${src}-${i}`} className="up-car-slide" onClick={(e) => onTap(i, e.timeStamp)} role="button" tabIndex={0}
              aria-roledescription="slide" aria-label={`Photo ${i + 1} of ${n}. Tap to open, double tap to like`} onKeyDown={(e) => e.key === 'Enter' && onOpen(i)}>
              <img src={img(src, 960)} alt={`Photo ${i + 1} of ${n}`} loading={eager && i === 0 ? 'eager' : 'lazy'} decoding="async" draggable="false"
                onLoad={i === 0 && onMeasure ? (e) => onMeasure(fitRatio(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)) : undefined} />
            </div>
            )
          ))}
        </div>
        <span className="up-car-count" aria-live="polite">{at + 1}/{n}</span>
        {at > 0 && <button type="button" className="up-car-nav prev" aria-label="Previous photo" onClick={() => go(at - 1)}><ChevronLeftRegular /></button>}
        {at < n - 1 && <button type="button" className="up-car-nav next" aria-label="Next photo" onClick={() => go(at + 1)}><ChevronRightRegular /></button>}
        {burst > 0 && <HeartFilled key={burst} className="up-burst" aria-hidden="true" />}
      </div>
      <div className="up-car-dots" aria-hidden="true">
        {pics.map((_, i) => <span key={i} className={i === at ? 'on' : Math.abs(i - at) > 3 ? 'far' : ''} />)}
      </div>
    </div>
  )
}

/**
 * An update with like, comment and share. `detail` is the single-update page: comments open
 * and the text isn't shortened.
 */
/** How long a poll has left, the way X says it. */
function pollLeft(endsAt, now = Date.now()) {
  const ms = new Date(endsAt).getTime() - now
  if (ms <= 0) return 'Final results'
  const m = Math.ceil(ms / 60000), h = Math.floor(m / 60), d = Math.floor(h / 24)
  return d >= 1 ? `${d} day${d > 1 ? 's' : ''} left` : h >= 1 ? `${h} hour${h > 1 ? 's' : ''} left` : `${m} minute${m > 1 ? 's' : ''} left`
}

/** A poll in an update: choices to tap, then the results (after you vote, when it ends, or if it's yours). */
function PollView({ post, me, onNeedSignIn }) {
  const [state, setState] = useState(post.poll)
  const [busy, setBusy] = useState(false)
  const [now] = useState(() => Date.now())
  const { options, counts, total, mine, endsAt } = state
  const ended = new Date(endsAt).getTime() <= now
  const results = mine != null || ended || post.user_id === me
  const top = Math.max(...counts)
  async function vote(i) {
    if (!me) { onNeedSignIn?.(); return }
    if (busy) return
    const before = state
    setBusy(true)
    setState((s) => ({ ...s, mine: i, total: s.total + 1, counts: s.counts.map((c, k) => (k === i ? c + 1 : c)) }))
    try { await votePoll(post.id, i); trackFeature('updates.poll_vote') }
    catch (e) { setState(before); toast(e.message) }
    setBusy(false)
  }
  return (
    <div className="up-poll" onClick={(e) => e.stopPropagation()}>
      {results ? (
        <ul className="up-poll-results" aria-label="Poll results">
          {options.map((o, i) => {
            const pct = total ? Math.round((counts[i] / total) * 100) : 0
            const win = total > 0 && counts[i] === top
            return (
              <li key={i} className={win ? 'win' : ''}>
                <span className="up-poll-bar" style={{ width: `${pct}%` }} aria-hidden="true" />
                <span className="up-poll-label">{o}{mine === i && <CheckmarkCircleFilled className="up-poll-mine" aria-label="Your vote" />}</span>
                <span className="up-poll-pct">{pct}%</span>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="up-poll-options" role="group" aria-label="Vote">
          {options.map((o, i) => <button key={i} type="button" className="up-poll-option" disabled={busy} onClick={() => vote(i)}>{o}</button>)}
        </div>
      )}
      <p className="up-poll-meta">{total.toLocaleString()} vote{total === 1 ? '' : 's'} · {pollLeft(endsAt, now)}</p>
    </div>
  )
}

export function PostCard({ post, me, liked: likedAtStart = false, detail = false, onDeleted, onNeedSignIn }) {
  const navigate = useNavigate()
  const [liked, setLiked] = useState(likedAtStart)
  const [likes, setLikes] = useState(post.like_count || 0)
  const [comments, setComments] = useState(post.comment_count || 0)
  const [showComments, setShowComments] = useState(detail)
  const [expanded, setExpanded] = useState(detail)
  const [menu, setMenu] = useState(false)
  const [viewer, setViewer] = useState(null) // index of the photo open full screen
  const [burst, setBurst] = useState(0)
  const pics = postPhotos(post)
  const stills = pics.filter((src) => !isVideoUrl(src)) // the full-screen viewer shows photos only
  // a single photo keeps its own shape, like X: from the size saved at upload, else measured on load
  const [measured, setMeasured] = useState(null)
  const saved = post.image_meta?.[0]
  const ratio = fitRatio(saved?.w, saved?.h) || measured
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
  function tapPhoto(i, now) {
    if (now - lastTap.current < 280) {
      clearTimeout(tapTimer.current)
      lastTap.current = 0
      setBurst((b) => b + 1)
      like(true)
      return
    }
    lastTap.current = now
    tapTimer.current = setTimeout(() => setViewer(i), 280)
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
        <Link to={a.to} aria-label={a.name} tabIndex={-1}><Avatar src={a.avatar} name={a.name} size={detail ? 48 : 42} /></Link>
        <div className="up-who">
          <Link to={a.to} className="up-name">{a.name}{a.verified && <CheckmarkStarburstFilled className="up-verified" aria-label="Verified" />}{a.team && <TeamBadge size={15} />}</Link>
          <span className="up-sub">
            {a.by && <>{a.by} · </>}
            {detail ? <time dateTime={post.created_at}>{timeAgo(post.created_at)}</time> : <Link to={`/updates/${post.id}`}><time dateTime={post.created_at}>{timeAgo(post.created_at)}</time></Link>}
          </span>
        </div>
        <span className="up-menu">
          <button type="button" className="cv-icon" aria-label="More options" aria-expanded={menu} onClick={(e) => { e.stopPropagation(); setMenu((v) => !v) }}><MoreHorizontalRegular /></button>
          {menu && (
            <Dropdown title="Update options" onClose={() => setMenu(false)} items={[
              { label: 'Share', icon: <ShareRegular />, run: share },
              { label: 'Copy link', icon: <LinkRegular />, run: () => copyText(postUrl(post.id), 'Link copied') },
              post.body && { label: 'Copy text', icon: <CopyRegular />, run: () => copyText(post.body, 'Text copied') },
              stills.length > 0 && { label: stills.length > 1 ? 'Save photos' : 'Save photo', icon: <ArrowDownloadRegular />, run: () => stills.forEach((src, i) => savePhoto(src, stills.length > 1 ? `${post.id}-${i + 1}` : post.id)) },
              mine && { label: 'Delete update', icon: <DeleteRegular />, danger: true, run: remove },
            ]} />
          )}
        </span>
      </header>

      {post.body && (
        <div className={`up-body ${long && !expanded ? 'clamped' : ''}`} onClick={open}>
          <p><RichText text={post.body} /></p>
          {long && !expanded && <button type="button" className="up-more" onClick={(e) => { e.stopPropagation(); setExpanded(true) }}>Show more</button>}
        </div>
      )}
      {post.poll && <PollView post={post} me={me} onNeedSignIn={onNeedSignIn} />}

      {pics.length > 1 && (
        <PhotoCarousel pics={pics} ratio={ratio} eager={detail} onMeasure={saved ? null : setMeasured} onTap={tapPhoto} onOpen={setViewer} burst={burst} />
      )}
      {pics.length === 1 && (
        <div className={`up-photos n${pics.length}`} style={pics.length === 1 && ratio ? { aspectRatio: String(ratio) } : undefined}>
          {pics.map((src, i) => isVideoUrl(src) ? (
            <div key={src} className="up-photo"><PostVideo src={src} label="Video" onMeasure={saved ? null : setMeasured} /></div>
          ) : (
            <div key={src} className="up-photo" onClick={(e) => tapPhoto(i, e.timeStamp)} role="button" tabIndex={0} aria-label={`Open photo ${i + 1}, double tap to like`}
              onKeyDown={(e) => e.key === 'Enter' && setViewer(i)}>
              <img src={img(src, pics.length > 1 ? 640 : 960)} alt={pics.length > 1 ? `Photo ${i + 1} of ${pics.length}` : 'Photo'} loading={detail ? 'eager' : 'lazy'} decoding="async"
                onLoad={pics.length === 1 && !saved ? (e) => setMeasured(fitRatio(e.currentTarget.naturalWidth, e.currentTarget.naturalHeight)) : undefined} />
            </div>
          ))}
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

      {viewer !== null && <FullscreenViewer images={stills.map((src) => img(src, 1600))} startIndex={Math.max(0, stills.indexOf(pics[viewer]))} onClose={() => setViewer(null)} />}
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
export function UpdatesFeed({ session, profile, userId = null, listingId = null, tag = null, composer = false, autoCompose = false, fab = false, empty }) {
  const navigate = useNavigate()
  const me = session?.user?.id || null
  const [composing, setComposing] = useState(autoCompose)
  const closeComposer = useCallback(() => setComposing(false), [])
  const [posts, setPosts] = useState([])
  const [liked, setLiked] = useState(() => new Set())
  const [state, setState] = useState('loading') // loading | ready | more | done | error
  const sentinel = useRef(null)
  const cursor = useRef(null) // where the last page ended (a #tag page can skip posts it filtered out)
  const signIn = useCallback(() => navigate(`/auth?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`), [navigate])

  // first page when before is null; state is set to 'more' by whoever asks for the next page
  const load = useCallback((before) => getFeed({ before, userId, listingId, tag })
    .then(async (page) => {
      const likedNow = await getLikedIds(page.map((p) => p.id), me)
      cursor.current = page.cursor || page[page.length - 1]?.created_at || cursor.current
      setPosts((list) => (before ? [...list, ...page] : page))
      setLiked((s) => (before ? new Set([...s, ...likedNow]) : likedNow))
      setState((page.pageSize ?? page.length) < 20 ? 'done' : 'ready')
    })
    .catch(() => setState('error')), [userId, listingId, tag, me])

  useEffect(() => { load(null) }, [load])

  // load the next page when the end of the list scrolls into view
  useEffect(() => {
    const el = sentinel.current
    if (!el || state !== 'ready') return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) more() }, { rootMargin: '600px' })
    io.observe(el)
    return () => io.disconnect()
  })

  function more() { setState('more'); load(cursor.current || posts[posts.length - 1]?.created_at) }
  function retry() { setState('loading'); load(null) }
  const removeOne = (id) => setPosts((list) => list.filter((p) => p.id !== id))

  // the "Post an update" button beside the feed on wide screens opens the same composer
  useEffect(() => {
    if (!fab) return undefined
    const open = () => (me ? setComposing(true) : signIn())
    window.addEventListener('wanda:compose', open)
    return () => window.removeEventListener('wanda:compose', open)
  }, [fab, me, signIn])

  return (
    <div className="up-feed">
      {composer && me && <Composer me={me} profile={profile} onOpenRequest={() => setComposing(true)} />}
      {(composer || fab) && me && composing && <Composer sheet me={me} profile={profile} onClose={closeComposer} onPosted={(p) => setPosts((list) => [p, ...list])} />}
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
