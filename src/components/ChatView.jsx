import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { goBack } from '../lib/nav.js'
import { ArrowLeftRegular, SendFilled, EmojiRegular, CheckmarkStarburstFilled, StoreMicrosoftRegular, PaymentRegular, ArrowClockwiseRegular, StickerRegular, AttachRegular, MicRegular, CameraRegular, ImageRegular, DocumentRegular, FormRegular, DeleteRegular, CallRegular, CallMissedRegular, ArrowUploadRegular } from '@fluentui/react-icons'
import { ChatPhoto, ChatVideo, VoiceNote, ChatDocument, ChatForm, ChatFormReply, PhotoViewer, FormBuilder, FormFill } from './ChatAttachments.jsx'
import { kindOf, prepareChatFile, uploadChatFile, voiceFormat, durationText, DOC_ACCEPT } from '../lib/chatMedia.js'
import { toast } from '../lib/share.js'
import MediaPicker, { MediaView } from './MediaPicker.jsx'
import { mediaOf, textOf, mediaText, callWords } from '../lib/media.js'
import { CALLS_ON, startVoiceCall } from '../lib/calls.js'
import { supabase } from '../lib/supabase.js'
import {
  getMessages, subscribeToMessages, sendMessage, markAsRead, createTypingChannel, getUserProfile, trackPresence,
  getOtherParticipantReadStatus, subscribeToReadReceipts, getBusinessForUser,
} from '../lib/messaging.js'
import PayBusiness from './PayBusiness.jsx'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import './messages.css'

const EMOJI = ['😀', '😂', '😊', '😍', '🥰', '😎', '🤔', '😅', '🙏', '👍', '👌', '👏', '🙌', '💪', '🔥', '✨', '🎉', '❤️', '💯', '✅', '🤝', '📍', '📦', '🛍️', '🍲', '🚕', '🏖️', '⏰', '💰', '🇳🇬']

const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString()
function dayLabel(d) {
  const date = new Date(d)
  if (sameDay(date, Date.now())) return 'Today'
  if (sameDay(date, Date.now() - 864e5)) return 'Yesterday'
  return date.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' })
}
const timeOf = (d) => new Date(d).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })

function Ticks({ status }) {
  if (status === 'failed') return null
  const two = status !== 'sending'
  return (
    <svg className={`cv-ticks cv-ticks--${status}`} width={two ? 16 : 11} height="11" viewBox={two ? '0 0 16 11' : '0 0 11 11'} aria-label={status}>
      <path d="M1 6l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      {two && <path d="M7 8.2l.8.8 6-7" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
    </svg>
  )
}

