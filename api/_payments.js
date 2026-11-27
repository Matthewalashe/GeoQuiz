// Flutterwave helpers for every real-money payment (files starting with "_" are not routes).
// Env: FLW_SECRET_KEY, FLW_SECRET_HASH (webhook check), WANDA_COMMISSION_PERCENT (Wanda's share of each sale, default 5).
// Transactions come back in one shape (see normalize), so the rest of the app doesn't depend on the provider.
import { serviceRest, serviceRpc } from './_supabase.js'

const SECRET = process.env.FLW_SECRET_KEY || ''
export const COMMISSION_PERCENT = Math.min(50, Math.max(0, Number(process.env.WANDA_COMMISSION_PERCENT ?? 5)))
export const ORDER_MIN = 100           // ₦
export const ORDER_MAX = 5000000       // ₦

export const paymentsConfigured = () => !!SECRET

/** Call the Flutterwave API; returns `data` or throws with Flutterwave's message. */
export async function flw(path, { method = 'GET', body } = {}) {
  const r = await fetch(`https://api.flutterwave.com/v3${path}`, {
    method,
    headers: { Authorization: `Bearer ${SECRET}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const j = await r.json().catch(() => null)
  if (!r.ok || j?.status !== 'success') {
    throw Object.assign(new Error(j?.message || `Payment step failed (${r.status})`), { status: r.status >= 500 ? 502 : 400 })
  }
  return j.data
}

/**
 * A Flutterwave transaction as the app expects it: status 'success' | 'failed' | other,
 * amount in kobo, reference = our tx_ref, channel = how they paid, metadata = what we sent.
 */
export function normalize(d) {
  if (!d) return null
  const status = d.status === 'successful' ? 'success' : d.status === 'failed' || d.status === 'cancelled' ? 'failed' : d.status
  return {
    id: d.id, reference: d.tx_ref, status, amount: Math.round(Number(d.amount) * 100), currency: d.currency,
    channel: d.payment_type || null, metadata: d.meta || {}, email: d.customer?.email || null,
  }
}

/** Ask Flutterwave about a payment by our reference; never trust the browser's word for it. Null if unknown. */
export async function verifyTransaction(reference) {
  try { return normalize(await flw(`/transactions/verify_by_reference?tx_ref=${encodeURIComponent(reference)}`)) } catch { return null }
}

/**
 * What the app needs to open Flutterwave's checkout inside Wanda (no redirect). The amount here is
 * only shown to the payer; the server checks what was actually paid before confirming anything.
 */
export function checkoutFor({ reference, amount, email, name, phone, subaccount, meta, title }) {
  return {
    tx_ref: reference, amount, currency: 'NGN', payment_options: 'card,banktransfer,ussd',
    customer: { email, ...(name ? { name } : {}), ...(phone ? { phone_number: phone } : {}) },
    ...(subaccount ? { subaccounts: [{ id: subaccount }] } : {}),
    meta: meta || {},
    customizations: { title: title || 'Wanda', logo: 'https://visitnaija.online/icon-192.png' },
  }
}

// ── Banks and accounts (business and event payouts) ──
let bankCache = null
const digits = (s, n) => String(s || '').replace(/\D/g, '').slice(0, n)

// the banks most people use, shown first (Flutterwave lists 700+ banks and payment companies)
const POPULAR = { '044': 'Access Bank', '058': 'GTBank', '057': 'Zenith Bank', '033': 'UBA', '011': 'First Bank', '214': 'FCMB', '070': 'Fidelity Bank', '232': 'Sterling Bank', '035': 'Wema Bank', '076': 'Polaris Bank', '221': 'Stanbic IBTC', '032': 'Union Bank', '050': 'Ecobank', '082': 'Keystone Bank', '101': 'Providus Bank', '100004': 'Opay', '100033': 'PalmPay', '090267': 'Kuda', '090405': 'Moniepoint' }

/** Nigerian banks for payout forms, popular ones first (cached for a day). */
export async function banks() {
  if (bankCache && Date.now() - bankCache.at < 864e5) return bankCache.list
  const data = await flw('/banks/NG')
  const seen = new Set()
  const all = data.filter((b) => b.code && !seen.has(String(b.code)) && seen.add(String(b.code)))
    .map((b) => ({ name: POPULAR[b.code] || String(b.name).trim(), code: String(b.code), ...(POPULAR[b.code] ? { popular: true } : {}) }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const list = [...all.filter((b) => b.popular), ...all.filter((b) => !b.popular)]
  bankCache = { at: Date.now(), list }
  return list
}

/** The account holder's name, so the owner can confirm it before connecting. */
export async function resolveAccount(bankCode, accountNumber) {
  const acct = digits(accountNumber, 10)
  if (acct.length !== 10 || !/^[A-Za-z0-9]{2,12}$/.test(String(bankCode))) throw Object.assign(new Error('Enter a 10-digit account number and pick the bank'), { status: 400 })
  const data = await flw('/accounts/resolve', { method: 'POST', body: { account_number: acct, account_bank: String(bankCode) } })
    .catch(() => { throw Object.assign(new Error('We could not find that account. Check the number and the bank.'), { status: 400 }) })
  return { account_number: acct, account_name: data.account_name }
}

/** The phone number on a Wanda profile (a private column, read with the service key). */
export async function profilePhone(userId) {
  const [p] = await serviceRest(`profiles?id=eq.${userId}&select=phone`).catch(() => [])
  return p?.phone || null
}

/**
 * The payee's Flutterwave subaccount: each sale settles straight to their bank and Wanda keeps
 * COMMISSION_PERCENT. Reuses the subaccount Flutterwave already has for the same bank account.
 * Returns its code (RS_…).
 */
export async function upsertSubaccount({ bankCode, accountNumber, name, email, phone }) {
  const mobile = digits(phone, 15) || digits(process.env.WANDA_SUPPORT_PHONE, 15)
  if (!mobile) throw Object.assign(new Error('Add your phone number to your Wanda profile first. We need it to set up your payouts.'), { status: 400 })
  const body = {
    account_bank: String(bankCode), account_number: accountNumber, business_name: name.slice(0, 100), business_email: email,
    business_mobile: mobile, country: 'NG', split_type: 'percentage', split_value: COMMISSION_PERCENT / 100,
  }
  try {
    return (await flw('/subaccounts', { method: 'POST', body })).subaccount_id
  } catch (e) {
    if (!/exist/i.test(e.message)) throw e
    // this bank account is already a subaccount: use it, with today's commission
    const list = await flw(`/subaccounts?account_bank=${encodeURIComponent(bankCode)}&account_number=${accountNumber}`)
    const sub = (Array.isArray(list) ? list : []).find((s) => s.account_number === accountNumber)
    if (!sub) throw e
    await flw(`/subaccounts/${sub.id}`, { method: 'PUT', body: { business_name: body.business_name, business_email: email, split_type: 'percentage', split_value: body.split_value } }).catch(() => null)
    return sub.subaccount_id
  }
}

/** Ticket payment confirmed by Flutterwave (verify or webhook). Idempotent. */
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

/** Confirm a booking paid on Flutterwave (idempotent). */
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

/** Add a trip payment to what the member has paid, after Flutterwave confirms it (idempotent). */
export async function markTripPaid(tx) {
  if (!tx?.reference) throw new Error('No reference')
  if (tx.status !== 'success' || tx.currency !== 'NGN') {
    if (tx.status === 'failed' || tx.status === 'abandoned') await serviceRpc('trip_mark_failed', { p_reference: tx.reference }).catch(() => null)
    throw new Error(`Payment ${tx.status || 'not completed'}`)
  }
  const r = await serviceRpc('trip_mark_paid', { p_reference: tx.reference, p_amount: Math.round(tx.amount / 100), p_channel: tx.channel || null })
  if (!r?.success) throw new Error(r?.reason === 'amount_mismatch' ? 'The amount paid does not match the trip payment' : 'Trip payment not found')
  return r
}

const notify = (userId, n) => serviceRest('notifications', { method: 'POST', body: { user_id: userId, icon: '', ...n } }).catch(() => null)

/**
 * Mark an order paid after Flutterwave confirms the charge. Idempotent: a second call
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
