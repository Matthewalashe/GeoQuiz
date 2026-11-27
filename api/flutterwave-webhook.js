// POST /api/flutterwave-webhook: Flutterwave calls this for every completed charge, so a payment is
// confirmed even if the payer closed the app before the app's own confirm call ran.
// In the Flutterwave dashboard (Settings > Webhooks) set the URL to https://visitnaija.online/api/flutterwave-webhook
// and the secret hash to the same value as the FLW_SECRET_HASH env var.
// Flutterwave proves a call is theirs either way: the "verif-hash" header (the secret hash itself) or,
// on newer accounts, "flutterwave-signature" (an HMAC-SHA256 of the raw body with the secret hash).
// Every payment is still re-checked with Flutterwave's API before anything is marked paid.
import crypto from 'crypto'
import { configured, verifyTransaction, checkCharge, creditTopup, topupOwner } from './_wallet.js'
import { markOrderPaid, markTicketPaid, markBookingPaid, markTripPaid } from './_payments.js'

export const config = { api: { bodyParser: false } } // the signature is over the exact bytes sent

const HASH = String(process.env.FLW_SECRET_HASH || '').trim()
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))

function rawBody(req) {
  if (typeof req.body === 'string') return Promise.resolve(req.body)
  if (req.body && typeof req.body === 'object') return Promise.resolve(JSON.stringify(req.body))
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (c) => { chunks.push(c); if (chunks.reduce((n, x) => n + x.length, 0) > 1e6) reject(new Error('too large')) })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function genuine(req, raw) {
  const plain = String(req.headers['verif-hash'] || '').trim()
  if (plain && same(plain, HASH)) return true
  const sig = String(req.headers['flutterwave-signature'] || '').trim()
  if (sig) {
    const mac = crypto.createHmac('sha256', HASH).update(raw)
    const b64 = mac.digest('base64')
    const hex = crypto.createHmac('sha256', HASH).update(raw).digest('hex')
    if (same(sig, b64) || same(sig, hex)) return true
  }
  return false
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).end(); return }
  if (!configured() || !HASH) { console.error('flutterwave-webhook: not configured (FLW_SECRET_KEY, FLW_SECRET_HASH or Supabase keys missing)'); res.status(503).end(); return }
  let raw
  try { raw = await rawBody(req) } catch { res.status(400).end(); return }
  if (!genuine(req, raw)) {
    // say why in the logs, never the secret itself
    let ref = null
    try { ref = String(JSON.parse(raw || '{}')?.data?.tx_ref || '').slice(0, 60) || null } catch { /* not JSON */ }
    console.warn('flutterwave-webhook: rejected', JSON.stringify({
      reference: ref, // which payment it was about, so it can be checked by hand
      verifHash: req.headers['verif-hash'] ? `present, ${String(req.headers['verif-hash']).trim().length} chars` : 'missing',
      signature: req.headers['flutterwave-signature'] ? 'present' : 'missing',
      expectedLength: HASH.length,
    }))
    res.status(401).end(); return
  }
  let event
  try { event = JSON.parse(raw || '{}') } catch { res.status(200).end(); return }
  const reference = event?.data?.tx_ref || event?.txRef
  // acknowledge everything we don't handle so Flutterwave stops retrying
  if (!reference || !/^charge\.completed$/.test(event?.event || event?.['event.type'] || 'charge.completed')) { res.status(200).end(); return }
  try {
    // re-verify with the API rather than trusting the payload alone; references say what was paid for
    const tx = await verifyTransaction(reference)
    if (!tx) { res.status(200).end(); return }
    if (reference.startsWith('wev_')) {
      // event ticket (settled to the organiser's bank); a ticket we can't match is logged, not retried
      const r = await markTicketPaid(tx).catch((e) => { if (!/^(Ticket not found|The amount|Payment )/.test(e.message)) throw e; console.error('ticket webhook', reference, e.message); return null })
      // the pass by email too, for buyers who closed the page before the money landed (sent once:
      // if the app already emailed it, this does nothing)
      if (r?.id && !r.already) {
        await fetch('https://visitnaija.online/api/send-email', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'rsvp_pass', to: 'guest', rsvpId: r.id }),
        }).catch((e) => console.error('ticket webhook email', reference, e.message))
      }
    } else if (reference.startsWith('wbk_')) {
      // a booking paid to its host (settled to their bank)
      await markBookingPaid(tx).catch((e) => { if (!/^(Booking not found|The amount|Payment )/.test(e.message)) throw e; console.error('booking webhook', reference, e.message) })
    } else if (reference.startsWith('wtr_')) {
      // a payment towards a trip share (settled to the organiser's bank)
      await markTripPaid(tx).catch((e) => { if (!/^(Trip payment not found|The amount|Payment )/.test(e.message)) throw e; console.error('trip webhook', reference, e.message) })
    } else if (reference.startsWith('wo_')) {
      // payment to a business (settled to their bank)
      await markOrderPaid(tx).catch((e) => { if (!/^(Order not found|Payment )/.test(e.message)) throw e; console.error('order webhook', reference, e.message) })
    } else {
      const userId = topupOwner(reference)
      if (userId && !checkCharge(tx, userId)) await creditTopup(userId, Math.floor(tx.amount / 100), reference, tx.channel)
    }
    res.status(200).end()
  } catch (e) {
    console.error('flutterwave-webhook', e)
    res.status(500).end() // Flutterwave retries
  }
}
