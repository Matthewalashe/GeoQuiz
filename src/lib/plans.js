/**
 * Business plans paid from the Naira wallet (see supabase/business-plans.sql):
 * shop (₦10,000 a year), verified (₦10,000 a month, unlocks stats), billboard (₦20,000 a week).
 */
import { supabase } from './supabase.js'
import { getServerBalance } from '../engine/coinEconomy.js'

export const FALLBACK_PRICES = {
  shop: { label: 'Shop on Wanda (1 year)', naira: 10000, period_days: 365 },
  verified: { label: 'Verified business (1 month)', naira: 10000, period_days: 30 },
  billboard: { label: 'Billboard in Wanda World (1 week)', naira: 20000, period_days: 7 },
}

export async function getPrices() {
  if (!supabase) return FALLBACK_PRICES
  const { data, error } = await supabase.from('wanda_prices').select('key, label, naira, period_days')
  if (error || !data?.length) return FALLBACK_PRICES
  return Object.fromEntries(data.map((p) => [p.key, p]))
}

const later = (a, b) => (!a ? b : !b ? a : new Date(a) > new Date(b) ? a : b)

/**
 * Where a listing stands. Before business-plans.sql is applied the fields don't exist yet,
 * so the listing counts as live (nothing disappears early).
 */
export function shopStatus(l) {
  if (!l || l.status !== 'approved') return { state: 'review' }
  if (!('shop_paid_until' in l) && !('grace_until' in l)) return { state: 'live', until: null, legacy: true }
  const until = later(l.shop_paid_until, l.grace_until)
  if (!until || new Date(until) <= new Date()) return { state: 'expired', until }
  const free = !l.shop_paid_until || (l.grace_until && new Date(l.grace_until) > new Date(l.shop_paid_until))
  return { state: free ? 'grace' : 'live', until }
}

export const isLive = (l) => ['live', 'grace'].includes(shopStatus(l).state)
export const isVerified = (l) => !!l?.verified_until && new Date(l.verified_until) > new Date()

/**
 * Pay for a plan from the wallet. Resolves { success, until } or
 * { success: false, reason: 'insufficient_naira', needed, naira }.
 */
export async function buyService(listingId, service, periods = 1, ad = null) {
  const { data, error } = await supabase.rpc('buy_service', { p_listing: listingId, p_service: service, p_periods: periods, p_ad: ad })
  if (error) throw new Error(/function/i.test(error.message) ? 'Plans are not switched on yet.' : error.message)
  if (data?.success) getServerBalance() // refresh the wallet shown around the app
  return data
}

export async function setAutoRenew(listingId, service, on) {
  const { error } = await supabase.rpc('set_auto_renew', { p_listing: listingId, p_service: service, p_on: on })
  if (error) throw new Error(error.message)
}

export async function getStats(listingId, days = 30) {
  const { data, error } = await supabase.rpc('business_stats', { p_listing: listingId, p_days: days })
  if (error) throw new Error(error.message)
  return data
}

export const fmtDate = (d) => new Date(d).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
export const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG')}`
