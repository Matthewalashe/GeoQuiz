/**
 * Paying businesses with real money. Paystack settles straight to the business's bank
 * (a subaccount), Wanda keeps a commission and never holds the money. See api/business-payments.js.
 */
import { supabase } from './supabase.js'
import { loadPaystack } from './paystack.js'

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

/** The owner's payout details for a listing (bank name, last 4 digits), or null. */
export async function getPayout(listingId) {
  if (!supabase) return null
  const { data } = await supabase.from('business_payouts').select('bank_name, account_last4, account_name, percentage_charge').eq('listing_id', listingId).maybeSingle()
  return data
}

/**
 * Pay a business. Opens Paystack and resolves with the confirmed order once our server has
 * verified the charge; rejects with { cancelled: true } if the buyer closes the checkout.
 */
export async function payBusiness({ listingId, amount, items, note }) {
  const { access_code, reference } = await call('checkout', { listing_id: listingId, amount, items, note })
  const PaystackPop = await loadPaystack()
  await new Promise((resolve, reject) => {
    new PaystackPop().resumeTransaction(access_code, {
      onSuccess: resolve,
      onCancel: () => reject(Object.assign(new Error('Payment cancelled'), { cancelled: true })),
      onError: (e) => reject(new Error(e?.message || 'Payment could not start')),
    })
  })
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
