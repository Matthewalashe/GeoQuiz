import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChatRegular, CheckmarkRegular, ReceiptRegular, WalletRegular } from '@fluentui/react-icons'
import { supabase } from '../../lib/supabase.js'
import { getBalance, getNaira, getServerBalance } from '../../engine/coinEconomy.js'
import { openTopUp } from '../../lib/topup.js'
import { getOrders, setOrderStatus } from '../../lib/payments.js'
import { getOrCreateConversation } from '../../lib/messaging.js'
import { Coins } from '../Coins.jsx'
import { EmptyState, Segmented } from '../ui/index.jsx'
import './money.css'

const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`
const when = (d) => new Date(d).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const STATUS = { paid: 'Paid', fulfilled: 'Completed', failed: 'Failed', cancelled: 'Cancelled', pending: 'Awaiting payment' }

/** Wanda Coins (game money) and Naira (real money), with recent activity from the server ledgers. */
export function WalletSection({ session }) {
  const [coins, setCoins] = useState(getBalance())
  const [nairaBal, setNairaBal] = useState(getNaira())
  const [activity, setActivity] = useState(null)

  useEffect(() => {
    let live = true
    const sync = () => { if (live) { setCoins(getBalance()); setNairaBal(getNaira()) } }
    getServerBalance().then(sync)
    window.addEventListener('wanda:wallet-changed', sync)
    ;(async () => {
      const uid = session?.user?.id
      if (!supabase || !uid) return
      const [n, c] = await Promise.all([
        supabase.from('naira_transactions').select('id, amount, kind, description, created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(20),
        supabase.from('coin_transactions').select('id, amount, type, description, source, created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(20),
      ])
      if (!live) return
      const rows = [
        ...(n.data || []).map((r) => ({ id: `n${r.id}`, money: 'naira', amount: r.amount, label: r.description || r.kind, at: r.created_at })),
        ...(c.data || []).map((r) => ({ id: `c${r.id}`, money: 'coins', amount: r.amount, label: r.description || r.source, at: r.created_at })),
      ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 25)
      setActivity(rows)
    })()
    return () => { live = false; window.removeEventListener('wanda:wallet-changed', sync) }
  }, [session])

  return (
    <div className="mo">
      <div className="mo-cards">
        <div className="mo-card mo-card--coins">
          <small>Wanda Coins · for play</small>
          <b><Coins n={coins} /></b>
          <p>Earned in games and Wanda World. Spend them on hints, rides and outfits.</p>
          <button className="ui-btn ui-btn--gold" onClick={() => openTopUp('coins')}>Buy coins</button>
        </div>
        <div className="mo-card">
          <small>Naira · real money</small>
          <b>{naira(nairaBal)}</b>
          <p>For coins, ads, billboards and your shop on Wanda. Added with Flutterwave.</p>
          <button className="ui-btn ui-btn--primary" onClick={() => openTopUp('naira')}>Add money</button>
        </div>
      </div>
      <p className="mo-note">Paying a business doesn't use this wallet, it goes through Flutterwave straight to them, and you'll find the receipt under Orders.</p>

      <h3 className="mo-h">Recent activity</h3>
      {!activity ? <div className="mo-skel" /> : activity.length === 0 ? (
        <EmptyState icon={<WalletRegular />} title="No activity yet">Play a game or add money and it will show up here.</EmptyState>
      ) : (
        <ul className="mo-list">
          {activity.map((r) => (
            <li key={r.id}>
              <span><b>{r.label}</b><small>{when(r.at)}</small></span>
              <span className={r.amount >= 0 ? 'mo-in' : 'mo-out'}>
                {r.money === 'naira' ? `${r.amount >= 0 ? '+' : '−'}${naira(Math.abs(r.amount))}` : <Coins n={Math.abs(r.amount)} sign={r.amount >= 0 ? '+' : '−'} />}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Things you paid for, and (for business owners) orders customers paid you for. */
export function OrdersSection({ session }) {
  const navigate = useNavigate()
  const [role, setRole] = useState('buyer')
  const [orders, setOrders] = useState(null)
  const [busy, setBusy] = useState(null)

  useEffect(() => {
    let live = true
    getOrders(role).then((o) => { if (live) setOrders(o) })
    return () => { live = false }
  }, [role])

  async function fulfil(o) {
    setBusy(o.id)
    try {
      await setOrderStatus(o.id, 'fulfilled')
      setOrders((list) => list.map((x) => (x.id === o.id ? { ...x, status: 'fulfilled' } : x)))
    } catch (e) { window.alert(e.message) }
    setBusy(null)
  }

  async function message(o) {
    const other = role === 'owner' ? o.buyer_id : o.owner_id
    setBusy(`m${o.id}`)
    const { conversation } = await getOrCreateConversation(session.user.id, other)
    setBusy(null)
    if (conversation) navigate(`/messages/${conversation.id}`)
  }

  return (
    <div className="mo">
      <Segmented value={role} onChange={(r) => { setOrders(null); setRole(r) }} label="Orders" options={[['buyer', 'Purchases'], ['owner', 'Sales']]} />
      {!orders ? <div className="mo-skel" /> : orders.length === 0 ? (
        role === 'buyer'
          ? <EmptyState icon={<ReceiptRegular />} title="No purchases yet" action={<Link className="ui-btn ui-btn--primary" to="/explore">Find a business</Link>}>When you pay a business on Wanda, your receipt lands here.</EmptyState>
          : <EmptyState icon={<ReceiptRegular />} title="No sales yet">Turn on “Get paid on Wanda” from your business page and customers can pay you by card, transfer or USSD.</EmptyState>
      ) : (
        <ul className="mo-orders">
          {orders.map((o) => (
            <li key={o.id} className="mo-order">
              <div className="mo-order-top">
                <span>
                  <b>{role === 'owner' ? 'Order from a customer' : o.business_listings?.name || 'Business'}</b>
                  <small>{when(o.paid_at || o.created_at)} · Ref {o.reference.slice(-8)}</small>
                </span>
                <span className="mo-amount">{naira(o.amount)}</span>
              </div>
              {(o.items?.length > 0 || o.note) && (
                <p className="mo-order-detail">
                  {o.items?.map((i) => `${i.qty}× ${i.name}`).join(', ')}{o.items?.length && o.note ? ' · ' : ''}{o.note && `“${o.note}”`}
                </p>
              )}
              <div className="mo-order-foot">
                <span className={`mo-status mo-status--${o.status}`}>{STATUS[o.status] || o.status}</span>
                {role === 'owner' && <small>You receive {naira(o.amount - o.commission)} after Wanda's fee</small>}
                <span className="mo-order-actions">
                  <button className="ui-btn" onClick={() => message(o)} disabled={busy === `m${o.id}`}><ChatRegular /> Message</button>
                  {role === 'owner' && o.status === 'paid' && (
                    <button className="ui-btn ui-btn--primary" onClick={() => fulfil(o)} disabled={busy === o.id}><CheckmarkRegular /> Mark completed</button>
                  )}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
