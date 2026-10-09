import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import {
  getMessages, subscribeToMessages, sendMessage, markAsRead,
  createTypingChannel, getUserProfile, trackPresence,
  getOtherParticipantReadStatus, subscribeToReadReceipts
} from '../lib/messaging.js'
import { ArrowLeftRegular, SendRegular, CheckmarkStarburstFilled } from '@fluentui/react-icons'

// ─── Emoji Grid (curated popular set) ───
const EMOJI_CATEGORIES = [
 { label: '', emojis: ['','','','','','','','','','','','','','','','','','','','','','','','','','','','','',''] },
 { label: '', emojis: ['','','','','','','','','','','','','','','','','','','','','','','','','','','','','',''] },
 { label: '', emojis: ['','','','','','','','','','','','','','','','','','','','','','','','','','','','','',''] },
 { label: '', emojis: ['','','','','','','','','','','','','','','','','','','','','','','','','','','','','','🇳🇬'] },
]

export default function ChatView() {
  const { conversationId } = useParams()
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [messages, setMessages] = useState([])
  const [otherUser, setOtherUser] = useState(null)
  const [input, setInput] = useState('')
  const [isTyping, setIsTyping] = useState(false)
  const [onlineUsers, setOnlineUsers] = useState([])
  const [showEmoji, setShowEmoji] = useState(false)
  const [emojiCat, setEmojiCat] = useState(0)
  const [otherLastRead, setOtherLastRead] = useState(null)
  const [viewH, setViewH] = useState(window.innerHeight)
  
  const bottomRef = useRef(null)
  const typingTimeoutRef = useRef(null)
  const typingChannelRef = useRef(null)
  const typingDebounceRef = useRef(null)
  const inputRef = useRef(null)

  // ─── Keyboard-safe viewport height ───
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const onResize = () => setViewH(vv.height)
    vv.addEventListener('resize', onResize)
    return () => vv.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => setSession(s))
  }, [])

  const loadInitialData = useCallback(async () => {
    if (!session?.user?.id || !conversationId) return
    const { data: parts } = await supabase
      .from('conversation_participants')
      .select('user_id')
      .eq('conversation_id', conversationId)
      .neq('user_id', session.user.id)
    if (parts?.length > 0) {
      const profile = await getUserProfile(parts[0].user_id)
      setOtherUser(profile)
    }
    const msgs = await getMessages(conversationId)
    setMessages(msgs)
    markAsRead(conversationId, session.user.id)

    // Load initial read status
    const readAt = await getOtherParticipantReadStatus(conversationId, session.user.id)
    setOtherLastRead(readAt)

    setTimeout(() => { bottomRef.current?.scrollIntoView({ behavior: 'auto' }) }, 100)
  }, [conversationId, session])

  useEffect(() => { loadInitialData() }, [loadInitialData])

  // ─── Realtime subscriptions ───
  useEffect(() => {
    if (!session?.user?.id || !conversationId) return

    const msgSub = subscribeToMessages(conversationId, (newMsg) => {
      setMessages(prev => [...prev.filter(m => !m._pending), newMsg])
      markAsRead(conversationId, session.user.id)
      setTimeout(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, 100)
    })

    // Read receipts
    const readSub = subscribeToReadReceipts(conversationId, session.user.id, (lastReadAt) => {
      setOtherLastRead(lastReadAt)
    })

    const typingChan = createTypingChannel(conversationId, session.user.id)
    typingChannelRef.current = typingChan
    typingChan.onTyping((payload) => {
      if (payload.userId !== session.user.id) {
        setIsTyping(true)
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
        typingTimeoutRef.current = setTimeout(() => setIsTyping(false), 3000)
      }
    })

    const presence = trackPresence(session.user.id)
    presence.onSync((users) => setOnlineUsers(users))

    return () => {
      msgSub.unsubscribe()
      readSub.unsubscribe()
      typingChan.unsubscribe()
      presence.unsubscribe()
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
    }
  }, [conversationId, session])

  // ─── Send ───
  const handleSend = async () => {
    if (!input.trim() || !session?.user?.id) return
    const content = input.trim()
    setInput('')
    setShowEmoji(false)
    if (inputRef.current) inputRef.current.style.height = 'auto'

    const optimisticMsg = {
      id: 'temp-' + Date.now(),
      conversation_id: conversationId,
      sender_id: session.user.id,
      content,
      created_at: new Date().toISOString(),
      is_official: false,
      is_deleted: false,
      _pending: true
    }
    setMessages(prev => [...prev, optimisticMsg])
    setTimeout(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, 50)
    await sendMessage(conversationId, session.user.id, content)
  }

  const handleInput = (e) => {
    setInput(e.target.value)
    e.target.style.height = 'auto'
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px'
    if (typingDebounceRef.current) clearTimeout(typingDebounceRef.current)
    typingDebounceRef.current = setTimeout(() => { typingChannelRef.current?.send() }, 300)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend() }
  }

  const insertEmoji = (emoji) => {
    setInput(prev => prev + emoji)
    inputRef.current?.focus()
  }

  const formatTime = (dateStr) => new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  // ─── Tick status ───
  const getTickStatus = (msg) => {
 if (msg._pending) return 'sent' // grey — pending
 if (!otherLastRead) return 'delivered' // grey — in DB but not read
    return new Date(otherLastRead) >= new Date(msg.created_at) ? 'seen' : 'delivered'
  }

  const renderTick = (msg) => {
    const status = getTickStatus(msg)
 if (status === 'sent') return <span className="cv-tick cv-tick-sent"></span>
 if (status === 'delivered') return <span className="cv-tick cv-tick-delivered"></span>
 return <span className="cv-tick cv-tick-seen"></span>
  }

  // ─── Group messages by date ───
  const groupMessages = () => {
    const groups = []
    let currentDate = null
    messages.forEach(msg => {
      const msgDate = new Date(msg.created_at).toLocaleDateString()
      if (msgDate !== currentDate) {
        groups.push({ type: 'date', value: msgDate })
        currentDate = msgDate
      }
      groups.push({ type: 'message', value: msg })
    })
    return groups
  }

  const isOnline = otherUser && onlineUsers.includes(otherUser.id)
  const otherName = otherUser?.username || otherUser?.full_name || 'Loading...'
  const otherInitial = (otherName || '?')[0].toUpperCase()

  return (
    <div className="cv" style={{ height: viewH + 'px' }}>

      {/* ── Header (fixed) ── */}
      <div className="cv-head">
        <button className="cv-back" onClick={() => navigate('/messages')}>
          <ArrowLeftRegular fontSize={22} />
        </button>
        <Link to={otherUser ? `/profile/${otherUser.id}` : '#'} className="cv-user">
          <div className="cv-avatar-wrap">
            {otherUser?.avatar_url
              ? <img src={otherUser.avatar_url} alt="" className="cv-avatar" />
              : <div className="cv-avatar-letter">{otherInitial}</div>}
            {isOnline && <span className="cv-online" />}
          </div>
          <div className="cv-user-info">
            <span className="cv-name">
              {otherName}
              {otherUser?.role === 'admin' && <CheckmarkStarburstFilled style={{ color: '#0F1419', marginLeft: 4, fontSize: 14 }} />}
            </span>
            <span className="cv-status">
              {isTyping ? 'typing...' : isOnline ? 'online' : 'tap for info'}
            </span>
          </div>
        </Link>
      </div>

      {/* ── Messages (scrollable middle) ── */}
      <div className="cv-msgs">
        {messages.length === 0 && (
          <div className="cv-empty">
 <div style={{ fontSize: '2.5rem', marginBottom: 8 }}></div>
            <p>No messages yet. Say hello!</p>
          </div>
        )}
        {groupMessages().map((item, idx, arr) => {
          if (item.type === 'date') {
            let displayDate = item.value
            const today = new Date().toLocaleDateString()
            const yesterday = new Date(Date.now() - 86400000).toLocaleDateString()
            if (item.value === today) displayDate = 'Today'
            else if (item.value === yesterday) displayDate = 'Yesterday'
            return <div key={`date-${idx}`} className="cv-date"><span>{displayDate}</span></div>
          }
          const msg = item.value
          const isMine = msg.sender_id === session?.user?.id
          let isConsecutive = false
          if (idx > 0) {
            const prev = arr[idx - 1]
            if (prev.type === 'message' && prev.value.sender_id === msg.sender_id) isConsecutive = true
          }
          return (
            <div key={msg.id} className={`cv-row ${isMine ? 'cv-mine' : 'cv-theirs'} ${isConsecutive ? 'cv-consec' : ''}`}>
              <div className={`cv-bubble ${isMine ? 'cv-out' : 'cv-in'} ${msg.is_official ? 'cv-official' : ''}`}>
 {msg.is_official && <div className="cv-official-tag"> Official</div>}
                <span className="cv-text">{msg.content}</span>
                <span className="cv-meta">
                  {formatTime(msg.created_at)}
                  {isMine && renderTick(msg)}
                </span>
              </div>
            </div>
          )
        })}
        {isTyping && (
          <div className="cv-row cv-theirs">
            <div className="cv-bubble cv-in cv-typing">
              <span className="cv-dot" /><span className="cv-dot" /><span className="cv-dot" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* ── Emoji Picker ── */}
      {showEmoji && (
        <div className="cv-emoji-panel">
          <div className="cv-emoji-tabs">
            {EMOJI_CATEGORIES.map((cat, i) => (
              <button key={i} className={`cv-emoji-tab ${emojiCat === i ? 'active' : ''}`} onClick={() => setEmojiCat(i)}>{cat.label}</button>
            ))}
          </div>
          <div className="cv-emoji-grid">
            {EMOJI_CATEGORIES[emojiCat].emojis.map((em, i) => (
              <button key={i} className="cv-emoji-btn" onClick={() => insertEmoji(em)}>{em}</button>
            ))}
          </div>
        </div>
      )}

      {/* ── Input Bar (fixed bottom) ── */}
      <div className="cv-input-bar">
        <button className="cv-emoji-toggle" onClick={() => setShowEmoji(!showEmoji)} aria-label="Emoji">
 {showEmoji ? '' : ''}
        </button>
        <div className="cv-input-wrap">
          <textarea
            ref={inputRef}
            className="cv-input"
            value={input}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            placeholder="Message"
            rows={1}
          />
        </div>
        <button className="cv-send" onClick={handleSend} disabled={!input.trim()}>
          <SendRegular fontSize={20} />
        </button>
      </div>

      <style>{`
        /* ═══════════════════════════════════════
           ChatView — Wanda Design System
           ═══════════════════════════════════════ */
        .cv {
          display: flex;
          flex-direction: column;
          background: var(--bg, #0f1923);
          color: var(--text, #e8e6e3);
          font-family: var(--font-body, 'Inter', sans-serif);
          position: fixed;
          top: 0; left: 0; right: 0;
          overflow: hidden;
        }

        /* ── Header ── */
        .cv-head {
          display: flex;
          align-items: center;
          padding: 8px 12px;
          gap: 8px;
          background: rgba(15, 25, 35, 0.95);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border-bottom: 1px solid rgba(0,0,0,0.06);
          flex-shrink: 0;
          z-index: 10;
        }
        .cv-back {
          background: none; border: none;
          color: var(--text, #e8e6e3); cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          width: 36px; height: 36px; border-radius: 50%;
          transition: background 0.2s;
        }
        .cv-back:hover { background: rgba(0,0,0,0.06); }
        .cv-user {
          display: flex; align-items: center; gap: 10px;
          text-decoration: none; color: inherit; flex: 1; min-width: 0;
        }
        .cv-avatar-wrap {
          position: relative; flex-shrink: 0;
        }
        .cv-avatar, .cv-avatar-letter {
          width: 40px; height: 40px; border-radius: 50%;
          object-fit: cover;
        }
        .cv-avatar-letter {
          background: #0F1419, rgba(0,0,0,0.06));
          color: #0F1419;
          display: flex; align-items: center; justify-content: center;
          font-weight: 700; font-size: 1.1rem;
        }
        .cv-online {
          position: absolute; bottom: 0; right: 0;
          width: 10px; height: 10px; border-radius: 50%;
          background: #2ecc71;
          border: 2px solid var(--bg, #0f1923);
        }
        .cv-user-info { display: flex; flex-direction: column; min-width: 0; }
        .cv-name {
          font-weight: 600; font-size: 0.95rem;
          display: flex; align-items: center;
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .cv-status {
          font-size: 0.72rem;
          color: rgba(15,20,25,0.7);
        }

        /* ── Messages ── */
        .cv-msgs {
          flex: 1;
          overflow-y: auto;
          overflow-x: hidden;
          padding: 12px 14px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          background-image: url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%230F1419' fill-opacity='0.03'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E");
        }
        .cv-empty {
          flex: 1; display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          opacity: 0.5; text-align: center; padding: 40px;
        }
        .cv-date {
          text-align: center; margin: 12px 0 8px;
        }
        .cv-date span {
          background: rgba(0,0,0,0.06);
          color: rgba(255,255,255,0.6);
          font-size: 0.7rem; font-weight: 500;
          padding: 4px 14px; border-radius: 8px;
        }

        /* ── Bubbles ── */
        .cv-row { display: flex; margin-bottom: 1px; }
        .cv-mine { justify-content: flex-end; }
        .cv-theirs { justify-content: flex-start; }
        .cv-consec { margin-top: -1px; }
        .cv-bubble {
          max-width: 80%;
          padding: 8px 10px 4px;
          border-radius: 12px;
          font-size: 0.9rem;
          line-height: 1.4;
          position: relative;
          animation: cvBubbleIn 0.15s ease-out;
          word-wrap: break-word;
        }
        @keyframes cvBubbleIn { from { opacity: 0; transform: scale(0.95) translateY(4px); } to { opacity: 1; transform: none; } }
        .cv-out {
          background: #0F1419;
          color: #fff;
          border-bottom-right-radius: 4px;
        }
        .cv-in {
          background: rgba(255,255,255,0.08);
          color: var(--text, #e8e6e3);
          border-bottom-left-radius: 4px;
          border: 1px solid rgba(255,255,255,0.06);
        }
        .cv-official { border: 1px solid rgba(0,0,0,0.15); }
        .cv-official-tag {
          font-size: 0.65rem; font-weight: 600;
          color: #0F1419; margin-bottom: 4px;
        }
        .cv-text { white-space: pre-wrap; }
        .cv-meta {
          display: flex; align-items: center; justify-content: flex-end;
          gap: 3px; font-size: 0.6rem; opacity: 0.7;
          margin-top: 2px; float: right; margin-left: 8px;
          padding-top: 2px;
        }
        /* Ticks */
        .cv-tick { font-size: 0.7rem; margin-left: 2px; }
        .cv-tick-sent { color: rgba(255,255,255,0.5); }
        .cv-tick-delivered { color: rgba(255,255,255,0.7); }
        .cv-tick-seen { color: #0F1419; text-shadow: none; }

        /* Typing dots */
        .cv-typing { padding: 10px 16px !important; display: flex; gap: 4px; align-items: center; }
        .cv-dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: rgba(15,20,25,0.5);
          animation: cvDotPulse 1.4s infinite ease-in-out both;
        }
        .cv-dot:nth-child(2) { animation-delay: 0.16s; }
        .cv-dot:nth-child(3) { animation-delay: 0.32s; }
        @keyframes cvDotPulse { 0%,80%,100% { transform: scale(0.6); opacity: 0.4; } 40% { transform: scale(1); opacity: 1; } }

        /* ── Emoji Picker ── */
        .cv-emoji-panel {
          flex-shrink: 0;
          background: rgba(15, 25, 35, 0.98);
          border-top: 1px solid rgba(0,0,0,0.06);
          max-height: 220px;
          display: flex; flex-direction: column;
        }
        .cv-emoji-tabs {
          display: flex; gap: 2px;
          padding: 6px 8px;
          border-bottom: 1px solid rgba(255,255,255,0.06);
        }
        .cv-emoji-tab {
          background: none; border: none; cursor: pointer;
          font-size: 1.2rem; padding: 4px 8px; border-radius: 8px;
          transition: background 0.15s;
        }
        .cv-emoji-tab:hover, .cv-emoji-tab.active {
          background: rgba(0,0,0,0.06);
        }
        .cv-emoji-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(38px, 1fr));
          gap: 2px;
          padding: 8px;
          overflow-y: auto;
          flex: 1;
        }
        .cv-emoji-btn {
          background: none; border: none; cursor: pointer;
          font-size: 1.4rem; padding: 4px; border-radius: 8px;
          transition: all 0.1s;
        }
        .cv-emoji-btn:hover {
          background: rgba(0,0,0,0.06);
          transform: scale(1.2);
        }

        /* ── Input Bar ── */
        .cv-input-bar {
          display: flex;
          align-items: flex-end;
          gap: 8px;
          padding: 8px 12px;
          background: rgba(15, 25, 35, 0.95);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border-top: 1px solid rgba(0,0,0,0.06);
          flex-shrink: 0;
          z-index: 10;
        }
        .cv-emoji-toggle {
          background: none; border: none; cursor: pointer;
          font-size: 1.4rem; padding: 6px;
          flex-shrink: 0;
        }
        .cv-input-wrap {
          flex: 1;
          background: rgba(255,255,255,0.06);
          border: 1px solid rgba(0,0,0,0.06);
          border-radius: 20px;
          padding: 0 14px;
          display: flex; align-items: center;
          transition: border-color 0.2s;
        }
        .cv-input-wrap:focus-within {
          border-color: rgba(15,20,25,0.4);
        }
        .cv-input {
          flex: 1;
          background: transparent;
          border: none;
          color: var(--text, #e8e6e3);
          font-size: 0.9rem;
          outline: none;
          resize: none;
          max-height: 120px;
          padding: 10px 0;
          font-family: inherit;
          line-height: 1.4;
        }
        .cv-input::placeholder { color: rgba(255,255,255,0.3); }
        .cv-send {
          width: 40px; height: 40px;
          border-radius: 50%;
          border: none; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          flex-shrink: 0;
          background: #0F1419;
          color: #fff;
          transition: all 0.2s;
        }
        .cv-send:disabled { opacity: 0.3; cursor: default; }
        .cv-send:not(:disabled):hover {
          transform: scale(1.05);
          box-shadow: 0 2px 12px rgba(0,0,0,0.15);
        }
      `}</style>
    </div>
  )
}
