// /api/business-payments?action=…: paying businesses through Flutterwave, straight to their bank.
//   GET  banks                                    → Nigerian banks for the payout form
//   POST resolve  { bank_code, account_number }   → the account name (owner confirms it)
//   POST connect  { listing_id, bank_code, account_number } → creates/updates the Flutterwave subaccount
//   POST checkout { listing_id, amount, items?, note? }      → order + what the app needs to open the checkout
//   POST confirm  { reference }                   → verifies with Flutterwave and marks the order paid
//   POST verify_brand { listing_id, method, reg_type?, reg_number?, id_type?, id_number? }
//        → checks the registration number (or the owner's NIN) with Dojah; approves the brand when it
//          matches, otherwise leaves it for the Wanda team (see supabase/update-2026-10-27.sql)
// All POSTs need Authorization: Bearer <Supabase access token>.
import { supabaseConfigured, userFromToken, serviceRest, serviceRpc } from './_supabase.js'
import { kycConfigured, checkRegistration, checkNin, isActive } from './_kyc.js'
import { paymentsConfigured, verifyTransaction, checkoutFor, upsertSubaccount, profilePhone, markOrderPaid, banks, resolveAccount, COMMISSION_PERCENT, ORDER_MIN, ORDER_MAX } from './_payments.js'

const bad = (res, code, error) => res.status(code).json({ error })

const ID_TYPES = { nin: /^\d{11}$/, passport: /^[A-Z]\d{8}$/i, drivers_licence: /^[A-Z0-9]{6,20}$/i, voters_card: /^[A-Z0-9]{8,23}$/i }

/** Verify a brand: by its registration number, or by the owner's identity. */
async function verifyBrand(req, res, user) {
  const body = req.body || {}
  const [l] = await serviceRest(`business_listings?id=eq.${encodeURIComponent(body.listing_id)}&select=id,name,submitted_by,brand_status,brand_check_count,brand_checked_at`)
  if (!l || l.submitted_by !== user.id) return bad(res, 403, 'Only the owner can verify this brand')
  if (l.brand_status === 'approved') return res.status(200).json({ approved: true, already: true })
  // each lookup costs money: a few tries a day
  if ((l.brand_check_count || 0) >= 5 && l.brand_checked_at && Date.now() - new Date(l.brand_checked_at) < 864e5) return bad(res, 429, 'Too many tries today. Our team will review what you sent.')
  const [owner] = await serviceRest(`profiles?id=eq.${user.id}&select=full_name,username`)
  const ownerName = owner?.full_name || ''
  const method = body.method === 'identity' ? 'identity' : 'registration'
  const check = { method, at: new Date().toISOString(), provider: kycConfigured() ? 'dojah' : null }
  let approve = false
  if (method === 'registration') {
    const regType = ['RC', 'BN', 'IT'].includes(body.reg_type) ? body.reg_type : 'RC'
    const regNumber = String(body.reg_number || '').replace(/\D/g, '')
    if (regNumber.length < 4) return bad(res, 400, 'Enter the registration number')
    Object.assign(check, { reg: `${regType}${regNumber}` })
    if (kycConfigured()) {
      const r = await checkRegistration(regType, regNumber, [l.name, regType === 'BN' ? ownerName : null])
      Object.assign(check, r)
      approve = r.found && isActive(r.status) && r.score >= 0.5
      check.reason = !r.found ? 'not_found' : !isActive(r.status) ? 'not_active' : r.score < 0.5 ? 'name_differs' : 'matched'
    } else check.reason = 'manual'
  } else {
    const idType = ID_TYPES[body.id_type] ? body.id_type : null
    const idNumber = String(body.id_number || '').replace(/\s/g, '')
    if (!idType || !ID_TYPES[idType].test(idNumber)) return bad(res, 400, 'Check the ID number')
    Object.assign(check, { id_type: idType, id_last4: idNumber.slice(-4) })
    if (idType === 'nin' && kycConfigured()) {
      const r = await checkNin(idNumber, ownerName)
      Object.assign(check, { found: r.found, name_on_id: r.name_on_id, score: r.score, error: r.error })
      approve = r.found && r.score >= 0.99
      check.reason = !r.found ? 'not_found' : approve ? 'matched' : 'name_differs'
    } else check.reason = 'manual' // passport, driver's licence and voter's card: the team checks the photo
  }
  const r = await serviceRpc('brand_auto_review', { p_listing: l.id, p_approve: approve, p_check: check })
  return res.status(200).json({ approved: !!r?.approved, slug: r?.slug || null, reason: check.reason, registered_name: check.registered_name || null })
}

export default async function handler(req, res) {
  const action = String(req.query?.action || '')
  if (action === 'verify_brand') {
    if (!supabaseConfigured()) return bad(res, 503, 'Not available right now')
    if (req.method !== 'POST') return bad(res, 405, 'Method not allowed')
    const user = await userFromToken((req.headers.authorization || '').replace(/^Bearer\s+/i, ''))
    if (!user) return bad(res, 401, 'Please sign in again')
    try { return await verifyBrand(req, res, user) } catch (e) { console.error('verify_brand', e.message); return bad(res, 500, 'We couldn’t check that right now. Our team will review it.') }
  }
  if (!supabaseConfigured() || !paymentsConfigured()) return bad(res, 503, 'Payments are not switched on yet')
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
      const subaccount = await upsertSubaccount({
        bankCode: body.bank_code, accountNumber: account_number, name: listing.name, email: user.email,
        phone: (await profilePhone(user.id)) || body.phone,
      })
      await serviceRest('business_payouts', {
        method: 'POST',
        body: {
          listing_id: listing.id, owner_id: user.id, bank_code: String(body.bank_code), bank_name: bank?.name || null,
          account_last4: account_number.slice(-4), account_name, subaccount_code: subaccount,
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
      const checkout = checkoutFor({
        reference, amount, email: user.email, subaccount: payout.subaccount_code, title: listing.name,
        meta: { purpose: 'order', order_id: order.id, listing_id: listing.id, user_id: user.id },
      })
      return res.status(200).json({ checkout, reference, order_id: order.id })
    }

    if (action === 'confirm') {
      const reference = String(body.reference || '')
      const [order] = await serviceRest(`business_orders?reference=eq.${encodeURIComponent(reference)}&select=buyer_id`)
      if (!order || order.buyer_id !== user.id) return bad(res, 404, 'Order not found')
      const tx = await verifyTransaction(reference)
      if (!tx) return bad(res, 400, 'Payment not found yet. If you were charged, your order updates shortly.')
      const paid = await markOrderPaid(tx)
      return res.status(200).json({ ok: true, order: { id: paid.id, status: paid.status, amount: paid.amount, reference } })
    }

    return bad(res, 400, 'Unknown action')
  } catch (e) {
    console.error('business-payments', action, e.message)
    return bad(res, e.status || 400, e.message || 'Something went wrong')
  }
}