/** One conversation. Full screen on phones; the right-hand pane of Messages on wider screens. */
export default function ChatView({ conversationId, session, embedded = false }) {
  const navigate = useNavigate()
  const me = session?.user?.id
  const [messages, setMessages] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [other, setOther] = useState(null)
  const [business, setBusiness] = useState(null)
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const [online, setOnline] = useState([])
  const [showEmoji, setShowEmoji] = useState(false)
  const [picker, setPicker] = useState(false)
  const [otherRead, setOtherRead] = useState(null)
  const [paying, setPaying] = useState(false)
  const listRef = useRef(null)
  const inputRef = useRef(null)
  const typingTimer = useRef(null)
  const typingChannel = useRef(null)
  const typingDebounce = useRef(null)
  const [attach, setAttach] = useState(false)
  const [building, setBuilding] = useState(false)
  const [filling, setFilling] = useState(null)
  const [viewing, setViewing] = useState(null)
  const [rec, setRec] = useState(null) // { started } while a voice note is recording
  const [recSecs, setRecSecs] = useState(0)
  const recorder = useRef(null)
  const galleryRef = useRef(null)
  const cameraRef = useRef(null)
  const docRef = useRef(null)

  // a chat opens at the latest message and stays pinned there while pictures, GIFs and stickers load,
  // unless you've scrolled up to read older ones
  const pinned = useRef(true)
  const scrollDown = (smooth) => {
    pinned.current = true
    const go = () => { const el = listRef.current; if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' }) }
    requestAnimationFrame(() => { go(); if (!smooth) setTimeout(go, 120) })
  }
  const keepPinned = () => { const el = listRef.current; if (el && pinned.current) el.scrollTop = el.scrollHeight }
  const onListScroll = () => { const el = listRef.current; if (el) pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80 }
  useLayoutEffect(() => { if (loaded) keepPinned() }, [loaded, messages.length])
  // opening the emoji or attach panel shortens the list: stay on the latest message
  useLayoutEffect(() => { keepPinned() }, [attach, showEmoji])

  // load the conversation
  useEffect(() => {
    if (!me || !conversationId) return
    let live = true
    ;(async () => {
      const { data: parts } = await supabase.from('conversation_participants').select('user_id').eq('conversation_id', conversationId).neq('user_id', me)
      const otherId = parts?.[0]?.user_id
      const [profile, biz, msgs, readAt] = await Promise.all([
        otherId ? getUserProfile(otherId) : null,
        otherId ? getBusinessForUser(otherId) : null,
        getMessages(conversationId, 80),
        getOtherParticipantReadStatus(conversationId, me),
      ])
      if (!live) return
      setOther(profile); setBusiness(biz); setMessages(msgs); setOtherRead(readAt); setLoaded(true)
      markAsRead(conversationId, me)
      scrollDown(false)
    })()
    return () => { live = false }
  }, [conversationId, me])

  // realtime: new messages, read receipts, typing, presence
  useEffect(() => {
    if (!me || !conversationId) return
    const msgSub = subscribeToMessages(conversationId, (m) => {
      setMessages((prev) => {
        if (prev.some((x) => x.id === m.id)) return prev
        // replace my optimistic copy of the same text
        const i = prev.findIndex((x) => x._local && x.sender_id === m.sender_id && x.content === m.content && (x._media?.path || null) === (m.media?.path || null) && (!x._prepared || x._media?.path))
        if (i >= 0) { const next = prev.slice(); next[i] = m; return next }
        return [...prev, m]
      })
      if (m.sender_id !== me) { markAsRead(conversationId, me); setTyping(false) }
      scrollDown(true)
    })
    const readSub = subscribeToReadReceipts(conversationId, me, setOtherRead)
    const chan = createTypingChannel(conversationId, me)
    typingChannel.current = chan
    chan.onTyping((p) => {
      if (p.userId === me) return
      setTyping(true)
      clearTimeout(typingTimer.current)
      typingTimer.current = setTimeout(() => setTyping(false), 3000)
    })
    const presence = trackPresence(me)
    presence.onSync(setOnline)
    return () => { msgSub.unsubscribe(); readSub.unsubscribe(); chan.unsubscribe(); presence.unsubscribe(); clearTimeout(typingTimer.current) }
  }, [conversationId, me])

  const deliver = useCallback(async (local) => {
    // a photo, video, voice note or document uploads first, then the message goes
    if (local._prepared && !local._media?.path) {
      try {
        const media = await uploadChatFile(conversationId, local._prepared)
        local._media = media
        setMessages((prev) => prev.map((m) => (m.id === local.id ? { ...m, _media: media, media } : m)))
      } catch (e) {
        toast(e.message)
        setMessages((prev) => prev.map((m) => (m.id === local.id ? { ...m, _failed: true } : m)))
        return
      }
    }
    const saved = await sendMessage(conversationId, me, local._media ? '' : local.content, false, local._media || null)
    setMessages((prev) => {
      if (!saved) return prev.map((m) => (m.id === local.id ? { ...m, _failed: true } : m))
      if (prev.some((m) => m.id === saved.id)) return prev.filter((m) => m.id !== local.id) // realtime got there first
      return prev.map((m) => (m.id === local.id ? saved : m))
    })
  }, [conversationId, me])

  function send() {
    const content = input.trim()
    if (!content || !me) return
    setInput(''); setShowEmoji(false)
    if (inputRef.current) inputRef.current.style.height = 'auto'
    const local = { id: `local-${Date.now()}`, _local: true, conversation_id: conversationId, sender_id: me, content, created_at: new Date().toISOString() }
    setMessages((prev) => [...prev, local])
    scrollDown(true)
    deliver(local)
  }

  // a GIF or sticker goes straight away, like WhatsApp
  function sendMedia(media) {
    if (!me) return
    const local = { id: `local-${Date.now()}`, _local: true, _media: media, media, conversation_id: conversationId, sender_id: me, content: mediaText(media), created_at: new Date().toISOString() }
    setMessages((prev) => [...prev, local])
    scrollDown(true)
    deliver(local)
  }

  // photos, videos and documents: shown straight away from this device while they upload
  async function sendFile(file, kind, extra) {
    if (!me || !file) return
    let prepared
    try { prepared = await prepareChatFile(file, kind || kindOf(file), extra) } catch (e) { toast(e.message); return }
    const local = { id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, _local: true, _prepared: prepared, _localUrl: URL.createObjectURL(prepared.blob),
      media: prepared.media, conversation_id: conversationId, sender_id: me, content: mediaText(prepared.media), created_at: new Date().toISOString() }
    setMessages((prev) => [...prev, local])
    scrollDown(true)
    deliver(local)
  }
  function pickFiles(e) {
    const files = [...(e.target.files || [])].slice(0, 10)
    e.target.value = ''
    setAttach(false)
    files.forEach((file) => sendFile(file))
  }

  // drop files anywhere on the chat, or paste them into the box, like WhatsApp on a computer
  const [dropping, setDropping] = useState(false)
  const dragDepth = useRef(0)
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files')
  function onDragEnter(e) { if (!hasFiles(e)) return; e.preventDefault(); dragDepth.current += 1; setDropping(true) }
  function onDragOver(e) { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy' }
  function onDragLeave(e) { if (!hasFiles(e)) return; dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDropping(false) }
  function onDrop(e) {
    if (!hasFiles(e)) return
    e.preventDefault()
    dragDepth.current = 0
    setDropping(false)
    const files = [...(e.dataTransfer.files || [])]
    if (files.length > 10) toast('Up to 10 files at a time. Sending the first 10.')
    setAttach(false)
    files.slice(0, 10).forEach((file) => sendFile(file))
  }
  function onPaste(e) {
    const files = [...(e.clipboardData?.files || [])]
    // text copied from a document can carry a picture of itself: paste the words, not the picture
    if (!files.length || e.clipboardData.getData('text/plain').trim()) return
    e.preventDefault()
    files.slice(0, 10).forEach((file) => sendFile(file))
  }

  // voice notes: tap the mic, talk, then send or bin it
  const starting = useRef(false)
  async function startVoice() {
    if (starting.current || recorder.current) return // a second tap while the microphone opens
    starting.current = true
    try { await recordVoice() } finally { starting.current = false }
  }
  async function recordVoice() {
    const type = voiceFormat()
    if (type === null || !navigator.mediaDevices?.getUserMedia) { toast('This browser can’t record voice notes.'); return }
    let stream
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }) } catch { toast('Allow the microphone to record a voice note.'); return }
    let r
    try { r = new MediaRecorder(stream, type ? { mimeType: type } : undefined) } catch { stream.getTracks().forEach((tr) => tr.stop()); toast('This browser can’t record voice notes.'); return }
    const chunks = []
    r.ondataavailable = (ev) => { if (ev.data.size) chunks.push(ev.data) }
    r.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop())
      const secs = (Date.now() - r._started) / 1000
      if (r._send && secs >= 1) sendFile(new Blob(chunks, { type: r.mimeType || type || 'audio/webm' }), 'audio', { duration: secs })
    }
    r._started = Date.now()
    try { r.start() } catch { stream.getTracks().forEach((tr) => tr.stop()); toast('The microphone didn’t start. Try again.'); return }
    recorder.current = r
    setRecSecs(0)
    setRec({ started: r._started })
  }
  function stopVoice(send) {
    const r = recorder.current
    if (r && r.state !== 'inactive') { r._send = send; r.stop() }
    recorder.current = null
    setRec(null)
  }
  useEffect(() => {
    if (!rec) return undefined
    const tick = setInterval(() => {
      const s = (Date.now() - rec.started) / 1000
      setRecSecs(s)
      if (s >= 300) stopVoice(true) // five minutes at most
    }, 250)
    return () => clearInterval(tick)
  }, [rec])
  useEffect(() => () => { const r = recorder.current; if (r && r.state !== 'inactive') r.stop() }, [])

  function retry(m) {
    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, _failed: false } : x)))
    deliver(m)
  }

  function onInput(e) {
    setInput(e.target.value)
    e.target.style.height = 'auto'
    e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`
    clearTimeout(typingDebounce.current)
    typingDebounce.current = setTimeout(() => typingChannel.current?.send(), 300)
  }

  // which forms in this chat have been filled in
  const filledForms = new Set(messages.filter((m) => m.media?.type === 'form_reply' && m.media.form).map((m) => m.media.form))

  const status = (m) => (m._failed ? 'failed' : m._local ? 'sending' : otherRead && new Date(otherRead) >= new Date(m.created_at) ? 'seen' : 'sent')
  const name = other?.username || other?.full_name || (loaded ? 'Wanda user' : '')
  const isOnline = other && online.includes(other.id)

  return (
    <div className={`cv ${embedded ? 'cv--embedded' : 'cv--full'}`} onDragEnter={onDragEnter} onDragOver={onDragOver} onDragLeave={onDragLeave} onDrop={onDrop}>
      {dropping && <div className="cv-drop" aria-hidden="true"><span><ArrowUploadRegular />Drop to send<small>Photos, videos and documents</small></span></div>}
      {paying && business && <PayBusiness listing={business} signedIn onClose={() => setPaying(false)} />}
      {viewing && <PhotoViewer url={viewing} onClose={() => setViewing(null)} />}
      {building && <FormBuilder onClose={() => setBuilding(false)} onSend={(form) => { setBuilding(false); sendMedia(form) }} />}
      {filling && <FormFill form={filling} onClose={() => setFilling(null)} onSend={(reply) => { setFilling(null); sendMedia(reply) }} />}
      <header className="cv-head">
        {!embedded && <button className="cv-icon" onClick={() => goBack(navigate, '/messages')} aria-label="Back to messages"><ArrowLeftRegular /></button>}
        <Link to={other ? `/profile/${other.id}` : '#'} className="cv-who">
          <span className="cv-avatar">
            {isImageUrl(other?.avatar_url) ? <img src={img(other.avatar_url, 96)} alt="" /> : (name || '?').charAt(0).toUpperCase()}
            {isOnline && <i className="cv-online" />}
          </span>
          <span className="cv-who-text">
            <b>{name}{other?.role === 'admin' && <CheckmarkStarburstFilled className="cv-verified" aria-label="Wanda team" />}</b>
            <small>{typing ? 'typing…' : isOnline ? 'Online' : business ? business.name : ' '}</small>
          </span>
        </Link>
        {CALLS_ON && other?.id && other.id !== me && (
          <button className="cv-icon cv-call-btn" onClick={() => startVoiceCall({ conversationId, other })} aria-label={`Voice call ${name}`} title="Voice call"><CallRegular /></button>
        )}
      </header>

      {business && (
        <div className="cv-biz">
          <StoreMicrosoftRegular />
          <span><b>{business.name}</b><small>{business.listing_type === 'handyman' ? 'Artisan on Wanda' : 'Business on Wanda'}</small></span>
          <Link className="ui-btn" to={`/business/${business.id}`}>Visit</Link>
          {business.accepts_payments && <button className="ui-btn ui-btn--gold" onClick={() => setPaying(true)}><PaymentRegular /> Pay</button>}
        </div>
      )}

      <div className="cv-msgs" ref={listRef} onScroll={onListScroll} onLoadCapture={keepPinned}>
        {loaded && messages.length === 0 && (
          <div className="cv-empty">
            <b>Say hello to {name}</b>
            <span>Messages on Wanda stay with your orders and payments, so everything is in one place.</span>
          </div>
        )}
        {messages.map((m, i) => {
          const prev = messages[i - 1]
          const next = messages[i + 1]
          const mine = m.sender_id === me
          const newDay = !prev || !sameDay(prev.created_at, m.created_at)
          const tail = !next || next.sender_id !== m.sender_id || !sameDay(next.created_at, m.created_at)
          const media = mediaOf(m)
          const words = textOf(m)
          const bare = media?.type === 'sticker' && !words
          const own = media && ['image', 'video', 'audio', 'file', 'form', 'form_reply', 'call'].includes(media.type)
          const kindClass = own ? ` cv-bubble--${media.type}` : ''
          return (
            <div key={m.id}>
              {newDay && <div className="cv-day"><span>{dayLabel(m.created_at)}</span></div>}
              <div className={`cv-row ${mine ? 'cv-row--mine' : ''} ${tail ? 'cv-row--tail' : ''}`}>
                <div className={`cv-bubble ${mine ? 'cv-bubble--mine' : ''} ${m.is_official ? 'cv-bubble--official' : ''} ${media && !own ? 'cv-bubble--media' : ''} ${bare ? 'cv-bubble--bare' : ''}${kindClass}`}>
                  {m.is_official && <div className="cv-official">Wanda team</div>}
                  {media && !own && <MediaView media={media} max={media.type === 'sticker' ? 150 : 240} />}
                  {media?.type === 'call' && (
                    <span className={`cv-call ${media.status === 'ended' ? '' : 'cv-call--missed'}`}>
                      <span className="cv-call-ico">{media.status === 'ended' ? <CallRegular /> : <CallMissedRegular />}</span>
                      <b>{callWords(media, mine)}</b>
                      {CALLS_ON && !mine && other?.id && <button type="button" className="cv-call-back" onClick={() => startVoiceCall({ conversationId, other })}>Call back</button>}
                    </span>
                  )}
                  {media?.type === 'image' && <ChatPhoto media={media} localUrl={m._localUrl} onOpen={setViewing} />}
                  {media?.type === 'video' && <ChatVideo media={media} localUrl={m._localUrl} />}
                  {media?.type === 'audio' && <VoiceNote media={media} localUrl={m._localUrl} mine={mine} />}
                  {media?.type === 'file' && <ChatDocument media={media} localUrl={m._localUrl} />}
                  {media?.type === 'form' && <ChatForm media={media} mine={mine} filled={filledForms.has(m.id)} onFill={() => setFilling({ ...media, id: m.id })} />}
                  {media?.type === 'form_reply' && <ChatFormReply media={media} />}
                  {m._local && m._prepared && !m._media?.path && !m._failed && <span className="cv-uploading">Sending…</span>}
                  {words && <span className="cv-text">{words}</span>}
                  <span className="cv-meta">{timeOf(m.created_at)}{mine && <Ticks status={status(m)} />}</span>
                </div>
              </div>
              {m._failed && <button className="cv-failed" onClick={() => retry(m)}><ArrowClockwiseRegular /> Not sent · tap to retry</button>}
            </div>
          )
        })}
        {typing && <div className="cv-row"><div className="cv-bubble cv-typing"><i /><i /><i /></div></div>}
      </div>

      {showEmoji && (
        <div className="cv-emoji">
          {EMOJI.map((e) => <button key={e} onClick={() => { setInput((v) => v + e); inputRef.current?.focus() }}>{e}</button>)}
        </div>
      )}
      {attach && (
        <div className="cv-attach" role="menu">
          <button role="menuitem" onClick={() => galleryRef.current?.click()}><span className="cv-attach-ico"><ImageRegular /></span>Gallery</button>
          <button role="menuitem" onClick={() => cameraRef.current?.click()}><span className="cv-attach-ico"><CameraRegular /></span>Camera</button>
          <button role="menuitem" onClick={() => docRef.current?.click()}><span className="cv-attach-ico"><DocumentRegular /></span>Document</button>
          <button role="menuitem" onClick={() => { setAttach(false); setBuilding(true) }}><span className="cv-attach-ico"><FormRegular /></span>Form</button>
        </div>
      )}
      <input ref={galleryRef} type="file" accept="image/*,video/*" multiple hidden onChange={pickFiles} />
      <input ref={cameraRef} type="file" accept="image/*,video/*" capture="environment" hidden onChange={pickFiles} />
      <input ref={docRef} type="file" accept={DOC_ACCEPT} multiple hidden onChange={pickFiles} />
      {rec ? (
        <div className="cv-compose cv-compose--rec">
          <button className="cv-icon" onClick={() => stopVoice(false)} aria-label="Delete voice note"><DeleteRegular /></button>
          <span className="cv-rec"><i /> Recording · {durationText(recSecs)}</span>
          <button className="cv-send" onClick={() => stopVoice(true)} aria-label="Send voice note"><SendFilled /></button>
        </div>
      ) : (
        <div className="cv-compose">
          <button className={`cv-icon ${showEmoji ? 'on' : ''}`} onClick={() => { setAttach(false); setShowEmoji((v) => !v) }} aria-label="Emoji"><EmojiRegular /></button>
          <button className="cv-icon" onClick={() => { setShowEmoji(false); setAttach(false); setPicker(true) }} aria-label="GIFs and stickers"><StickerRegular /></button>
          <button className={`cv-icon ${attach ? 'on' : ''}`} onClick={() => { setShowEmoji(false); setAttach((v) => !v) }} aria-label="Attach a photo, video, document or form" aria-expanded={attach}><AttachRegular /></button>
          {picker && <MediaPicker onPick={sendMedia} onClose={() => setPicker(false)} />}
          <textarea ref={inputRef} rows={1} value={input} placeholder="Message" onChange={onInput} onPaste={onPaste}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
          {input.trim()
            ? <button className="cv-send" onClick={send} aria-label="Send"><SendFilled /></button>
            : <button className="cv-send" onClick={startVoice} aria-label="Record a voice note"><MicRegular /></button>}
        </div>
      )}
    </div>
  )
}
