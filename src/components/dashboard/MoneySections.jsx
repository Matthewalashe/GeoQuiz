import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChatRegular, CheckmarkRegular, ReceiptRegular, WalletRegular, GiftRegular, ShareRegular } from '@fluentui/react-icons'
import { shareLink, toast } from '../../lib/share.js'
import { supabase } from '../../lib/supabase.js'
import { getNaira, getServerBalance } from '../../engine/coinEconomy.js'
import { openTopUp } from '../../lib/topup.js'
import { getOrders, setOrderStatus } from '../../lib/payments.js'
import { getOrCreateConversation } from '../../lib/messaging.js'
import { EmptyState, Segmented } from '../ui/index.jsx'
import './money.css'

const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`
const when = (d) => new Date(d).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const STATUS = { paid: 'Paid', fulfilled: 'Completed', failed: 'Failed', cancelled: 'Cancelled', pending: 'Awaiting payment' }

/** The inaugural members' gift: bring 10 friends who use Wanda, then take the gift to your bank. */
function GiftChallenge({ onChanged }) {
  const [g, setG] = useState(undefined)
  const [form, setForm] = useState({ bank: '', account: '', name: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const load = () => supabase?.rpc('my_gift_challenge').then(({ data, error }) => setG(error ? null : data || null), () => setG(null))
  useEffect(() => { load() }, [])
  if (!g) return null
  const done = Math.min(g.active, g.needed)
  const url = `${window.location.origin}/i/${g.code}`
  async function ask(e) {
    e.preventDefault()
    setBusy(true); setErr('')
    const { data, error } = await supabase.rpc('request_gift_withdrawal', { p_bank: form.bank, p_account: form.account, p_name: form.name })
    setBusy(false)
    if (error || !data?.success) { setErr(error?.message || data?.reason || 'That didn’t work. Try again.'); return }
    toast('Request sent')
    load(); onChanged?.()
  }
  const status = g.request?.status
  return (
    <div className="mo-card mo-gift">
      <small><GiftRegular /> Inaugural member gift</small>
      <b>{naira(g.gift)}</b>
      {status === 'pending' ? <p>{naira(g.request.naira)} is on its way to your bank. We’ll let you know once it’s sent.</p>
        : status === 'paid' ? <p>{naira(g.request.naira)} was sent to your bank.</p>
          : g.active >= g.needed ? (
              g.available > 0 ? (
                <form className="mo-gift-form" onSubmit={ask}>
                  {status === 'rejected' && <p className="mo-gift-err">Your last request wasn’t approved{g.request.note ? `: ${g.request.note}` : ''}. Check your details and try again.</p>}
                  <p>Challenge done. Withdraw {naira(g.available)} to your bank.</p>
                  <input required placeholder="Bank" value={form.bank} onChange={(e) => setForm({ ...form, bank: e.target.value })} aria-label="Bank" />
                  <input required inputMode="numeric" maxLength={10} placeholder="Account number" value={form.account} onChange={(e) => setForm({ ...form, account: e.target.value.replace(/\D/g, '') })} aria-label="Account number" />
                  <input required placeholder="Name on the account" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} aria-label="Name on the account" />
                  {err && <p className="mo-gift-err">{err}</p>}
                  <button className="ui-btn ui-btn--gold" disabled={busy}>{busy ? 'Sending…' : 'Withdraw'}</button>
                </form>
              ) : <p>Your gift has been used on Wanda.</p>
            ) : (
              <>
                <p>Invite {g.needed} friends who use Wanda to withdraw it to your bank.</p>
                <div className="mo-gift-bar" aria-label={`${done} of ${g.needed} friends`}>{Array.from({ length: g.needed }).map((_, i) => <i key={i} className={i < done ? 'on' : ''} />)}</div>
                <span className="mo-gift-count">{done} of {g.needed} friends{g.joined > g.active ? ` · ${g.joined - g.active} joined, not active yet` : ''}</span>
                <button type="button" className="ui-btn ui-btn--gold" onClick={() => shareLink({ title: 'Join me on Wanda', text: 'Discover places, events and games across Nigeria on Wanda.', url })}><ShareRegular /> Share your invite link</button>
              </>
            )}
    </div>
  )
}

/** Your Naira balance, with recent activity from the server ledger. */
export function WalletSection({ session }) {
  const [nairaBal, setNairaBal] = useState(getNaira())
  const [activity, setActivity] = useState(null)

  useEffect(() => {
    let live = true
    const sync = () => { if (live) setNairaBal(getNaira()) }
    getServerBalance().then(sync)
    window.addEventListener('wanda:wallet-changed', sync)
    ;(async () => {
      const uid = session?.user?.id
      if (!supabase || !uid) return
      const n = await supabase.from('naira_transactions').select('id, amount, kind, description, created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(25)
      if (!live) return
      setActivity((n.data || []).map((r) => ({ id: `n${r.id}`, amount: r.amount, label: r.description || r.kind, at: r.created_at })))
    })()
    return () => { live = false; window.removeEventListener('wanda:wallet-changed', sync) }
  }, [session])

  return (
    <div className="mo">
      <div className="mo-cards">
        <div className="mo-card">
          <small>Naira</small>
          <b>{naira(nairaBal)}</b>
          <button className="ui-btn ui-btn--primary" onClick={() => openTopUp()}>Add money</button>
        </div>
        <GiftChallenge onChanged={() => getServerBalance()} />
      </div>

      <h3 className="mo-h">Recent activity</h3>
      {!activity ? <div className="mo-skel" /> : activity.length === 0 ? (
        <EmptyState icon={<WalletRegular />} title="No activity yet" />
      ) : (
        <ul className="mo-list">
          {activity.map((r) => (
            <li key={r.id}>
              <span><b>{r.label}</b><small>{when(r.at)}</small></span>
              <span className={r.amount >= 0 ? 'mo-in' : 'mo-out'}>
                {`${r.amount >= 0 ? '+' : '−'}${naira(Math.abs(r.amount))}`}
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
                    <button className="ui-btn ui-btn--soft" onClick={() => fulfil(o)} disabled={busy === o.id}><CheckmarkRegular /> Mark completed</button>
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
