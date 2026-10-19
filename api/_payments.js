// Paystack helpers for paying businesses (files starting with "_" are not routes).
// Env: PAYSTACK_SECRET_KEY, WANDA_COMMISSION_PERCENT (Wanda's share of each order, default 5).
import { serviceRest, serviceRpc } from './_supabase.js'

const SECRET = process.env.PAYSTACK_SECRET_KEY || ''
export const COMMISSION_PERCENT = Math.min(50, Math.max(0, Number(process.env.WANDA_COMMISSION_PERCENT ?? 5)))
export const ORDER_MIN = 100           // ₦
export const ORDER_MAX = 5000000       // ₦

export const paystackConfigured = () => !!SECRET

/** Call the Paystack API; returns `data` or throws with Paystack's message. */
export async function paystack(path, { method = 'GET', body } = {}) {
  const r = await fetch(`https://api.paystack.co${path}`, {
    method,
    headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const j = await r.json().catch(() => null)
  if (!r.ok || !j?.status) throw new Error(j?.message || `Paystack ${path.split('?')[0]} failed (${r.status})`)
  return j.data
}

// ── Banks and accounts (business and event payouts) ──
let bankCache = null
const digits = (s, n) => String(s || '').replace(/\D/g, '').slice(0, n)

/** Nigerian banks for payout forms (cached for a day). */
export async function banks() {
  if (bankCache && Date.now() - bankCache.at < 864e5) return bankCache.list
  const data = await paystack('/bank?country=nigeria&perPage=200&use_cursor=false')
  const list = data.filter((b) => b.active && !b.is_deleted).map((b) => ({ name: b.name, code: b.code })).sort((a, b) => a.name.localeCompare(b.name))
  bankCache = { at: Date.now(), list }
  return list
}

/** The account holder's name, so the owner can confirm it before connecting. */
export async function resolveAccount(bankCode, accountNumber) {
  const acct = digits(accountNumber, 10)
  if (acct.length !== 10 || !/^\d{3,6}$/.test(String(bankCode))) throw Object.assign(new Error('Enter a 10-digit account number and pick the bank'), { status: 400 })
  const data = await paystack(`/bank/resolve?account_number=${acct}&bank_code=${encodeURIComponent(bankCode)}`)
  return { account_number: acct, account_name: data.account_name }
}

/** Ticket payment confirmed by Paystack (verify or webhook). Idempotent. */
export async function markTicketPaid(tx) {
  if (!tx?.reference) throw new Error('No reference')
  if (tx.status !== 'success' || tx.currency !== 'NGN') {
    if (tx.status === 'failed' || tx.status === 'abandoned') await serviceRpc('event_mark_failed', { p_reference: tx.reference }).catch(() => null)
    throw new Error(`Payment ${tx.status || 'not completed'}`)
  }
  const r = await serviceRpc('event_mark_paid', { p_reference: tx.reference, p_amount: Math.round(tx.amount / 100), p_channel: tx.channel || null })
  if (!r?.success) throw new Error(r?.reason === 'amount_mismatch' ? 'The amount paid does not match the ticket' : 'Ticket not found')
  return r
}

/** Confirm a booking paid on Paystack (idempotent). */
export async function markBookingPaid(tx) {
  if (!tx?.reference) throw new Error('No reference')
  if (tx.status !== 'success' || tx.currency !== 'NGN') {
    if (tx.status === 'failed' || tx.status === 'abandoned') await serviceRpc('booking_mark_failed', { p_reference: tx.reference }).catch(() => null)
    throw new Error(`Payment ${tx.status || 'not completed'}`)
  }
  const r = await serviceRpc('booking_mark_paid', { p_reference: tx.reference, p_amount: Math.round(tx.amount / 100) })
  if (!r?.success) throw new Error(r?.reason === 'amount_mismatch' ? 'The amount paid does not match the booking' : 'Booking not found')
  return r
}

const notify = (userId, n) => serviceRest('notifications', { method: 'POST', body: { user_id: userId, icon: '', ...n } }).catch(() => null)

/**
 * Mark an order paid after Paystack confirms the charge. Idempotent: a second call
 * (verify + webhook) changes nothing. Returns the order row.
 */
export async function markOrderPaid(tx) {
  const ref = tx?.reference
  if (!ref) throw new Error('No reference')
  const [order] = await serviceRest(`business_orders?reference=eq.${encodeURIComponent(ref)}&select=*`)
  if (!order) throw new Error('Order not found')
  if (order.status !== 'pending') return order
  if (tx.status !== 'success' || tx.currency !== 'NGN' || Math.round(tx.amount / 100) !== order.amount) {
    if (tx.status === 'failed' || tx.status === 'abandoned') {
      await serviceRest(`business_orders?id=eq.${order.id}`, { method: 'PATCH', body: { status: 'failed', updated_at: new Date().toISOString() } })
    }
    throw new Error(`Payment ${tx.status || 'not completed'}`)
  }
  const [paid] = await serviceRest(`business_orders?id=eq.${order.id}&status=eq.pending`, {
    method: 'PATCH',
    body: { status: 'paid', paid_at: new Date().toISOString(), channel: tx.channel || null, updated_at: new Date().toISOString() },
  })
  if (paid) {
    const naira = `₦${order.amount.toLocaleString('en-NG')}`
    await Promise.all([
      notify(order.owner_id, { type: 'order', title: `New paid order · ${naira}`, body: order.note ? `"${order.note.slice(0, 120)}"` : 'Open your orders to see the details.', link: '/dashboard?tab=orders' }),
      notify(order.buyer_id, { type: 'payment', title: `Payment confirmed · ${naira}`, body: 'The business has been notified. Message them on Wanda for any questions.', link: '/dashboard?tab=orders' }),
    ])
  }
  return paid || order
}
