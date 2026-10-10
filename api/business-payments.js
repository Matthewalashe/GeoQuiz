// /api/business-payments?action=…  — paying businesses through Paystack, straight to their bank.
//   GET  banks                                    → Nigerian banks for the payout form
//   POST resolve  { bank_code, account_number }   → the account name (owner confirms it)
//   POST connect  { listing_id, bank_code, account_number } → creates/updates the Paystack subaccount
//   POST checkout { listing_id, amount, items?, note? }      → order + Paystack access code
//   POST confirm  { reference }                   → verifies with Paystack and marks the order paid
// All POSTs need Authorization: Bearer <Supabase access token>.
import { supabaseConfigured, userFromToken, serviceRest } from './_supabase.js'
import { paystack, paystackConfigured, markOrderPaid, COMMISSION_PERCENT, ORDER_MIN, ORDER_MAX } from './_payments.js'

let bankCache = null

const bad = (res, code, error) => res.status(code).json({ error })
const digits = (s, n) => String(s || '').replace(/\D/g, '').slice(0, n)

async function banks() {
  if (bankCache && Date.now() - bankCache.at < 864e5) return bankCache.list
  const data = await paystack('/bank?country=nigeria&perPage=200&use_cursor=false')
  const list = data.filter((b) => b.active && !b.is_deleted).map((b) => ({ name: b.name, code: b.code })).sort((a, b) => a.name.localeCompare(b.name))
  bankCache = { at: Date.now(), list }
  return list
}

async function resolveAccount(bankCode, accountNumber) {
  const acct = digits(accountNumber, 10)
  if (acct.length !== 10 || !/^\d{3,6}$/.test(String(bankCode))) throw Object.assign(new Error('Enter a 10-digit account number and pick the bank'), { status: 400 })
  const data = await paystack(`/bank/resolve?account_number=${acct}&bank_code=${encodeURIComponent(bankCode)}`)
  return { account_number: acct, account_name: data.account_name }
}

export default async function handler(req, res) {
  if (!supabaseConfigured() || !paystackConfigured()) return bad(res, 503, 'Payments are not switched on yet')
  const action = String(req.query?.action || '')
  try {
    if (req.method === 'GET' && action === 'banks') {
      res.setHeader('Cache-Control', 'public, max-age=86400')
      return res.status(200).json({ banks: await banks() })
    }
    if (req.method !== 'POST') return bad(res, 405, 'Method not allowed')

    const user = await userFromToken((req.headers.authorization || '').replace(/^Bearer\s+/i, ''))
    if (!user) return bad(res, 401, 'Please sign in again')
    const body = req.body || {}

    if (action === 'resolve') {
      return res.status(200).json(await resolveAccount(body.bank_code, body.account_number))
    }

    if (action === 'connect') {
      const [listing] = await serviceRest(`business_listings?id=eq.${encodeURIComponent(body.listing_id)}&select=id,name,submitted_by,status`)
      if (!listing || listing.submitted_by !== user.id) return bad(res, 403, 'Only the owner of this business can set up payments')
      const { account_number, account_name } = await resolveAccount(body.bank_code, body.account_number)
      const bank = (await banks()).find((b) => b.code === String(body.bank_code))
      const [existing] = await serviceRest(`business_payouts?listing_id=eq.${listing.id}&select=subaccount_code`)
      const payload = { business_name: listing.name.slice(0, 100), settlement_bank: String(body.bank_code), account_number, percentage_charge: COMMISSION_PERCENT, primary_contact_email: user.email }
      const sub = existing
        ? await paystack(`/subaccount/${existing.subaccount_code}`, { method: 'PUT', body: payload })
        : await paystack('/subaccount', { method: 'POST', body: payload })
      await serviceRest('business_payouts', {
        method: 'POST',
        body: {
          listing_id: listing.id, owner_id: user.id, bank_code: String(body.bank_code), bank_name: bank?.name || null,
          account_last4: account_number.slice(-4), account_name, subaccount_code: sub.subaccount_code || existing.subaccount_code,
          percentage_charge: COMMISSION_PERCENT, updated_at: new Date().toISOString(),
        },
      })
      await serviceRest(`business_listings?id=eq.${listing.id}`, { method: 'PATCH', body: { accepts_payments: true } })
      return res.status(200).json({ ok: true, account_name, bank_name: bank?.name, account_last4: account_number.slice(-4), commission: COMMISSION_PERCENT })
    }

    if (action === 'checkout') {
      const amount = Math.round(Number(body.amount))
      if (!(amount >= ORDER_MIN && amount <= ORDER_MAX)) return bad(res, 400, `Enter an amount between ₦${ORDER_MIN} and ₦${ORDER_MAX.toLocaleString('en-NG')}`)
      const [listing] = await serviceRest(`business_listings?id=eq.${encodeURIComponent(body.listing_id)}&select=id,name,submitted_by,accepts_payments`)
      if (!listing?.accepts_payments) return bad(res, 400, 'This business does not take payments on Wanda yet')
      if (listing.submitted_by === user.id) return bad(res, 400, "You can't pay your own business")
      const [payout] = await serviceRest(`business_payouts?listing_id=eq.${listing.id}&select=subaccount_code`)
      if (!payout) return bad(res, 400, 'This business does not take payments on Wanda yet')
      const items = Array.isArray(body.items)
        ? body.items.slice(0, 30).map((i) => ({ name: String(i.name || '').slice(0, 80), price: Math.max(0, Math.round(Number(i.price) || 0)), qty: Math.max(1, Math.min(99, Math.round(Number(i.qty) || 1))) }))
        : null
      const reference = `wo_${listing.id.slice(0, 8)}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
      const [order] = await serviceRest('business_orders', {
        method: 'POST',
        body: {
          reference, listing_id: listing.id, owner_id: listing.submitted_by, buyer_id: user.id, amount,
          commission: Math.round((amount * COMMISSION_PERCENT) / 100), items, note: body.note ? String(body.note).slice(0, 500) : null,
        },
      })
      const tx = await paystack('/transaction/initialize', {
        method: 'POST',
        body: {
          email: user.email, amount: amount * 100, currency: 'NGN', reference,
          subaccount: payout.subaccount_code, bearer: 'subaccount',
          metadata: { purpose: 'order', order_id: order.id, listing_id: listing.id, user_id: user.id },
        },
      })
      return res.status(200).json({ access_code: tx.access_code, reference, order_id: order.id })
    }

    if (action === 'confirm') {
      const reference = String(body.reference || '')
      const [order] = await serviceRest(`business_orders?reference=eq.${encodeURIComponent(reference)}&select=buyer_id`)
      if (!order || order.buyer_id !== user.id) return bad(res, 404, 'Order not found')
      const tx = await paystack(`/transaction/verify/${encodeURIComponent(reference)}`)
      const paid = await markOrderPaid(tx)
      return res.status(200).json({ ok: true, order: { id: paid.id, status: paid.status, amount: paid.amount, reference } })
    }

    return bad(res, 400, 'Unknown action')
  } catch (e) {
    console.error('business-payments', action, e.message)
    return bad(res, e.status || 400, e.message || 'Something went wrong')
  }
}
