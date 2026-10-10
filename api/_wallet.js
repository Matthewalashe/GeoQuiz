// Shared server helpers for Naira wallet top-ups (files starting with "_" are not routes).
// Env (Vercel project settings): PAYSTACK_SECRET_KEY, SUPABASE_SERVICE_ROLE_KEY,
// SUPABASE_URL (or VITE_SUPABASE_URL), SUPABASE_ANON_KEY (or VITE_SUPABASE_ANON_KEY).

export const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ''
const ANON = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || ''
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
export const PAYSTACK_SECRET = process.env.PAYSTACK_SECRET_KEY || ''

export const MIN_TOPUP = 100       // ₦
export const MAX_TOPUP = 200000    // ₦

export function configured() {
  return !!(SUPABASE_URL && ANON && SERVICE && PAYSTACK_SECRET)
}

/** The signed-in Supabase user behind a bearer token, or null. */
export async function userFromToken(token) {
  if (!token) return null
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: ANON, Authorization: `Bearer ${token}` } })
  if (!r.ok) return null
  const u = await r.json()
  return u?.id ? u : null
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
export async function creditTopup(userId, naira, reference, channel) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/wallet_topup`, {
    method: 'POST',
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_user_id: userId, p_amount: naira, p_reference: reference, p_channel: channel || null }),
  })
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(j?.message || `credit failed (${r.status})`)
  return j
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
