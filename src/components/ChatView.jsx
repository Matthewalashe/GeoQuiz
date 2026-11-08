import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { ArrowLeftRegular, SendFilled, EmojiRegular, CheckmarkStarburstFilled, StoreMicrosoftRegular, PaymentRegular, ArrowClockwiseRegular, StickerRegular } from '@fluentui/react-icons'
import MediaPicker, { MediaView } from './MediaPicker.jsx'
import { mediaOf, textOf } from '../lib/media.js'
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
        const i = prev.findIndex((x) => x._local && x.sender_id === m.sender_id && x.content === m.content)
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
    const local = { id: `local-${Date.now()}`, _local: true, _media: media, media, conversation_id: conversationId, sender_id: me, content: media.type === 'gif' ? 'GIF' : 'Sticker', created_at: new Date().toISOString() }
    setMessages((prev) => [...prev, local])
    scrollDown(true)
    deliver(local)
  }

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

  const status = (m) => (m._failed ? 'failed' : m._local ? 'sending' : otherRead && new Date(otherRead) >= new Date(m.created_at) ? 'seen' : 'sent')
  const name = other?.username || other?.full_name || (loaded ? 'Wanda user' : '')
  const isOnline = other && online.includes(other.id)

  return (
    <div className={`cv ${embedded ? 'cv--embedded' : 'cv--full'}`}>
      {paying && business && <PayBusiness listing={business} signedIn onClose={() => setPaying(false)} />}
      <header className="cv-head">
        {!embedded && <button className="cv-icon" onClick={() => navigate('/messages')} aria-label="Back to messages"><ArrowLeftRegular /></button>}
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
          return (
            <div key={m.id}>
              {newDay && <div className="cv-day"><span>{dayLabel(m.created_at)}</span></div>}
              <div className={`cv-row ${mine ? 'cv-row--mine' : ''} ${tail ? 'cv-row--tail' : ''}`}>
                <div className={`cv-bubble ${mine ? 'cv-bubble--mine' : ''} ${m.is_official ? 'cv-bubble--official' : ''} ${media ? 'cv-bubble--media' : ''} ${bare ? 'cv-bubble--bare' : ''}`}>
                  {m.is_official && <div className="cv-official">Wanda team</div>}
                  {media && <MediaView media={media} max={media.type === 'sticker' ? 150 : 240} />}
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
      <div className="cv-compose">
        <button className={`cv-icon ${showEmoji ? 'on' : ''}`} onClick={() => setShowEmoji((v) => !v)} aria-label="Emoji"><EmojiRegular /></button>
        <button className="cv-icon" onClick={() => { setShowEmoji(false); setPicker(true) }} aria-label="GIFs and stickers"><StickerRegular /></button>
        {picker && <MediaPicker onPick={sendMedia} onClose={() => setPicker(false)} />}
        <textarea ref={inputRef} rows={1} value={input} placeholder="Message" onChange={onInput}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
        <button className="cv-send" onClick={send} disabled={!input.trim()} aria-label="Send"><SendFilled /></button>
      </div>
    </div>
  )
}
