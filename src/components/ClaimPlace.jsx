import { useEffect, useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  ArrowLeftRegular, ShieldCheckmarkRegular, DocumentRegular, CameraRegular, GlobeRegular, CheckmarkCircleFilled,
  LocationRegular, ClockRegular, StoreMicrosoftRegular, ChatRegular, PaymentRegular, EditRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { getListings } from '../lib/cms.js'
import { img } from '../lib/imageOptimizer.js'
import { uploadPrivateDoc } from '../lib/upload.js'
import { trackFeature } from '../lib/analytics.js'
import { goBack } from '../lib/nav.js'
import { EmptyState } from './ui/index.jsx'
import './business.css'
import './place.css'

const ROLES = [['owner', 'Owner'], ['manager', 'Manager'], ['staff', 'Staff'], ['agency', 'Agency']]
const METHODS = [
  { id: 'document', icon: <DocumentRegular />, title: 'A document', hint: 'CAC certificate, utility bill or tenancy showing the business name or address' },
  { id: 'storefront', icon: <CameraRegular />, title: 'A storefront photo', hint: 'You at the entrance with the sign or name clearly visible' },
  { id: 'website', icon: <GlobeRegular />, title: 'Website or social page', hint: 'A page you run for this business. We may ask you to post a short code to confirm' },
]

/**
 * "Own this business?" (like Google Maps): the person who runs a place Wanda lists asks to manage it.
 * They confirm the place, say who they are, and send proof privately. Wanda staff check it; once
 * approved the place becomes their shop (photos, pin and details carried over).
 */
export default function ClaimPlace() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [place, setPlace] = useState(undefined)
  const [session, setSession] = useState(undefined)
  const [existing, setExisting] = useState(null)
  const [step, setStep] = useState(0)
  const [f, setF] = useState({ role: 'owner', full_name: '', phone: '', email: '', method: 'document', proof_url: null, proof_name: '', link: '', note: '' })
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }))

  useEffect(() => {
    let live = true
    getListings().then(({ data }) => { if (live) setPlace((data || []).find((l) => l.id === id) || null) }).catch(() => live && setPlace(null))
    supabase?.auth.getSession().then(({ data }) => {
      if (!live) return
      const s = data.session
      setSession(s || null)
      if (!s) return
      const meta = s.user.user_metadata || {}
      setF((p) => ({ ...p, email: p.email || s.user.email || '', full_name: p.full_name || meta.full_name || meta.name || '' }))
      supabase.from('place_claims').select('id, status, created_at, review_note').eq('place_id', id).eq('user_id', s.user.id).order('created_at', { ascending: false }).limit(1)
        .then(({ data: rows }) => { if (live) setExisting(rows?.[0] || null) })
    })
    return () => { live = false }
  }, [id])

  async function pickProof(file) {
    if (!file || !session) return
    setError(''); setUploading(true)
    try {
      const path = await uploadPrivateDoc(session.user.id, file, 'claim')
      setF((p) => ({ ...p, proof_url: path, proof_name: file.name || 'Proof' }))
    } catch (e) { setError(e.message) }
    setUploading(false)
  }

  function next() {
    setError('')
    if (step === 0) {
      if (f.full_name.trim().length < 2) { setError('Enter your name.'); return }
      if (f.phone.replace(/\D/g, '').length < 10) { setError('Enter a phone number we can reach you on.'); return }
    }
    setStep((s) => s + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function submit() {
    setError('')
    if (f.method === 'website' ? !/^https?:\/\/\S+\.\S+/i.test(f.link.trim()) : !f.proof_url) {
      setError(f.method === 'website' ? 'Paste the link to your website or page (starting with https://).' : 'Add your proof first.')
      return
    }
    setBusy(true)
    const row = {
      place_id: id, user_id: session.user.id, role: f.role, full_name: f.full_name.trim(), phone: f.phone.trim(), email: f.email.trim() || null,
      method: f.method, proof_url: f.method === 'website' ? f.link.trim() : f.proof_url, note: f.note.trim() || null,
    }
    const { data, error: e } = await supabase.from('place_claims').insert(row).select('id, status, created_at').single()
    setBusy(false)
    if (e) {
      setError(/relation|does not exist/i.test(e.message) ? 'Claiming is switching on soon. Try again later today.'
        : /duplicate|unique/i.test(e.message) ? 'You already have a claim waiting for this place.'
          : /row-level/i.test(e.message) ? 'This place has already been claimed.' : 'That didn’t send. Check your connection and try again.')
      return
    }
    trackFeature('place.claim_sent', { id, method: f.method })
    setExisting(data)
  }

  async function withdraw() {
    if (!existing || !window.confirm('Withdraw your claim?')) return
    const { error: e } = await supabase.from('place_claims').update({ status: 'withdrawn' }).eq('id', existing.id)
    if (!e) setExisting({ ...existing, status: 'withdrawn' })
  }

  if (place === undefined || session === undefined) return <section className="cl"><div className="bz-skel" style={{ height: 120, borderRadius: 20 }} /></section>
  if (!place) return <EmptyState mark title="Place not found" action={<Link className="ui-btn ui-btn--primary" to="/explore">Back to Explore</Link>}>It may already be claimed, or the link is wrong.</EmptyState>

  const photo = place.photos?.[0]
  const card = (
    <div className="cl-place">
      {photo ? <img src={img(photo, 240)} alt={place.name} /> : <span className="cl-ini">{place.name.charAt(0)}</span>}
      <div>
        <b>{place.name}</b>
        <small><LocationRegular /> {[place.address, place.area].filter(Boolean).join(', ') || 'Lagos'}</small>
        {place.hours && <small><ClockRegular /> {place.hours}</small>}
      </div>
    </div>
  )

  return (
    <section className="cl">
      <header className="cl-top">
        <button className="ps-icon" aria-label="Back" onClick={() => goBack(navigate, `/explore/${id}`)}><ArrowLeftRegular /></button>
        <h1>Claim this business</h1>
      </header>

      {!session ? (
        <>
          {card}
          <EmptyState icon={<ShieldCheckmarkRegular />} title="Sign in to claim it" action={<Link className="ui-btn ui-btn--primary" to={`/auth?redirect=${encodeURIComponent(`/explore/${id}/claim`)}`}>Sign in or sign up</Link>}>
            Claims are tied to your Wanda account, so you can manage the business from there.
          </EmptyState>
        </>
      ) : existing && existing.status !== 'withdrawn' && existing.status !== 'rejected' ? (
        <div className="cl-done">
          {card}
          <span className="cl-done-ico"><CheckmarkCircleFilled /></span>
          <h2>{existing.status === 'approved' ? 'You manage this business now' : 'Claim sent'}</h2>
          <p>{existing.status === 'approved'
            ? 'Add your logo, prices and opening hours so customers know you.'
            : 'We check every claim by hand, usually within 2 working days. You’ll get a notification as soon as it’s done.'}</p>
          <div className="cl-row">
            {existing.status === 'approved'
              ? <Link className="ui-btn ui-btn--primary" to="/dashboard?tab=seller">Open my shop</Link>
              : <><Link className="ui-btn ui-btn--primary" to={`/explore/${id}`}>Back to the place</Link><button className="ui-btn" onClick={withdraw}>Withdraw claim</button></>}
          </div>
        </div>
      ) : (
        <>
          {existing?.status === 'rejected' && <p className="cl-warn">Your last claim wasn’t approved{existing.review_note ? `: ${existing.review_note}` : '.'} You can try again with clearer proof.</p>}
          <ol className="cl-steps" aria-label="Steps">
            {['Is it yours?', 'Proof'].map((s, i) => <li key={s} className={i === step ? 'on' : i < step ? 'done' : ''}><span>{i + 1}</span>{s}</li>)}
          </ol>

          {step === 0 && (
            <div className="cl-card">
              <h2>Is this your business?</h2>
              {card}
              <div className="cl-why">
                <span><EditRegular /> Keep the details, photos and hours right</span>
                <span><ChatRegular /> Reply to customers on Wanda</span>
                <span><PaymentRegular /> Take payments and post updates</span>
              </div>
              <label className="cl-label">Your role</label>
              <div className="cl-chips" role="radiogroup" aria-label="Your role">
                {ROLES.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.role === v} className={f.role === v ? 'on' : ''} onClick={() => set('role', v)}>{l}</button>)}
              </div>
              <label className="cl-label" htmlFor="cl-name">Your full name</label>
              <input id="cl-name" className="cl-input" value={f.full_name} maxLength={80} onChange={(e) => set('full_name', e.target.value)} autoComplete="name" />
              <label className="cl-label" htmlFor="cl-phone">Phone number</label>
              <input id="cl-phone" className="cl-input" type="tel" inputMode="tel" value={f.phone} maxLength={20} placeholder="0803 000 0000" onChange={(e) => set('phone', e.target.value)} autoComplete="tel" />
              <label className="cl-label" htmlFor="cl-email">Email <small>(optional)</small></label>
              <input id="cl-email" className="cl-input" type="email" value={f.email} maxLength={120} onChange={(e) => set('email', e.target.value)} autoComplete="email" />
              <p className="cl-fine">Only Wanda staff see these details. We may call to confirm.</p>
            </div>
          )}

          {step === 1 && (
            <div className="cl-card">
              <h2>Show us it’s yours</h2>
              <p className="cl-fine">Pick one. Your proof is stored privately and only used to check this claim.</p>
              <div className="cl-methods" role="radiogroup" aria-label="Proof">
                {METHODS.map((m) => (
                  <button key={m.id} type="button" role="radio" aria-checked={f.method === m.id} className={`cl-method ${f.method === m.id ? 'on' : ''}`} onClick={() => set('method', m.id)}>
                    <span className="cl-method-ico">{m.icon}</span>
                    <span><b>{m.title}</b><small>{m.hint}</small></span>
                  </button>
                ))}
              </div>
              {f.method === 'website' ? (
                <>
                  <label className="cl-label" htmlFor="cl-link">Link</label>
                  <input id="cl-link" className="cl-input" type="url" value={f.link} placeholder="https://instagram.com/yourbusiness" onChange={(e) => set('link', e.target.value)} />
                </>
              ) : (
                <label className={`cl-upload ${f.proof_url ? 'has' : ''}`}>
                  {f.method === 'document' ? <DocumentRegular /> : <CameraRegular />}
                  <span>{uploading ? 'Uploading…' : f.proof_url ? <><b>{f.proof_name}</b> · tap to replace</> : f.method === 'document' ? 'Upload a photo or PDF' : 'Take or choose a photo'}</span>
                  {f.proof_url && !uploading && <CheckmarkCircleFilled className="cl-ok" />}
                  <input type="file" hidden disabled={uploading}
                    accept={f.method === 'document' ? 'image/*,application/pdf,.pdf' : 'image/*'} capture={f.method === 'storefront' ? 'environment' : undefined}
                    onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; pickProof(file) }} />
                </label>
              )}
              <label className="cl-label" htmlFor="cl-note">Anything we should know? <small>(optional)</small></label>
              <textarea id="cl-note" className="cl-input" rows={3} maxLength={1000} value={f.note} onChange={(e) => set('note', e.target.value)} placeholder="e.g. We moved here in 2023; the sign says Mama’s Kitchen" />
            </div>
          )}

          {error && <p className="cl-error" role="alert">{error}</p>}
          <div className="cl-nav">
            {step > 0 && <button className="ui-btn" onClick={() => setStep(0)} disabled={busy}>Back</button>}
            {step === 0
              ? <button className="ui-btn ui-btn--primary" onClick={next}>Continue</button>
              : <button className="ui-btn ui-btn--primary" onClick={submit} disabled={busy || uploading}>{busy ? 'Sending…' : 'Send claim'}</button>}
          </div>
          <p className="cl-fine cl-center"><StoreMicrosoftRegular /> Not listed yet? <Link to="/list-your-business">Add a new business</Link></p>
        </>
      )}
    </section>
  )
}
