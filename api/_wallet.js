// Shared server helpers for Naira wallet top-ups (files starting with "_" are not routes).
// Env (Vercel project settings): FLW_SECRET_KEY plus the Supabase keys in _supabase.js.
import { supabaseConfigured, serviceRpc } from './_supabase.js'
import { paymentsConfigured, verifyTransaction } from './_payments.js'
export { userFromToken } from './_supabase.js'
export { verifyTransaction }

export const MIN_TOPUP = 100       // ₦
export const MAX_TOPUP = 200000    // ₦

export function configured() {
  return supabaseConfigured() && paymentsConfigured()
}

/** Top-up references carry the whole user id: wt_<uuid>_<time>. */
export const TOPUP_REF = /^wt_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})_[a-z0-9]{4,20}$/i
export const topupOwner = (reference) => TOPUP_REF.exec(String(reference || ''))?.[1]?.toLowerCase() || null

/** Credit the wallet once per reference (idempotent in the database). */
export function creditTopup(userId, naira, reference, channel) {
  return serviceRpc('wallet_topup', { p_user_id: userId, p_amount: naira, p_reference: reference, p_channel: channel || null })
}

/** A successful NGN charge in whole Naira that belongs to `userId`, or a reason it isn't. */
export function checkCharge(tx, userId) {
  if (!tx) return 'Transaction not found'
  if (tx.status !== 'success') return `Payment ${tx.status || 'not completed'}`
  if (tx.currency !== 'NGN') return 'Unsupported currency'
  const owner = topupOwner(tx.reference)
  if (!owner || (userId && owner !== userId.toLowerCase())) return 'This payment belongs to another account'
  const naira = Math.floor(Number(tx.amount) / 100)
  if (!(naira >= MIN_TOPUP && naira <= MAX_TOPUP)) return 'Amount out of range'
  return null
}
