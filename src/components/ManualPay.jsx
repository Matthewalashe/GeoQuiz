import { useState } from 'react'
import { CopyRegular, CheckmarkCircleFilled, ReceiptRegular, BuildingBankRegular, HourglassHalfRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { copyText, toast } from '../lib/share.js'
import { money, currentPrice } from '../lib/events.js'
import { trackFeature } from '../lib/analytics.js'

/**
 * Paying an organiser who collects money themselves, without leaving Wanda: their bank details with
 * copy buttons, the receipt sent in the app, and the organiser confirms in the app.
 * rsvp: { id, has_paid, organizer_confirmed }. onReported(patch) after "I've paid".
 */
export default function ManualPay({ event, rsvp, onReported, compact = false }) {
  const d = event.pay_details || null
  const [proof, setProof] = useState(null) // documents/receipts/<rsvp>/...
  const [busy, setBusy] = useState(false)

  if (rsvp?.has_paid && rsvp?.organizer_confirmed) {
    return <div className="mp2 mp2--done"><CheckmarkCircleFilled /><span><b>Payment confirmed</b><small>You’re all set. Your pass is ready.</small></span></div>
  }
  if (rsvp?.has_paid) {
    return <div className="mp2 mp2--wait"><HourglassHalfRegular /><span><b>Payment sent</b><small>The organiser is checking it. You’ll get a notification and your pass by email once confirmed.</small></span></div>
  }

  async function upload(file) {
    if (!file || !rsvp?.id) return
    setBusy(true)
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
    const path = `receipts/${rsvp.id}/${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('documents').upload(path, file, { contentType: file.type || undefined })
    setBusy(false)
    if (error) { toast('The receipt didn’t upload. You can still tap “I’ve paid”.'); return }
    setProof(`documents/${path}`)
  }

  async function paid() {
    if (!rsvp?.id || busy) return
    setBusy(true)
    const { data, error } = await supabase.rpc('event_report_payment', { p_rsvp: rsvp.id, p_proof: proof })
    setBusy(false)
    if (error || !data?.success) { toast('That didn’t send. Try again.'); return }
    trackFeature('event.manual_paid', { receipt: !!proof })
    toast('Thanks. The organiser will confirm your payment.')
    onReported?.({ has_paid: true })
  }

  const amount = currentPrice(event) || 0
  return (
    <div className={`mp2 ${compact ? 'mp2--compact' : ''}`}>
      <b className="mp2-title">Pay {money(event)} by bank transfer</b>
      {d?.account_number ? (
        <dl className="mp2-bank">
          <div><dt><BuildingBankRegular /> Bank</dt><dd>{d.bank}</dd></div>
          <div><dt>Account number</dt><dd><span className="mp2-mono">{d.account_number}</span><button type="button" aria-label="Copy account number" onClick={() => copyText(d.account_number, 'Account number copied')}><CopyRegular /></button></dd></div>
          <div><dt>Account name</dt><dd>{d.account_name}</dd></div>
          {amount > 0 && <div><dt>Amount</dt><dd>{money(event)}<button type="button" aria-label="Copy amount" onClick={() => copyText(String(amount), 'Amount copied')}><CopyRegular /></button></dd></div>}
          {d.note && <div className="wide"><dt>Note</dt><dd>{d.note}</dd></div>}
        </dl>
      ) : event.payment_link ? <p className="mp2-free">{event.payment_link}</p> : <p className="mp2-free">Message the organiser for payment details.</p>}
      <p className="mp2-hint">Use your banking app, then come back here. Use your name as the transfer narration.</p>
      {rsvp?.id ? (
        <div className="mp2-steps">
          <label className={`ui-btn mp2-receipt ${proof ? 'on' : ''}`}>
            {proof ? <CheckmarkCircleFilled /> : <ReceiptRegular />} {busy && !proof ? 'Uploading…' : proof ? 'Receipt added' : 'Add receipt (optional)'}
            <input type="file" accept="image/*,application/pdf,.pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f) }} />
          </label>
          <button type="button" className="ui-btn ui-btn--gold" disabled={busy} onClick={paid}>I’ve paid</button>
        </div>
      ) : null}
    </div>
  )
}
