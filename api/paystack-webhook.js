// POST /api/paystack-webhook: Paystack calls this for every successful charge, so a top-up
// is credited even if the player closed the app before /api/paystack-verify ran.
// Set the webhook URL in the Paystack dashboard to https://<your-domain>/api/paystack-webhook
import crypto from 'crypto'
import { configured, PAYSTACK_SECRET, verifyTransaction, checkCharge, creditTopup } from './_wallet.js'
import { markOrderPaid, markTicketPaid, markBookingPaid } from './_payments.js'

export const config = { api: { bodyParser: false } }

function rawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).end(); return }
  if (!configured()) { res.status(503).end(); return }
  const body = await rawBody(req)
  const signature = req.headers['x-paystack-signature'] || ''
  const expected = crypto.createHmac('sha512', PAYSTACK_SECRET).update(body).digest('hex')
  const ok = signature.length === expected.length && crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  if (!ok) { res.status(401).end(); return }
  let event
  try { event = JSON.parse(body.toString('utf8')) } catch { res.status(400).end(); return }
  // acknowledge everything we don't handle so Paystack stops retrying
  if (event?.event !== 'charge.success') { res.status(200).end(); return }
  try {
    // re-verify with the API rather than trusting the payload alone
    const tx = await verifyTransaction(event.data?.reference)
    if (tx?.metadata?.purpose === 'ticket') {
      // event ticket (settled by Paystack to the organiser's bank); a ticket we can't match is logged, not retried
      await markTicketPaid(tx).catch((e) => { if (!/^(Ticket not found|The amount)/.test(e.message)) throw e; console.error('ticket webhook', tx.reference, e.message) })
      res.status(200).end()
      return
    }
    if (tx?.metadata?.purpose === 'booking') {
      // a booking paid to its host (settled by Paystack to their bank)
      await markBookingPaid(tx).catch((e) => { if (!/^(Booking not found|The amount)/.test(e.message)) throw e; console.error('booking webhook', tx.reference, e.message) })
      res.status(200).end()
      return
    }
    if (tx?.metadata?.purpose === 'order') {
      await markOrderPaid(tx) // payment to a business (settled by Paystack to their bank)
      res.status(200).end()
      return
    }
    const userId = tx?.metadata?.user_id
    if (!userId || checkCharge(tx, userId)) { res.status(200).end(); return }
    await creditTopup(userId, Math.floor(tx.amount / 100), tx.reference, tx.channel)
    res.status(200).end()
  } catch (e) {
    console.error('paystack-webhook', e)
    res.status(500).end() // Paystack retries
  }
}
