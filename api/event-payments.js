// /api/event-payments?action=…: tickets paid in the app, settled by Flutterwave straight to the
// organiser's bank. Wanda keeps WANDA_COMMISSION_PERCENT (default 5%) of each sale.
//   GET  status                                        → { enabled, commission }
//   GET  banks                                         → Nigerian banks for the payout form
//   POST resolve  { bank_code, account_number }        → the account name (organiser confirms it)
//   POST connect  { bank_code, account_number }        → creates/updates the organiser's Flutterwave subaccount
//   POST checkout { event_id, qty, answers, guest? }   → holds the places + what the app needs to open the checkout
//   POST confirm  { reference }                        → verifies with Flutterwave and issues the pass
//   POST book_checkout { page_id, start, answers, guest?, note } → holds the slot + the checkout
//   POST book_confirm  { reference }                   → verifies with Flutterwave and confirms the booking
//   POST trip_checkout { code, amount }                → holds a payment towards your share of a trip + the checkout
//   POST trip_confirm  { reference }                   → verifies with Flutterwave and adds it to what you've paid
// resolve and connect need Authorization: Bearer <Supabase access token>; checkout works for
// guests too (they give a name and email).
import { supabaseConfigured, userFromToken, serviceRest, serviceRpc } from './_supabase.js'
import { paymentsConfigured, verifyTransaction, checkoutFor, upsertSubaccount, profilePhone, banks, resolveAccount, markTicketPaid, markBookingPaid, markTripPaid, COMMISSION_PERCENT, ORDER_MIN, ORDER_MAX } from './_payments.js'

import crypto from 'crypto'

const bad = (res, code, error) => res.status(code).json({ error })
// the unguessable end of a payment reference (a reference can be used to look its ticket up)
const rand = () => crypto.randomBytes(8).toString('hex')
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

const HOLD_ERRORS = {
  not_found: 'This event is not taking registrations',
  ended: 'This event has ended',
  full: 'Not enough places left',
  missing_answer: 'Answer the required questions first',
  name_required: 'Enter your name',
  bad_email: 'Enter a valid email address',
  already_paid: 'You already have a paid ticket for this event',
  email_required: 'Enter your email: the organiser needs it',
  phone_required: 'Enter your phone number: the organiser needs it',
  payment_required: 'This event needs payment to book',
  bad_status: 'Something went wrong. Please try again.',
}

// event_quote / event_hold_ticket refusals, in words
const QUOTE_ERRORS = {
  not_found: () => 'This event is not taking registrations',
  pick_ticket: () => 'Pick a ticket type',
  sold_out: (q) => (q.left > 0 ? `Only ${q.left} ${q.ticket || ''} ${q.left === 1 ? 'ticket' : 'tickets'} left`.replace(/\s+/g, ' ') : `${q.ticket || 'That ticket'} is sold out`),
  bad_code: () => 'That code isn’t valid for this event',
  code_expired: () => 'That code has expired',
  code_not_for_ticket: () => 'That code doesn’t work on this ticket type',
  code_used_up: (q) => (q.left > 0 ? `That code has ${q.left} ${q.left === 1 ? 'use' : 'uses'} left` : 'That code has been used up'),
  too_small: () => 'With this code there’s less than ₦100 to pay, which can’t be paid online',
}

