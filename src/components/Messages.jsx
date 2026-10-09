import { useState, useEffect, useCallback } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { getConversations, subscribeToInbox } from '../lib/messaging.js'
import { ArrowLeftRegular, CheckmarkStarburstFilled, ChatRegular } from '@fluentui/react-icons'

function timeAgo(dateStr) {
  if (!dateStr) return ''
  const now = Date.now(), d = new Date(dateStr).getTime()
  const diff = Math.floor((now - d) / 1000)
  if (diff < 60) return 'Just now'
  if (diff < 3600) return `${Math.floor(diff/60)}m ago`
  if (diff < 86400) return `${Math.floor(diff/3600)}h ago`
  if (diff < 172800) return 'Yesterday'
  return new Date(dateStr).toLocaleDateString()
}

function Avatar({ user, size = 44 }) {
  if (user?.avatar_url && user.avatar_url.startsWith('http')) {
    return <img src={user.avatar_url} alt="" className="msg-avatar-img" style={{ width: size, height: size }} />
  }
  const letter = (user?.username || user?.full_name || '?')[0].toUpperCase()
  const colors = ['#0F1419', '#536471', '#1d9bf0', '#0D9488', '#8B5CF6', '#0ea5e9']
  const bg = colors[letter.charCodeAt(0) % colors.length]
  return (
    <div className="msg-avatar-letter" style={{ width: size, height: size, background: bg }}>
      {letter}
    </div>
  )
}

export default function Messages() {
  const navigate = useNavigate()
  const [session, setSession] = useState(null)
  const [conversations, setConversations] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s)
    })
  }, [])

  const loadConversations = useCallback(async () => {
    if (!session?.user?.id) return
    const data = await getConversations(session.user.id)
    setConversations(data)
    setLoading(false)
  }, [session])

  useEffect(() => {
    loadConversations()
  }, [loadConversations])

  useEffect(() => {
    if (!session?.user?.id) return
    const inboxSub = subscribeToInbox(session.user.id, () => {
      loadConversations()
    })
    return () => { inboxSub.unsubscribe() }
  }, [session, loadConversations])

  if (!session) {
    return (
      <div className="msg-empty">
        <p className="msg-empty-text">Please log in to view messages.</p>
        <Link to="/auth" className="btn btn-primary" style={{ marginTop: '1rem' }}>Sign In</Link>
      </div>
    )
  }

  return (
    <div className="msg-page">
      {/* Header */}
      <div className="msg-header">
        <button className="msg-back" onClick={() => navigate(-1)}>
          <ArrowLeftRegular fontSize={22} />
        </button>
        <h1>Messages</h1>
      </div>

      {/* Conversation List */}
      <div className="msg-list">
        {loading ? (
          <div className="msg-loading">
            <div className="msg-spinner" />
          </div>
        ) : conversations.length === 0 ? (
          <div className="msg-empty">
            <div className="msg-empty-icon"><ChatRegular fontSize={48} /></div>
            <h3 style={{ fontFamily: 'var(--font-head)', marginBottom: '0.5rem' }}>No messages yet</h3>
            <p className="msg-empty-text">
              Visit a shop or user profile to start a conversation
            </p>
          </div>
        ) : (
          conversations.map(conv => {
            const other = conv.otherUser
            const isOfficial = conv.lastMessage?.is_official || other?.role === 'admin'
            
            return (
              <div
                key={conv.id}
                className={`msg-row ${conv.unreadCount > 0 ? 'msg-unread-row' : ''}`}
                onClick={() => navigate(`/messages/${conv.id}`)}
              >
                <div className="msg-avatar-wrap">
                  <Avatar user={other} />
                </div>
                <div className="msg-body">
                  <div className="msg-name-row">
                    <span className="msg-name" style={{ fontWeight: conv.unreadCount > 0 ? 700 : 600 }}>
                      {other?.username || other?.full_name || 'Unknown'}
                      {isOfficial && <CheckmarkStarburstFilled className="msg-official-badge" />}
                    </span>
                    <span className="msg-time">
                      {timeAgo(conv.lastMessage?.created_at)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="msg-preview" style={{ fontWeight: conv.unreadCount > 0 ? 600 : 400 }}>
                      {conv.lastMessage?.content
                        ? (conv.lastMessage.content.length > 50 ? conv.lastMessage.content.slice(0, 50) + '...' : conv.lastMessage.content)
                        : 'No messages yet'}
                    </span>
                    {conv.unreadCount > 0 && (
                      <span className="msg-unread">{conv.unreadCount}</span>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
