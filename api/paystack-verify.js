// POST /api/paystack-verify  { reference }  (Authorization: Bearer <Supabase access token>)
// Called by the app right after the Paystack checkout closes successfully.
import { configured, userFromToken, verifyTransaction, checkCharge, creditTopup } from './_wallet.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Method not allowed' }); return }
  if (!configured()) { res.status(503).json({ error: 'Wallet top-ups are not configured yet' }); return }
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '')
    const user = await userFromToken(token)
    if (!user) { res.status(401).json({ error: 'Please sign in again' }); return }
    const reference = String(req.body?.reference || '').trim()
    if (!/^[A-Za-z0-9_.=-]{6,100}$/.test(reference)) { res.status(400).json({ error: 'Bad reference' }); return }
    const tx = await verifyTransaction(reference)
    const problem = checkCharge(tx, user.id)
    if (problem) { res.status(400).json({ error: problem }); return }
    const result = await creditTopup(user.id, Math.floor(tx.amount / 100), reference, tx.channel)
    res.status(200).json({ ok: true, amount: Math.floor(tx.amount / 100), balance: result?.new_balance, alreadyCredited: result?.credited === false })
  } catch (e) {
    console.error('paystack-verify', e)
    res.status(500).json({ error: 'Could not confirm the payment. If you were charged, it will be credited shortly.' })
  }
}
