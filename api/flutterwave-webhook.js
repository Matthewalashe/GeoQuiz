// POST /api/flutterwave-webhook: Flutterwave calls this for every completed charge, so a payment is
// confirmed even if the payer closed the app before the app's own confirm call ran.
// In the Flutterwave dashboard (Settings > Webhooks) set the URL to https://<your-domain>/api/flutterwave-webhook
// and the secret hash to the same value as the FLW_SECRET_HASH env var.
import crypto from 'crypto'
import { configured, verifyTransaction, checkCharge, creditTopup, topupOwner } from './_wallet.js'
import { markOrderPaid, markTicketPaid, markBookingPaid } from './_payments.js'

const HASH = process.env.FLW_SECRET_HASH || ''
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).end(); return }
  if (!configured() || !HASH) { res.status(503).end(); return }
  if (!same(String(req.headers['verif-hash'] || ''), HASH)) { res.status(401).end(); return }
  const event = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
  const reference = event?.data?.tx_ref || event?.txRef
  // acknowledge everything we don't handle so Flutterwave stops retrying
  if (!reference || !/^charge\.completed$/.test(event?.event || event?.['event.type'] || 'charge.completed')) { res.status(200).end(); return }
  try {
    // re-verify with the API rather than trusting the payload alone; references say what was paid for
    const tx = await verifyTransaction(reference)
    if (!tx) { res.status(200).end(); return }
    if (reference.startsWith('wev_')) {
      // event ticket (settled to the organiser's bank); a ticket we can't match is logged, not retried
      await markTicketPaid(tx).catch((e) => { if (!/^(Ticket not found|The amount|Payment )/.test(e.message)) throw e; console.error('ticket webhook', reference, e.message) })
    } else if (reference.startsWith('wbk_')) {
      // a booking paid to its host (settled to their bank)
      await markBookingPaid(tx).catch((e) => { if (!/^(Booking not found|The amount|Payment )/.test(e.message)) throw e; console.error('booking webhook', reference, e.message) })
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
