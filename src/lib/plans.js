/**
 * Business plans paid from the Naira wallet (see supabase/business-plans.sql): verified (₦5,000 a month,
 * badge and stats; brands pay too, first 30 days free) and billboard (₦10,000 a week). Listing a shop is free (since 2026-10-24: seeded places
 * were listed free, so charging owners who list themselves was unfair).
 */
import { supabase } from './supabase.js'
import { getServerBalance } from '../engine/coinEconomy.js'

export const FALLBACK_PRICES = {
  shop: { label: 'Shop on Wanda (1 year)', naira: 5000, period_days: 365 },
  verified: { label: 'Verified business (1 month)', naira: 5000, period_days: 30 },
  billboard: { label: 'Billboard in Wanda World (1 week)', naira: 10000, period_days: 7 },
  boost: { label: 'Boost in Explore (1 week)', naira: 3000, period_days: 7 },
  deal: { label: 'Deal on Wanda (1 week)', naira: 2000, period_days: 7 },
  event_premium: { label: 'Premium event', naira: 5000, period_days: 365 },
}

export async function getPrices() {
  if (!supabase) return FALLBACK_PRICES
  const { data, error } = await supabase.from('wanda_prices').select('key, label, naira, period_days')
  if (error || !data?.length) return FALLBACK_PRICES
  return Object.fromEntries(data.map((p) => [p.key, p]))
}

/** Where a listing stands: waiting for review, or live (listing is free, so an approved shop never expires). */
export function shopStatus(l) {
  return !l || l.status !== 'approved' ? { state: 'review' } : { state: 'live' }
}

export const isLive = (l) => shopStatus(l).state === 'live'
export const isVerified = (l) => !!l?.verified_until && new Date(l.verified_until) > new Date()
/** Shown first in Explore, marked "Sponsored". */
export const isBoosted = (l) => !!l?.boost_until && new Date(l.boost_until) > new Date()
/** A paid deal that's running, with its text. */
export const dealActive = (l) => !!l?.deal?.title && !!l?.deal_until && new Date(l.deal_until) > new Date()

/** Boost (p_trial: the free first week) or run a deal, paid from the wallet. Same results as buyService. */
export async function buyExtra(listingId, service, weeks = 1, trial = false) {
  const { data, error } = await supabase.rpc('buy_extra', { p_listing: listingId, p_service: service, p_weeks: weeks, p_trial: trial })
  if (error) throw new Error(/function/i.test(error.message) ? 'Boosts and deals are not switched on yet.' : error.message)
  if (data?.success && !trial) getServerBalance()
  return data
}

/** A customer's personal code for a shop's deal: { success, code, title } or { success: false, reason }. */
export async function claimDeal(listingId) {
  const { data, error } = await supabase.rpc('claim_deal', { p_listing: listingId })
  if (error) throw new Error(error.message)
  return data
}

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