export default async function handler(req, res) {
  const action = String(req.query?.action || '')
  const enabled = supabaseConfigured() && paymentsConfigured()
  if (req.method === 'GET' && action === 'status') {
    res.setHeader('Cache-Control', 'public, max-age=300')
    return res.status(200).json({ enabled, commission: COMMISSION_PERCENT })
  }
  if (!enabled) return bad(res, 503, 'Payments are not switched on yet')
  try {
    if (req.method === 'GET' && action === 'banks') {
      res.setHeader('Cache-Control', 'public, max-age=86400')
      return res.status(200).json({ banks: await banks() })
    }
    if (req.method !== 'POST') return bad(res, 405, 'Method not allowed')
    const body = req.body || {}
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
    const user = token ? await userFromToken(token) : null

    if (action === 'resolve' || action === 'connect') {
      if (!user) return bad(res, 401, 'Please sign in again')
      const { account_number, account_name } = await resolveAccount(body.bank_code, body.account_number)
      if (action === 'resolve') return res.status(200).json({ account_number, account_name })
      const bank = (await banks()).find((b) => b.code === String(body.bank_code))
      const [profile] = await serviceRest(`profiles?id=eq.${user.id}&select=full_name,username`)
      const subaccount = await upsertSubaccount({
        bankCode: body.bank_code, accountNumber: account_number, email: user.email,
        name: `${profile?.full_name || profile?.username || account_name} (Wanda events)`, phone: (await profilePhone(user.id)) || body.phone,
      })
      await serviceRest('event_payouts', {
        method: 'POST',
        body: {
          organizer_id: user.id, bank_code: String(body.bank_code), bank_name: bank?.name || null, account_last4: account_number.slice(-4),
          account_name, subaccount_code: subaccount, percentage_charge: COMMISSION_PERCENT, updated_at: new Date().toISOString(),
        },
      })
      return res.status(200).json({ ok: true, account_name, bank_name: bank?.name, account_last4: account_number.slice(-4), commission: COMMISSION_PERCENT })
    }

    if (action === 'checkout') {
      if (!UUID.test(String(body.event_id || ''))) return bad(res, 400, 'Event not found')
      const [ev] = await serviceRest(`events?id=eq.${body.event_id}&select=id,slug,title,organizer_id,is_free,price,currency,pay_in_app,status,curated`)
      if (!ev || ev.status !== 'published') return bad(res, 404, 'Event not found')
      if (!ev.pay_in_app || ev.is_free || ev.curated || ev.currency !== 'NGN') return bad(res, 400, 'This event does not sell tickets on Wanda')
      if (user && user.id === ev.organizer_id) return bad(res, 400, "You can't buy a ticket to your own event")
      const qty = Math.max(1, Math.min(10, Math.round(Number(body.qty) || 1)))
      const ticket = body.ticket ? String(body.ticket).slice(0, 40) : null
      const code = body.code ? String(body.code).trim().toUpperCase().slice(0, 24) : null
      // the price is worked out in the database: ticket type × how many, less any promo code
      // (event_quote; update-2026-11-25-ticket-types.sql). Before that file runs: the old single price.
      let quote = await serviceRpc('event_quote', { p_event: ev.id, p_ticket: ticket, p_qty: qty, p_code: code, p_user: user?.id || null }).catch(() => null)
      if (quote && !quote.ok) return bad(res, 400, QUOTE_ERRORS[quote.reason]?.(quote) || 'That ticket isn’t available')
      const legacy = !quote
      if (legacy) {
        const [row] = await serviceRest(`events?id=eq.${ev.id}&select=price,price_change`).catch(() => [ev])
        const change = row?.price_change && Date.parse(row.price_change.from) <= Date.now() ? Number(row.price_change.price) : null
        quote = { amount: Math.round(Number(change ?? ev.price)) * qty }
      }
      const amount = Number(quote.amount)
      const free = amount === 0
      let payout = null
      if (!free) {
        ;[payout] = await serviceRest(`event_payouts?organizer_id=eq.${ev.organizer_id}&select=subaccount_code`)
        if (!payout) return bad(res, 400, 'The organiser has not finished setting up payments yet')
        if (!(amount >= ORDER_MIN && amount <= ORDER_MAX)) return bad(res, 400, 'This ticket price cannot be paid online')
      }
      // the contact details the organiser collects: a guest's from the form; a signed-in buyer's
      // from the form too (their account email if they left it out). Dropping them for signed-in
      // buyers made "email/phone required" refusals that stopped people paying.
      const guest = user ? {
        name: '',
        email: String(body.guest?.email || user.email || '').trim().toLowerCase().slice(0, 120),
        phone: String(body.guest?.phone || '').trim().slice(0, 30),
      } : {
        name: String(body.guest?.name || '').trim().slice(0, 60),
        email: String(body.guest?.email || '').trim().toLowerCase().slice(0, 120),
        phone: String(body.guest?.phone || '').trim().slice(0, 30),
      }
      const email = user?.email || guest?.email
      if (!email || !EMAIL.test(email)) return bad(res, 400, 'Enter your email so we can send your receipt')
      // Before taking a new payment, look at this buyer's earlier attempts with Flutterwave: one that
      // went through means they already have a ticket; a transfer still on its way means "wait", not
      // "pay again". (Skipped quietly until update-2026-11-06-ticket-payments.sql has run.)
      const earlier = free ? [] : await serviceRpc('event_pay_attempts', { p_event: ev.id, p_user: user?.id || null, p_email: guest?.email || email }).catch(() => null)
      // A ticket's id is its pass: it goes back only to the signed-in buyer it belongs to ("mine").
      // A match by email alone (anyone can type an email) gets a message, never the id or reference.
      const theirs = (a, paidId) => (a.mine
        ? { rsvp_id: paidId || a.rsvp_id }
        : { message: 'There’s already a ticket for this email. The pass was emailed when it was paid: check your inbox.' })
      for (const a of Array.isArray(earlier) ? earlier : []) {
        if (a.payment_status === 'paid') return res.status(200).json({ already_paid: true, ...theirs(a) })
        if (a.payment_status !== 'pending' || Date.now() - Date.parse(a.created_at) > 2 * 864e5) continue
        const tx = await verifyTransaction(a.reference)
        if (tx?.status === 'success') {
          const r = await markTicketPaid(tx).catch(() => null)
          if (r?.id) return res.status(200).json({ already_paid: true, ...theirs(a, r.id) })
        }
        // Flutterwave holds a transfer account open about 15 minutes: within half an hour of an attempt,
        // wait for it; after that a new payment is fine (a late one still counts, and a double is flagged)
        if (tx?.status === 'pending' && Date.now() - Date.parse(a.created_at) < 30 * 60e3) {
          return res.status(200).json(a.mine
            ? { pending: true, rsvp_id: a.rsvp_id, reference: a.reference }
            : { pending: true, message: 'A payment with this email is still being confirmed. The pass is emailed as soon as it lands, so please don’t pay again.' })
        }
      }
      const reference = `wev_${ev.id.slice(0, 8)}_${Date.now().toString(36)}${rand()}`
      const answers = body.answers && typeof body.answers === 'object' ? body.answers : {}
      const hold = legacy
        ? await serviceRpc('event_hold_paid', {
          p_event: ev.id, p_user: user?.id || null, p_guest: guest, p_answers: answers,
          p_qty: qty, p_reference: reference, p_amount: amount, p_commission: Math.round((amount * COMMISSION_PERCENT) / 100),
        })
        : await serviceRpc('event_hold_ticket', {
          p_event: ev.id, p_user: user?.id || null, p_guest: guest, p_answers: answers, p_qty: qty,
          p_ticket: ticket, p_code: code, p_reference: reference, p_commission_pct: COMMISSION_PERCENT,
        })
      if (!hold?.success) {
        const msg = hold?.reason === 'missing_answer' ? `Answer “${hold.field}” first`
          : hold?.reason === 'ineligible' && hold.message ? String(hold.message)
          : hold?.reason === 'full' && hold.left > 0 ? `Only ${hold.left} ${hold.left === 1 ? 'place' : 'places'} left`
          : QUOTE_ERRORS[hold?.reason]?.(hold) || HOLD_ERRORS[hold?.reason] || 'Could not reserve your place'
        console.warn('ticket hold refused', ev.id, hold?.reason || hold)
        return bad(res, 400, msg)
      }
      // a free ticket (a free ticket type, or a code that covers it all): issued already, nothing to pay
      if (hold.free) return res.status(200).json({ free: true, rsvp_id: hold.id, amount: 0 })
      const due = legacy ? amount : Number(hold.amount)
      const checkout = checkoutFor({
        reference, amount: due, email, name: guest?.name || undefined, phone: guest?.phone || undefined, subaccount: payout.subaccount_code, title: ev.title,
        meta: { purpose: 'ticket', event_id: ev.id, rsvp_id: hold.id, user_id: user?.id || null, qty },
      })
      return res.status(200).json({ checkout, reference, rsvp_id: hold.id, amount: due })
    }

    if (action === 'confirm') {
      const reference = String(body.reference || '')
      if (!/^wev_[a-z0-9_]{6,60}$/i.test(reference)) return bad(res, 400, 'Payment not found')
      const tx = await verifyTransaction(reference)
      if (!tx) return bad(res, 400, 'Payment not found yet')
      const r = await markTicketPaid(tx)
      return res.status(200).json({ ok: true, rsvp_id: r.id, reference })
    }

    if (action === 'book_checkout') {
      if (!UUID.test(String(body.page_id || ''))) return bad(res, 400, 'Booking page not found')
      const start = new Date(String(body.start || ''))
      if (!Number.isFinite(start.getTime())) return bad(res, 400, 'Pick a time')
      const [pg] = await serviceRest(`booking_pages?id=eq.${body.page_id}&select=id,slug,title,owner_id,price,pay_online,active`)
      if (!pg || !pg.active) return bad(res, 404, 'This booking page is closed')
      if (!pg.pay_online || !(pg.price > 0)) return bad(res, 400, 'This booking is paid at the appointment')
      if (user && user.id === pg.owner_id) return bad(res, 400, "You can't book your own page")
      const [payout] = await serviceRest(`event_payouts?organizer_id=eq.${pg.owner_id}&select=subaccount_code`)
      if (!payout) return bad(res, 400, 'The host has not finished setting up payments yet')
      const amount = Math.round(Number(pg.price))
      if (!(amount >= ORDER_MIN && amount <= ORDER_MAX)) return bad(res, 400, 'This price cannot be paid online')
      const guest = {
        name: String(body.guest?.name || '').trim().slice(0, 60),
        email: String(body.guest?.email || '').trim().toLowerCase().slice(0, 120),
        phone: String(body.guest?.phone || '').trim().slice(0, 30),
      }
      const email = user?.email || guest.email
      if (!email || !EMAIL.test(email)) return bad(res, 400, 'Enter your email so we can send your receipt')
      const reference = `wbk_${pg.id.slice(0, 8)}_${Date.now().toString(36)}${rand()}`
      const commission = Math.round((amount * COMMISSION_PERCENT) / 100)
      const hold = await serviceRpc('booking_hold_paid', {
        p_page: pg.id, p_user: user?.id || null, p_start: start.toISOString(), p_guest: guest,
        p_answers: body.answers && typeof body.answers === 'object' ? body.answers : {}, p_note: String(body.note || '').slice(0, 500) || null,
        p_reference: reference, p_amount: amount, p_commission: commission,
      })
      if (!hold?.success) {
        const msg = { taken: 'Someone just booked that time. Pick another.', too_soon: 'That time is too soon.', too_far: 'That’s too far ahead.', outside_hours: 'That time isn’t available.', name_required: 'Enter your name', bad_email: 'Enter a valid email', ineligible: hold?.message || 'Sorry, this isn’t open to you.' }[hold?.reason]
        return bad(res, 400, hold?.reason === 'missing_answer' ? `Answer “${hold.field}” first` : msg || 'Could not hold that time')
      }
      const checkout = checkoutFor({
        reference, amount, email, name: guest.name, phone: guest.phone, subaccount: payout.subaccount_code, title: pg.title,
        meta: { purpose: 'booking', page_id: pg.id, booking_id: hold.id, user_id: user?.id || null },
      })
      return res.status(200).json({ checkout, reference, booking_id: hold.id, amount })
    }

    if (action === 'book_confirm') {
      const reference = String(body.reference || '')
      if (!/^wbk_[a-z0-9_]{6,60}$/i.test(reference)) return bad(res, 400, 'Payment not found')
      const tx = await verifyTransaction(reference)
      if (!tx) return bad(res, 400, 'Payment not found yet')
      const r = await markBookingPaid(tx)
      return res.status(200).json({ ok: true, booking_id: r.id, reference })
    }

    if (action === 'trip_checkout') {
      // a payment towards your share of a trip, settled to the organiser's bank like a ticket
      if (!user) return bad(res, 401, 'Sign in to pay towards this trip')
      const code = String(body.code || '')
      if (!/^[a-z0-9]{6,12}$/.test(code)) return bad(res, 404, 'Trip not found')
      const amount = Math.round(Number(body.amount))
      if (!(amount >= ORDER_MIN && amount <= ORDER_MAX)) return bad(res, 400, 'This amount cannot be paid online')
      const [trip] = await serviceRest(`trips?code=eq.${code}&select=owner_id,title,status`)
      if (!trip || trip.status === 'cancelled') return bad(res, 404, 'This trip is not taking payments')
      const [payout] = await serviceRest(`event_payouts?organizer_id=eq.${trip.owner_id}&select=subaccount_code`)
      if (!payout) return bad(res, 400, 'The organiser has not finished setting up payments yet')
      const reference = `wtr_${code}_${Date.now().toString(36)}${rand()}`
      const commission = Math.round((amount * COMMISSION_PERCENT) / 100)
      const hold = await serviceRpc('trip_hold_payment', { p_code: code, p_user: user.id, p_amount: amount, p_reference: reference, p_commission: commission })
      if (!hold?.success) {
        const naira = (n) => `₦${Number(n).toLocaleString('en-NG')}`
        const msg = { join_first: 'Join the trip first', paid_up: 'Your share is fully paid', too_much: `You have ${naira(hold?.left)} left to pay`, too_little: `The smallest payment is ${naira(hold?.min)}`, not_found: 'This trip is not taking payments' }[hold?.reason]
        return bad(res, 400, msg || 'Could not start the payment')
      }
      const [profile] = await serviceRest(`profiles?id=eq.${user.id}&select=full_name,username`)
      const checkout = checkoutFor({
        reference, amount, email: user.email, name: profile?.full_name || profile?.username || undefined, subaccount: payout.subaccount_code, title: trip.title,
        meta: { purpose: 'trip', trip_code: code, member_id: hold.member_id, user_id: user.id },
      })
      return res.status(200).json({ checkout, reference, amount })
    }

    if (action === 'trip_confirm') {
      const reference = String(body.reference || '')
      if (!/^wtr_[a-z0-9_]{6,60}$/i.test(reference)) return bad(res, 400, 'Payment not found')
      const tx = await verifyTransaction(reference)
      if (!tx) return bad(res, 400, 'Payment not found yet')
      const r = await markTripPaid(tx)
      return res.status(200).json({ ok: true, id: r.id, reference })
    }

    return bad(res, 400, 'Unknown action')
  } catch (e) {
    console.error('event-payments', action, e.message)
    return bad(res, e.status || 400, e.message || 'Something went wrong')
  }
}
