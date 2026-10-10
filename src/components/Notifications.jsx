import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  CheckmarkCircleRegular, DismissRegular, AlertRegular, ReceiptRegular, PaymentRegular, ChatRegular, FireRegular,
  TrophyRegular, StoreMicrosoftRegular, GiftRegular, PeopleRegular, InfoRegular, AlertOnRegular,
  HeartRegular, CommentRegular, TicketDiagonalRegular, CheckmarkStarburstRegular,
} from '@fluentui/react-icons'
import { getNotifications, markRead, markAllRead, deleteNotification, requestPushPermission, pushSupported } from '../lib/push.js'
import { PageHeader, EmptyState, SignInPrompt } from './ui/index.jsx'
import './notifications.css'

const ICON = {
  order: <ReceiptRegular />, payment: <PaymentRegular />, message: <ChatRegular />, streak: <FireRegular />,
  level_up: <TrophyRegular />, achievement: <TrophyRegular />, daily_reward: <GiftRegular />, deal: <GiftRegular />,
  listing: <StoreMicrosoftRegular />, listing_approved: <StoreMicrosoftRegular />, new_listing: <StoreMicrosoftRegular />,
  business_update: <StoreMicrosoftRegular />, community: <PeopleRegular />, challenge: <TrophyRegular />,
  like: <HeartRegular />, comment: <CommentRegular />, rsvp: <TicketDiagonalRegular />, billing: <ReceiptRegular />, brand: <CheckmarkStarburstRegular />,
}
// money-related notifications get the gold highlight
const GOLD = new Set(['order', 'payment', 'daily_reward', 'level_up'])

function ago(d) {
  const s = Math.floor((Date.now() - new Date(d)) / 1000)
  if (s < 60) return 'now'
  if (s < 3600) return `${Math.floor(s / 60)}m`
  if (s < 86400) return `${Math.floor(s / 3600)}h`
  if (s < 604800) return `${Math.floor(s / 86400)}d`
  return new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })
}

function groupOf(d) {
  const day = new Date(d); day.setHours(0, 0, 0, 0)
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const diff = (today - day) / 864e5
  return diff <= 0 ? 'Today' : diff <= 1 ? 'Yesterday' : diff < 7 ? 'This week' : 'Earlier'
}

export default function Notifications({ session }) {
  const navigate = useNavigate()
  const [items, setItems] = useState(null)
  const [push, setPush] = useState(() => (pushSupported() ? Notification.permission : null))

  useEffect(() => {
    if (!session) return
    let live = true
    getNotifications(100).then((d) => { if (live) setItems(d || []) }).catch(() => { if (live) setItems([]) })
    return () => { live = false }
  }, [session])

  if (!session) {
    return <SignInPrompt title="Stay in the loop" redirect="/notifications">Orders, payments, messages and rewards, everything that needs you shows up here.</SignInPrompt>
  }

  const unread = (items || []).filter((n) => !n.read).length

  async function open(n) {
    if (!n.read) {
      markRead(n.id)
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, read: true } : x)))
    }
    if (n.link) navigate(n.link)
  }

  async function remove(e, id) {
    e.stopPropagation()
    setItems((list) => list.filter((n) => n.id !== id))
    deleteNotification(id)
  }

  async function readAll() {
    setItems((list) => list.map((n) => ({ ...n, read: true })))
    markAllRead(session.user.id)
  }

  // label the first notification of each day group
  const heads = (items || []).map((n, i, arr) => { const g = groupOf(n.created_at); return i === 0 || groupOf(arr[i - 1].created_at) !== g ? g : null })
  return (
    <section className="nt">
      <PageHeader title="Notifications" subtitle={unread ? `${unread} unread` : null}
        actions={unread > 0 && <button className="ui-btn" onClick={readAll}><CheckmarkCircleRegular /> Mark all read</button>} />

      {push === 'default' && (
        <button className="nt-push" onClick={async () => setPush(await requestPushPermission())}>
          <AlertOnRegular />
          <span><b>Turn on notifications</b><small>Know the moment an order is paid or a message arrives.</small></span>
          <span className="ui-btn ui-btn--primary">Turn on</span>
        </button>
      )}

      {!items ? (
        <div className="nt-list" aria-busy="true">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="nt-item nt-skel"><span className="nt-icon" /><span><i /><i /></span></div>)}</div>
      ) : items.length === 0 ? (
        <EmptyState icon={<AlertRegular />} title="You're all caught up" action={<Link className="ui-btn ui-btn--primary" to="/explore">Explore Lagos</Link>}>
          New orders, payments, messages and rewards will appear here.
        </EmptyState>
      ) : (
        <div className="nt-list">
          {items.map((n, i) => {
            const head = heads[i]
            return (
              <div key={n.id}>
                {head && <div className="nt-group">{head}</div>}
                <div role="button" tabIndex={0} className={`nt-item ${n.read ? '' : 'nt-item--unread'}`} onClick={() => open(n)} onKeyDown={(e) => { if (e.key === 'Enter') open(n) }}>
                  <span className={`nt-icon ${GOLD.has(n.type) ? 'nt-icon--gold' : ''}`}>{ICON[n.type] || <InfoRegular />}</span>
                  <span className="nt-text">
                    <b>{n.title}</b>
                    {n.body && <small>{n.body}</small>}
                  </span>
                  <span className="nt-side">
                    <small>{ago(n.created_at)}</small>
                    {!n.read && <i className="nt-dot" aria-label="Unread" />}
                  </span>
                  <button className="nt-x" onClick={(e) => remove(e, n.id)} aria-label="Delete notification"><DismissRegular /></button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
