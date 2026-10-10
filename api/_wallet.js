// Shared server helpers for Naira wallet top-ups (files starting with "_" are not routes).
// Env (Vercel project settings): PAYSTACK_SECRET_KEY plus the Supabase keys in _supabase.js.
import { supabaseConfigured, serviceRpc } from './_supabase.js'
export { userFromToken } from './_supabase.js'

export const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY || ''

export const MIN_TOPUP = 100       // ₦
export const MAX_TOPUP = 200000    // ₦

export function configured() {
  return supabaseConfigured() && !!PAYSTACK_SECRET
}

/** Ask Paystack about a transaction; never trust the browser's word for it. */
export async function verifyTransaction(reference) {
  const r = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${PAYSTACK_SECRET}` },
  })
  const j = await r.json().catch(() => null)
  if (!r.ok || !j?.status) return null
  return j.data
}

/** Credit the wallet once per reference (idempotent in the database). */
export function creditTopup(userId, naira, reference, channel) {
  return serviceRpc('wallet_topup', { p_user_id: userId, p_amount: naira, p_reference: reference, p_channel: channel || null })
}

/** A successful NGN charge in whole Naira that belongs to `userId`, or a reason it isn't. */
export function checkCharge(tx, userId) {
  if (!tx) return 'Transaction not found'
  if (tx.status !== 'success') return `Payment ${tx.status || 'not completed'}`
  if (tx.currency !== 'NGN') return 'Unsupported currency'
  const owner = tx.metadata?.user_id
  if (userId && owner !== userId) return 'This payment belongs to another account'
  const naira = Math.floor(Number(tx.amount) / 100)
  if (!(naira >= MIN_TOPUP && naira <= MAX_TOPUP)) return 'Amount out of range'
  return null
}
