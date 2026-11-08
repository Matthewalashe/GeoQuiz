import { useState, useEffect, useCallback, } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { ComposeRegular, CheckmarkStarburstFilled, DismissRegular, ChatRegular } from '@fluentui/react-icons'
import { getConversations, subscribeToInbox, getOrCreateConversation } from '../lib/messaging.js'
import UserPicker from './UserPicker.jsx'
import { SignInPrompt, EmptyState } from './ui/index.jsx'
import ChatView from './ChatView.jsx'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import './explore.css'
import './WalletSheet.css'
import './messages.css'
import { mediaOf, textOf } from '../lib/media.js'

function ago(d) {
  if (!d) return ''
  const s = (Date.now() - new Date(d)) / 1000
  if (s < 60) return 'now'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  if (s < 604800) return `${Math.floor(s / 86400)}d`
  return new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
}

const WIDE = '(min-width: 900px)'
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia(WIDE).matches)
  useEffect(() => {
    const mq = window.matchMedia(WIDE)
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return wide
}

function Avatar({ user, size = 48 }) {
  const name = user?.username || user?.full_name || '?'
  return (
    <span className="ms-avatar" style={{ width: size, height: size }}>
      {isImageUrl(user?.avatar_url) ? <img src={img(user.avatar_url, 96)} alt="" loading="lazy" /> : name.charAt(0).toUpperCase()}
    </span>
  )
}

/** Start a conversation with anyone on Wanda. */
function NewMessage({ me, onClose }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(null)

  async function start(user) {
    setBusy(user.id)
    const { conversation } = await getOrCreateConversation(me, user.id)
    setBusy(null)
    if (conversation) { onClose(); navigate(`/messages/${conversation.id}`) }
  }

  return (
    <div className="wt-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="wt-sheet ms-new" role="dialog" aria-modal="true" aria-label="New message">
        <header>
          <h2>New message</h2>
          <button className="wt-x" onClick={onClose} aria-label="Close"><DismissRegular /></button>
        </header>
        <div className="ms-results">
          <UserPicker inline autoFocus me={me} placeholder="Search by name or @username" onPick={(u) => { if (!busy) start(u) }} />
          {busy && <p className="ms-hint">Opening…</p>}
        </div>
      </div>
    </div>
  )
}

/**
 * Wanda messages. Phones: the inbox, or one chat full screen. Wider screens: inbox and chat
 * side by side. Messaging on Wanda comes before WhatsApp so orders, payments and chats live together.
 */
export default function Messages({ session }) {
  const { conversationId } = useParams()
  const navigate = useNavigate()
  const me = session?.user?.id
  const [convs, setConvs] = useState(null)
  const [composing, setComposing] = useState(false)
  const wide = useWide()

  const load = useCallback(() => {
    if (!me) return
    getConversations(me).then(setConvs).catch(() => setConvs([]))
  }, [me])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!me) return
    const sub = subscribeToInbox(me, load)
    // a chat you just read stops showing as unread here
    window.addEventListener('wanda:messages-read', load)
    return () => { sub.unsubscribe(); window.removeEventListener('wanda:messages-read', load) }
  }, [me, load])

  if (!session) {
    return (
      <SignInPrompt title="Your messages live here" redirect="/messages">
        Chat with businesses, artisans and friends on Wanda, orders and payments stay in the same place.
      </SignInPrompt>
    )
  }

  const inbox = (
    <aside className="ms-inbox">
      <header className="ms-head">
        <h1>Messages</h1>
        <button className="cv-icon" onClick={() => setComposing(true)} aria-label="New message" title="New message"><ComposeRegular /></button>
      </header>
      {!convs ? (
        <div className="ms-list" aria-busy="true">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="ms-row ms-skel"><span className="ms-avatar" /><span><i /><i /></span></div>)}</div>
      ) : convs.length === 0 ? (
        <EmptyState icon={<ChatRegular />} title="No messages yet" action={
          <div className="ui-row">
            <button className="ui-btn ui-btn--primary" onClick={() => setComposing(true)}>New message</button>
            <Link className="ui-btn" to="/explore">Find a business</Link>
          </div>
        }>
          Message any business or artisan from their page, or start a chat with a friend.
        </EmptyState>
      ) : (
        <div className="ms-list">
          {convs.map((c) => {
            const u = c.otherUser
            const unread = c.unreadCount > 0
            const mine = c.lastMessage?.sender_id === me
            return (
              <button key={c.id} className={`ms-row ${unread ? 'ms-row--unread' : ''} ${c.id === conversationId ? 'on' : ''}`} onClick={() => navigate(`/messages/${c.id}`)}>
                <Avatar user={u} />
                <span className="ms-row-text">
                  <span className="ms-row-top">
                    <b>{u?.username || u?.full_name || 'Wanda user'}{u?.role === 'admin' &&<CheckmarkStarburstFilled className="cv-verified" />}</b>
                    <small>{ago(c.lastMessage?.created_at || c.updated_at)}</small>
                  </span>
                  <span className="ms-row-bottom">
                    <span className="ms-preview">{c.lastMessage ? `${mine ? 'You: ' : ''}${mediaOf(c.lastMessage) ? (textOf(c.lastMessage) || (mediaOf(c.lastMessage).type === 'gif' ? 'GIF' : 'Sticker')) : c.lastMessage.content}` : 'Say hello'}</span>
                    {unread && <span className="ms-badge">{c.unreadCount > 9 ? '9+' : c.unreadCount}</span>}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )}
    </aside>
  )

  // phones: one chat takes the whole screen
  if (!wide && conversationId) return <ChatView key={conversationId} conversationId={conversationId} session={session} />

  return (
    <div className="ms">
      {composing && <NewMessage me={me} onClose={() => setComposing(false)} />}
      {inbox}
      <section className="ms-pane">
        {conversationId
          ? <ChatView key={conversationId} conversationId={conversationId} session={session} embedded />
          : <EmptyState icon={<ChatRegular />} title="Select a message" action={<button className="ui-btn ui-btn--primary" onClick={() => setComposing(true)}>New message</button>}>
              Choose a conversation, or start a new one with a business, artisan or friend.
            </EmptyState>}
      </section>
    </div>
  )
}
