/**
 * Paying businesses with real money. Flutterwave settles straight to the business's bank
 * (a subaccount), Wanda keeps a commission and never holds the money. See api/business-payments.js.
 */
import { supabase } from './supabase.js'
import { openCheckout } from './flutterwave.js'

const API = '/api/business-payments'

async function token() {
  const { data } = (await supabase?.auth.getSession()) || { data: {} }
  return data?.session?.access_token || null
}

async function call(action, body) {
  const t = await token()
  if (!t && body) throw new Error('Please sign in first')
  const r = await fetch(`${API}?action=${action}`, body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify(body) }
    : undefined)
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Something went wrong')
  return j
}

export const getBanks = () => call('banks').then((j) => j.banks)
export const resolveAccount = (bankCode, accountNumber) => call('resolve', { bank_code: bankCode, account_number: accountNumber })
export const connectPayouts = (listingId, bankCode, accountNumber) => call('connect', { listing_id: listingId, bank_code: bankCode, account_number: accountNumber })
/**
 * Verify a brand by its registration number or the owner's ID (see api/business-payments.js verify_brand).
 * Resolves { approved, reason, registered_name }; anything not confirmed goes to the Wanda team.
 */
export const verifyBrand = (listingId, b) => call('verify_brand', {
  listing_id: listingId, method: b.method,
  ...(b.method === 'identity' ? { id_type: b.idType, id_number: b.idNumber } : { reg_type: b.cacType, reg_number: b.cacNumber }),
})

/** The owner's payout details for a listing (bank name, last 4 digits), or null. */
export async function getPayout(listingId) {
  if (!supabase) return null
  const { data } = await supabase.from('business_payouts').select('bank_name, account_last4, account_name, percentage_charge').eq('listing_id', listingId).maybeSingle()
  return data
}

/**
 * Pay a business. Opens the checkout and resolves with the confirmed order once our server has
 * verified the charge; rejects with { cancelled: true } if the buyer closes the checkout.
 */
export async function payBusiness({ listingId, amount, items, note }) {
  const { checkout, reference } = await call('checkout', { listing_id: listingId, amount, items, note })
  await openCheckout(checkout)
  const { order } = await call('confirm', { reference })
  return order
}

/** Orders the signed-in user bought, or received as a business owner. */
export async function getOrders(role = 'buyer') {
  if (!supabase) return []
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) return []
  const { data } = await supabase.from('business_orders')
    .select('id, reference, listing_id, amount, commission, items, note, status, paid_at, created_at, buyer_id, owner_id, business_listings(name)')
    .eq(role === 'owner' ? 'owner_id' : 'buyer_id', session.user.id)
    .neq('status', 'pending')
    .order('created_at', { ascending: false }).limit(100)
  return data || []
}

export async function setOrderStatus(orderId, status) {
  const { data, error } = await supabase.rpc('order_set_status', { p_order: orderId, p_status: status })
  if (error) throw new Error(error.message)
  if (!data?.success) throw new Error('That order can no longer be changed')
  return data
}
