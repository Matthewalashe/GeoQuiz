import { useState, useEffect, useMemo, useRef } from 'react'
import { editImage } from '../lib/editImage.jsx'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { goBack } from '../lib/nav.js'
import {
  ArrowLeftRegular, ImageRegular, GlobeRegular, LockClosedRegular, LocationRegular, VideoRegular, PeopleRegular,
  AddRegular, DeleteRegular, ArrowUpRegular, ArrowDownRegular, CheckmarkCircleFilled, ShareRegular, CopyRegular,
  ArrowDownloadRegular, EyeRegular, TicketDiagonalRegular, WalletRegular, ChatRegular, DismissRegular,
  ShieldCheckmarkRegular, SaveRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { uploadFile } from '../lib/cms.js'
import { saveError } from '../lib/upload.js'
import { savedDeveloperCode, claimDeveloper } from '../lib/developers.js'
import DeveloperCodeField from './DeveloperCodeField.jsx'
import { shareLink, copyText, toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'
import { FIELD_TYPES, OPTION_TYPES, NUMERIC_TYPES, MAX_FIELDS, typeDefaults, newField, cleanFields, shortLink, ticketSales, myEventPayout, naira, TICKET_TAGS, tagColours } from '../lib/events.js'
import { LinksEditor, SponsorsEditor, PassDesigner } from './EventExtras.jsx'
import { cleanSponsors } from '../lib/eventExtras.js'
import { normalizePassStyle } from '../lib/passThemes.js'
import QRCode from './ui/QRCode.jsx'
import { keepFile, keptFile, forgetFile } from '../lib/keepFile.js'
import { useAccountDraft, loadAccountDraft, clearAccountDraft } from '../lib/accountDrafts.js'
import { qrPng } from '../lib/qr.js'
import { FieldInput } from './EventRegister.jsx'
import EventPayoutSetup from './EventPayoutSetup.jsx'
import './create.css'

const STEPS = ['Basics', 'When and where', 'Tickets', 'Registration', 'Extras', 'Review']
const EDIT_SECTIONS = 5 // everything but Review
const VENUES = [['physical', 'In person', LocationRegular], ['virtual', 'Online', VideoRegular], ['both', 'Both', GlobeRegular]]
const PRESETS = [
  { label: 'How old are you?', type: 'number', required: true, rule: { op: 'gte', value: 18, message: 'Sorry, this event is only for people aged 18 and over.' }, presetName: 'Age check (18+)' },
  { label: 'Phone number', type: 'phone', required: true },
  { label: 'Upload your ID (NIN slip, driver’s licence or passport)', type: 'file', required: true, presetName: 'ID or document upload' },
  { label: 'How did you hear about this event?', type: 'choice', options: ['Instagram', 'WhatsApp', 'A friend', 'Wanda', 'Other'] },
  { label: 'Dietary needs', type: 'text' },
  { label: 'T-shirt size', type: 'choice', options: ['S', 'M', 'L', 'XL', 'XXL'] },
  { label: 'Company or school', type: 'text' },
]
const DRAFT = 'wanda_event_draft'
// a new event's draft, or unsaved changes to one being edited; old drafts were the form alone
const draftKey = (editId) => (editId ? `${DRAFT}:${editId}` : DRAFT)
function readDraft(key) {
  try {
    const d = JSON.parse(localStorage.getItem(key) || 'null')
    if (!d) return null
    return d.form ? d : { form: d, step: 0 }
  } catch { return null }
}
function forgetDraft(key) {
  try { localStorage.removeItem(key) } catch { /* storage blocked */ }
  forgetFile(`${key}:image`); forgetFile(`${key}:logo`)
  clearAccountDraft('event', key === DRAFT ? '' : key.slice(DRAFT.length + 1)).catch(() => {})
}
const BLANK = {
  category: '', customCategory: '', title: '', description: '',
  venueType: 'physical', venueName: '', venueAddress: '', meetingLink: '',
  startDate: '', endDate: '', startTime: '', endTime: '',
  isFree: true, price: '', currency: 'NGN', payMode: 'wanda', paymentLink: '', maxCapacity: '',
  fields: [], visibility: 'public', requireApproval: false,
  asoEbiDetails: '', asoEbiLink: '', organizerName: '', sponsors: [{ name: '', link: '', logo: null }],
  links: {}, passStyle: { mode: 'theme', theme: 'wanda' },
  bankName: '', accountNumber: '', accountName: '', payNote: '',
  allowWaitlist: false, priceChangeOn: false, priceChange: '', priceChangeFrom: '', collectEmail: false, collectPhone: false,
  tiersOn: false, tiers: [],
}
const localDate = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

/** Bank details from events saved before they were stored as fields ("Bank · 0123456789 · Name\nnote", or free text). */
function legacyPay(link) {
  if (!link || /^https?:\/\//i.test(link.trim())) return {}
  const [first, ...rest] = String(link).split('\n')
  const parts = first.split(' · ')
  if (parts.length === 3) return { bank: parts[0], account_number: parts[1], account_name: parts[2], note: rest.join('\n') }
  const m = first.match(/^(.*?)[\s,:-]*(\d{10})[\s,:-]*(.*)$/)
  return m ? { bank: m[1].trim(), account_number: m[2], account_name: m[3].trim(), note: rest.join('\n') } : { note: link }
}

/** An event row as the wizard's form (for editing). */
function formFromEvent(ev) {
  const pd = ev.pay_details || legacyPay(ev.payment_link)
  return {
    ...BLANK,
    category: ev.category || '', title: ev.title || '', description: ev.description || '',
    venueType: ev.venue_type === 'hybrid' ? 'both' : ev.venue_type || 'physical', venueName: ev.venue_name || '', venueAddress: ev.venue_address || '', meetingLink: ev.meeting_link || '',
    startDate: localDate(ev.start_date), endDate: localDate(ev.end_date), startTime: ev.start_time || '', endTime: ev.end_time || '',
    isFree: !!ev.is_free, price: ev.price ? String(ev.price) : '', currency: ev.currency || 'NGN', payMode: 'wanda', paymentLink: ev.payment_link || '',
    maxCapacity: ev.max_capacity ? String(ev.max_capacity) : '',
    fields: (Array.isArray(ev.registration_fields) ? ev.registration_fields : []).map((f) => ({ ...f, options: f.options ? [...f.options] : undefined })),
    visibility: ev.visibility || 'public', requireApproval: !!ev.require_approval,
    asoEbiDetails: ev.aso_ebi_details || '', asoEbiLink: ev.aso_ebi_link || '', organizerName: ev.organizer_name || '',
    sponsors: Array.isArray(ev.sponsors) && ev.sponsors.length ? ev.sponsors : [{ name: '', logo: null }],
    links: ev.links || {}, passStyle: ev.pass_style || { mode: 'theme', theme: 'wanda' },
    bankName: pd.bank || '', accountNumber: pd.account_number || '', accountName: pd.account_name || '', payNote: pd.note || '',
    allowWaitlist: !!ev.allow_waitlist,
    priceChangeOn: !!ev.price_change, priceChange: ev.price_change?.price ? String(ev.price_change.price) : '', priceChangeFrom: localDate(ev.price_change?.from),
    collectEmail: !!ev.collect?.email, collectPhone: !!ev.collect?.phone,
    tiersOn: Array.isArray(ev.ticket_types) && ev.ticket_types.length > 0,
    tiers: (Array.isArray(ev.ticket_types) ? ev.ticket_types : []).map((t) => ({ id: t.id, name: t.name || '', price: t.price != null ? String(t.price) : '', qty: t.qty ? String(t.qty) : '', about: t.about || '', tag: t.tag || 'black' })),
  }
}

function slugify(title) {
  return `${title.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40)}-${Math.random().toString(36).slice(2, 8)}`
}
const todayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

const tierId = () => `t${Math.random().toString(36).slice(2, 8)}`
const newTier = (name = '', price = '', tag = 'black') => ({ id: tierId(), name, price, qty: '', about: '', tag })
/** Ticket types as saved on the event (empty ones dropped). */
const cleanTiers = (tiers) => tiers.filter((t) => t.name.trim()).map((t) => ({
  id: t.id, name: t.name.trim().slice(0, 40), price: Math.max(0, Math.round(Number(t.price) || 0)),
  ...(Number(t.qty) >= 1 ? { qty: Math.round(Number(t.qty)) } : {}), ...(t.about.trim() ? { about: t.about.trim().slice(0, 140) } : {}), tag: t.tag || 'black',
}))
/** What's wrong with the ticket types, or null. */
function tiersProblem(tiers) {
  const list = tiers.filter((t) => t.name.trim() || String(t.price).trim())
  if (!list.length) return 'Add at least one ticket type'
  if (list.some((t) => !t.name.trim())) return 'Every ticket type needs a name'
  const names = list.map((t) => t.name.trim().toLowerCase())
  if (new Set(names).size !== names.length) return 'Two ticket types have the same name'
  const bad = list.find((t) => String(t.price).trim() === '' || Number(t.price) < 0 || (Number(t.price) > 0 && Number(t.price) < 100))
  if (bad) return `Set the price of “${bad.name.trim()}” (0 for free, or ₦100 and up)`
  if (!list.some((t) => Number(t.price) > 0)) return 'At least one ticket type needs a price, or choose Free above'
  const q = list.find((t) => t.qty && !(Number(t.qty) >= 1))
  if (q) return `“${q.name.trim()}”: how many must be 1 or more`
  return null
}

/** Ticket types: Regular, VIP, Table for 4… each with its price, how many, what's included and a colour tag. */
function TicketTypesEditor({ tiers, onChange, commission }) {
  const set = (i, k, v) => onChange(tiers.map((t, j) => (j === i ? { ...t, [k]: v } : t)))
  return (
    <div className="ce-tiers">
      {tiers.map((t, i) => {
        const [bg, ink] = tagColours(t.tag)
        const priced = String(t.price).trim() !== ''
        return (
          <div className="ce-tier" key={t.id}>
            <div className="ce-tier-head">
              <span className="ce-tier-chip" style={{ background: bg, color: ink }}>{t.name.trim() || `Ticket ${i + 1}`}</span>
              <span className="ce-tier-price">{priced ? (Number(t.price) === 0 ? 'Free' : naira(Number(t.price))) : ''}</span>
              {tiers.length > 1 && <button type="button" className="ce-tier-x" aria-label={`Remove ${t.name || 'this ticket type'}`} onClick={() => onChange(tiers.filter((_, j) => j !== i))}><DeleteRegular /></button>}
            </div>
            <div className="ce-two">
              <label className="ce-f"><span>Name</span><input className="ce-in" maxLength={40} placeholder={['Regular', 'VIP', 'Table for 4'][i] || 'Early bird'} value={t.name} onChange={(e) => set(i, 'name', e.target.value)} /></label>
              <label className="ce-f"><span>Price</span><span className="ce-money"><i>₦</i><input className="ce-in" type="number" inputMode="numeric" min="0" placeholder="0 for free" value={t.price} onChange={(e) => set(i, 'price', e.target.value)} /></span></label>
            </div>
            <div className="ce-two">
              <label className="ce-f"><span>How many (optional)</span><input className="ce-in" type="number" inputMode="numeric" min="1" placeholder="No limit" value={t.qty} onChange={(e) => set(i, 'qty', e.target.value)} /></label>
              <div className="ce-f"><span>Tag colour</span>
                <div className="ce-swatches" role="radiogroup" aria-label="Tag colour">
                  {Object.entries(TICKET_TAGS).map(([k, [c]]) => <button key={k} type="button" role="radio" aria-checked={t.tag === k} aria-label={k} className={t.tag === k ? 'on' : ''} style={{ background: c }} onClick={() => set(i, 'tag', k)} />)}
                </div>
              </div>
            </div>
            <label className="ce-f"><span>What’s included (optional)</span><input className="ce-in" maxLength={140} placeholder="e.g. Front rows, a welcome drink, fast entry" value={t.about} onChange={(e) => set(i, 'about', e.target.value)} /></label>
            {Number(t.price) >= 100 && <small className="ce-hint">You receive about {naira(Number(t.price) * (1 - commission / 100))} per {t.name.trim() || 'ticket'}.</small>}
          </div>
        )
      })}
      {tiers.length < 8 && <button type="button" className="ce-add" onClick={() => onChange([...tiers, newTier('', '', Object.keys(TICKET_TAGS)[tiers.length % 6])])}><AddRegular /> Add a ticket type</button>}
    </div>
  )
}

/** One question in the organiser's registration form. */
export function QuestionEditor({ field, index, count, onChange, onRemove, onMove, onDuplicate, earlier = [] }) {
  const set = (k, v) => onChange({ ...field, [k]: v })
  const hasOptions = OPTION_TYPES.includes(field.type)
  const [logic, setLogic] = useState(!!(field.rule || field.show_if))
  const [showHelp, setShowHelp] = useState(!!field.help)
  const canRule = NUMERIC_TYPES.includes(field.type) || field.type === 'date' || hasOptions
  const conditionals = earlier.filter((q) => OPTION_TYPES.includes(q.type) && q.options?.some((o) => o.trim()))
  const changeType = (type) => {
    const { options, min, max, minLabel, maxLabel, other, rule, ...rest } = field // eslint-disable-line no-unused-vars
    onChange({ ...rest, type, ...typeDefaults(type, field), ...(type === 'section' ? { required: false } : {}) })
  }
  const tools = (
    <div className="cq-tools">
      <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)}><ArrowUpRegular /></button>
      <button type="button" aria-label="Move down" disabled={index === count - 1} onClick={() => onMove(1)}><ArrowDownRegular /></button>
      {onDuplicate && <button type="button" aria-label="Duplicate" onClick={onDuplicate}><CopyRegular /></button>}
      <button type="button" aria-label="Delete" onClick={onRemove}><DeleteRegular /></button>
    </div>
  )
  // a section starts a new page of the form: a title and a short description
  if (field.type === 'section') {
    return (
      <div className="cq cq--section">
        <div className="cq-sec-tag">New page</div>
        <input className="cq-label" placeholder="Section title, e.g. About you" maxLength={160} value={field.label} onChange={(e) => set('label', e.target.value)} aria-label="Section title" />
        <textarea className="cq-help" rows={2} maxLength={400} placeholder="Description (optional)" value={field.help || ''} onChange={(e) => set('help', e.target.value)} />
        <div className="cq-row">
          <select value={field.type} aria-label="Type" onChange={(e) => changeType(e.target.value)}>
            {FIELD_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {tools}
      </div>
    )
  }
  const rule = field.rule || null
  const setRule = (patch) => set('rule', patch === null ? null : { message: '', ...(rule || {}), ...patch })
  const dep = conditionals.find((q) => q.id === field.show_if?.id)
  return (
    <div className="cq">
      <div className="cq-top">
        <span className="cq-n">{index + 1}</span>
        <input className="cq-label" placeholder="Question" maxLength={160} value={field.label} onChange={(e) => set('label', e.target.value)} aria-label={`Question ${index + 1}`} />
      </div>
      {showHelp
        ? <textarea className="cq-help" rows={2} maxLength={400} placeholder="Description (optional): help people answer" value={field.help || ''} onChange={(e) => set('help', e.target.value)} />
        : <button type="button" className="cq-add-opt" onClick={() => setShowHelp(true)}><AddRegular /> Add a description</button>}
      <div className="cq-row">
        <select value={field.type} aria-label="Answer type" onChange={(e) => changeType(e.target.value)}>
          {FIELD_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <label className="cq-req"><input type="checkbox" checked={!!field.required} onChange={(e) => set('required', e.target.checked)} /> Required</label>
      </div>
      {hasOptions && (
        <div className="cq-opts">
          {field.options.map((o, i) => (
            <div key={i} className="cq-opt">
              {field.type === 'select' ? <span className="cq-num" aria-hidden="true">{i + 1}.</span> : <i className={field.type === 'multi' ? 'sq' : ''} aria-hidden="true" />}
              <input placeholder={`Option ${i + 1}`} maxLength={80} value={o} onChange={(e) => set('options', field.options.map((x, j) => (j === i ? e.target.value : x)))} />
              {field.options.length > 2 && <button type="button" aria-label="Remove option" onClick={() => set('options', field.options.filter((_, j) => j !== i))}><DismissRegular /></button>}
            </div>
          ))}
          {field.other && (
            <div className="cq-opt cq-opt--other">
              <i className={field.type === 'multi' ? 'sq' : ''} aria-hidden="true" />
              <span>Other: people type their own answer</span>
              <button type="button" aria-label="Remove Other" onClick={() => set('other', false)}><DismissRegular /></button>
            </div>
          )}
          <div className="cq-opt-adds">
            {field.options.length < (field.type === 'select' ? 60 : 20) && <button type="button" className="cq-add-opt" onClick={() => set('options', [...field.options, ''])}><AddRegular /> Add option</button>}
            {field.type !== 'select' && !field.other && <button type="button" className="cq-add-opt" onClick={() => set('other', true)}><AddRegular /> Add “Other”</button>}
          </div>
        </div>
      )}
      {field.type === 'scale' && (
        <div className="cq-scale">
          <div className="cq-inline">
            <select value={field.min ?? 1} aria-label="From" onChange={(e) => set('min', Number(e.target.value))}>{[0, 1].map((n) => <option key={n} value={n}>{n}</option>)}</select>
            <span>to</span>
            <select value={field.max ?? 5} aria-label="To" onChange={(e) => set('max', Number(e.target.value))}>{[2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={n}>{n}</option>)}</select>
          </div>
          <div className="cq-scale-labels">
            <label><span>{field.min ?? 1}</span><input maxLength={40} placeholder="Label (optional), e.g. Not likely" value={field.minLabel || ''} onChange={(e) => set('minLabel', e.target.value)} /></label>
            <label><span>{field.max ?? 5}</span><input maxLength={40} placeholder="Label (optional), e.g. Very likely" value={field.maxLabel || ''} onChange={(e) => set('maxLabel', e.target.value)} /></label>
          </div>
        </div>
      )}
      {field.type === 'rating' && (
        <div className="cq-inline">
          <span>Stars</span>
          <select value={field.max ?? 5} aria-label="Number of stars" onChange={(e) => set('max', Number(e.target.value))}>{[3, 4, 5, 6, 7, 8, 9, 10].map((n) => <option key={n} value={n}>{n}</option>)}</select>
        </div>
      )}
      {(canRule || conditionals.length > 0) && (
        <button type="button" className="cq-logic-btn" aria-expanded={logic} onClick={() => setLogic((v) => !v)}>
          {logic ? 'Hide rules' : field.rule || field.show_if ? 'Rules on · edit' : 'Add a rule (age limit, who can continue, show only if…)'}
        </button>
      )}
      {logic && (
        <div className="cq-logic">
          {canRule && (
            <div className="cq-rule">
              <b>Who can continue</b>
              {NUMERIC_TYPES.includes(field.type) && (
                <div className="cq-inline">
                  <select value={rule?.op || ''} onChange={(e) => setRule(e.target.value ? { op: e.target.value, value: rule?.value ?? 18 } : null)} aria-label="Rule">
                    <option value="">Anyone</option><option value="gte">Answer is at least</option><option value="lte">Answer is at most</option>
                  </select>
                  {rule?.op && <input type="number" inputMode="numeric" value={rule.value ?? ''} onChange={(e) => setRule({ value: e.target.value })} aria-label="Limit" />}
                </div>
              )}
              {field.type === 'date' && (
                <div className="cq-inline">
                  <select value={rule?.op || ''} onChange={(e) => setRule(e.target.value ? { op: e.target.value, value: rule?.value ?? 18 } : null)} aria-label="Rule">
                    <option value="">Anyone</option><option value="age_gte">Age is at least</option><option value="age_lte">Age is at most</option>
                  </select>
                  {rule?.op && <><input type="number" inputMode="numeric" value={rule.value ?? ''} onChange={(e) => setRule({ value: e.target.value })} aria-label="Age" /><span>years (from date of birth)</span></>}
                </div>
              )}
              {hasOptions && (
                <div className="cq-allowed">
                  <label className="cq-req"><input type="checkbox" checked={rule?.op === 'in'} onChange={(e) => setRule(e.target.checked ? { op: 'in', values: field.options.filter((o) => o.trim()) } : null)} /> Only some answers can continue</label>
                  {rule?.op === 'in' && field.options.filter((o) => o.trim()).map((o) => (
                    <label key={o} className="cq-chip"><input type="checkbox" checked={rule.values?.includes(o)} onChange={(e) => setRule({ values: e.target.checked ? [...(rule.values || []), o] : (rule.values || []).filter((x) => x !== o) })} /> {o}</label>
                  ))}
                </div>
              )}
              {rule?.op && (
                <label className="cq-msg-f">
                  <span>What people who can’t continue see</span>
                  <textarea className="cq-msg" rows={2} maxLength={200} value={rule.message || ''} placeholder="e.g. Sorry, this event is only for people aged 18 and over." onChange={(e) => setRule({ message: e.target.value })} />
                </label>
              )}
            </div>
          )}
          {conditionals.length > 0 && (
            <div className="cq-rule">
              <b>Show this question</b>
              <div className="cq-inline">
                <select value={field.show_if?.id || ''} onChange={(e) => set('show_if', e.target.value ? { id: e.target.value, in: [] } : null)} aria-label="Show only if">
                  <option value="">Always</option>
                  {conditionals.map((q) => <option key={q.id} value={q.id}>Only if “{(q.label || 'Untitled').slice(0, 40)}” is…</option>)}
                </select>
              </div>
              {dep && (
                <div className="cq-allowed">
                  {dep.options.filter((o) => o.trim()).map((o) => (
                    <label key={o} className="cq-chip"><input type="checkbox" checked={field.show_if.in?.includes(o)} onChange={(e) => set('show_if', { id: dep.id, in: e.target.checked ? [...(field.show_if.in || []), o] : field.show_if.in.filter((x) => x !== o) })} /> {o}</label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
      {tools}
    </div>
  )
}

/** After publishing: the link and QR code to share. */
function Published({ event, onAnother }) {
  const url = shortLink(event)
  const share = () => { trackFeature('event.share', { from: 'create' }); shareLink({ title: event.title, text: 'Join me. RSVP on Wanda:', url }) }
  const download = () => { const a = Object.assign(document.createElement('a'), { href: qrPng(url), download: `${event.slug}-qr.png` }); document.body.appendChild(a); a.click(); a.remove() }
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${event.title}\n${event.when}\n\nRSVP on Wanda: ${url}`)}`
  return (
    <div className="ce ce-done">
      <span className="ce-burst" aria-hidden="true"><CheckmarkCircleFilled /></span>
      <h1>Your event is live</h1>
      <p className="ce-lead">{event.title}<br /><small>{event.when}</small></p>
      <div className="ce-qr">
        <QRCode value={url} size={200} label="QR code for your event" />
        <small>Print it on your flyer or put it on a screen at the venue. It opens the RSVP page.</small>
      </div>
      <button type="button" className="ce-link" onClick={() => copyText(url, 'Link copied')}>
        <span>{url.replace('https://', '')}</span><CopyRegular />
      </button>
      <div className="ce-share">
        <button type="button" className="ui-btn ui-btn--primary" onClick={share}><ShareRegular /> Share</button>
        <a className="ui-btn" href={whatsapp} target="_blank" rel="noopener noreferrer"><ChatRegular /> WhatsApp</a>
        <button type="button" className="ui-btn" onClick={download}><ArrowDownloadRegular /> Save QR</button>
      </div>
      <div className="ce-next">
        <Link className="ui-btn" to={`/pass/${event.slug}/manage`}>Manage event</Link>
        <button type="button" className="ui-btn" onClick={onAnother}><AddRegular /> Create another</button>
      </div>
    </div>
  )
}

export default function CreateEvent() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const editId = params.get('edit')
  const key = draftKey(editId)
  const [step, setStep] = useState(() => (editId ? 0 : Math.min(Math.max(readDraft(DRAFT)?.step || 0, 0), STEPS.length - 1)))
  const [categories, setCategories] = useState([])
  const [session, setSession] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [image, setImage] = useState(null)
  const [logo, setLogo] = useState(null)
  const [preview, setPreview] = useState(false)
  const [sales, setSales] = useState({ enabled: false, commission: 5 })
  const [payout, setPayout] = useState(undefined)
  const [done, setDone] = useState(null)
  const [editing, setEditing] = useState(editId ? undefined : null) // the event being edited
  const [soldTickets, setSoldTickets] = useState(0)
  const [form, setForm] = useState(() => {
    if (editId) return BLANK
    const draft = readDraft(DRAFT)?.form || null
    const date = params.get('date')
    return { ...BLANK, ...(draft || {}), ...(date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? { startDate: date } : {}), developerCode: savedDeveloperCode() || draft?.developerCode || '' }
  })

  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => {
      setSession(data?.session)
      if (!data?.session) navigate(`/auth?redirect=${encodeURIComponent(`/pass/create${window.location.search}`)}`, { replace: true })
    })
    supabase?.from('event_categories').select('name').order('name').then(({ data }) => setCategories((data || []).map((c) => c.name)))
    ticketSales().then(setSales)
    myEventPayout().then(setPayout).catch(() => setPayout(null))
  }, [navigate])

  // editing: load the event into the form (the organiser and co-admins can save; the database checks)
  useEffect(() => {
    if (!editId || !supabase) return
    let live = true
    supabase.from('events').select('*').eq('id', editId).maybeSingle().then(async ({ data }) => {
      if (!live) return
      if (!data) { setEditing(null); toast('That event couldn’t be opened for editing'); navigate('/dashboard?tab=events'); return }
      setEditing(data)
      const local = readDraft(draftKey(editId))
      const remote = await loadAccountDraft('event', editId).catch(() => null)
      if (!live) return
      const kept = remote?.form && (!local || (local.at || 0) < remote.at) ? remote : local
      const loaded = formFromEvent(data)
      baseline.current = JSON.stringify(loaded)
      setForm(kept ? { ...loaded, ...kept.form } : loaded)
      if (kept) { setStep(Math.min(kept.step || 0, EDIT_SECTIONS - 1)); toast('We kept your unsaved changes') }
      const { count } = await supabase.from('event_rsvps').select('id', { count: 'exact', head: true }).eq('event_id', data.id).eq('payment_status', 'paid')
      if (live) setSoldTickets(count || 0)
    })
    return () => { live = false }
  }, [editId, navigate])

  // keep everything on this device as it's typed, so a phone that reloads the page (switching apps,
  // opening the camera) brings it all back: the form, the step, and the picked photos.
  // Editing keeps only unsaved changes, once the event has loaded.
  const baseline = useRef(null)
  useEffect(() => {
    if (done || (editId && !editing)) return
    const data = JSON.stringify(form)
    try {
      if (editId && data === baseline.current) localStorage.removeItem(key)
      else localStorage.setItem(key, JSON.stringify({ form, step, at: Date.now() }))
    } catch { /* storage full or blocked */ }
  }, [form, step, done, editId, editing, key])
  // photos: bring back what was picked before a reload, then keep each new pick
  const filesBack = useRef(false)
  useEffect(() => {
    let live = true
    Promise.all([keptFile(`${key}:image`), keptFile(`${key}:logo`)]).then(([img, lg]) => {
      if (!live) return
      if (img) setImage((cur) => cur || img)
      if (lg) setLogo((cur) => cur || lg)
      filesBack.current = true
    })
    return () => { live = false }
  }, [key])
  useEffect(() => { if (filesBack.current && !done) keepFile(`${key}:image`, image) }, [image, key, done])
  useEffect(() => { if (filesBack.current && !done) keepFile(`${key}:logo`, logo) }, [logo, key, done])
  // say so when a new event's draft came back
  useEffect(() => {
    if (editId) return
    const d = readDraft(DRAFT)
    if (d && (d.form.title || d.form.description || d.step)) toast('Welcome back. Your event is just as you left it.')
  }, [editId])

  const started = !done && (editId ? !!editing && JSON.stringify(form) !== JSON.stringify(formFromEvent(editing)) : !!(step || JSON.stringify({ ...form, developerCode: '' }) !== JSON.stringify({ ...BLANK, developerCode: '' })))
  const saveNow = useAccountDraft('event', editId || '', started ? { form, step } : null, form.title || editing?.title || 'Untitled event')
  // a new event: the account's copy comes back when it's newer than this phone's (another phone, or the phone lost it)
  useEffect(() => {
    if (editId || !session) return undefined
    let live = true
    loadAccountDraft('event', '').then((d) => {
      if (!live || !d?.form) return
      const local = readDraft(DRAFT)
      if (local && (local.at || 0) >= d.at) return
      setForm({ ...BLANK, ...d.form })
      setStep(Math.min(Math.max(d.step || 0, 0), STEPS.length - 1))
      toast('Welcome back. Your event is just as you left it.')
    }).catch(() => {})
    return () => { live = false }
  }, [editId, session])
  async function later() {
    if (!started) { toast('Nothing to save yet'); return }
    const ok = await saveNow()
    toast(ok ? 'Saved. Continue anytime from your dashboard.' : 'Saved on this phone. Open the form again to continue.')
    navigate(editing ? `/pass/${editing.slug}/manage` : '/dashboard?tab=events')
  }

  const update = (k, v) => setForm((p) => ({ ...p, [k]: v }))
  // paid tickets are always sold on Wanda (card, transfer or USSD through Wanda's checkout)
  const sellOnWanda = !form.isFree && sales.enabled
  const fields = form.fields
  const setFields = (f) => update('fields', f)
  const newImageUrl = useMemo(() => (image ? URL.createObjectURL(image) : null), [image])
  const newLogoUrl = useMemo(() => (logo ? URL.createObjectURL(logo) : null), [logo])
  const imageUrl = newImageUrl || editing?.image_url || null
  const logoUrl = newLogoUrl || editing?.organizer_logo_url || null
  useEffect(() => () => { if (newImageUrl) URL.revokeObjectURL(newImageUrl) }, [newImageUrl])
  useEffect(() => () => { if (newLogoUrl) URL.revokeObjectURL(newLogoUrl) }, [newLogoUrl])

  const problemAt = (step) => {
    if (step === 0) {
      if ((form.category === '_custom' ? form.customCategory.trim() : form.category) === '') return 'Pick a category'
      if (form.title.trim().length < 3) return 'Give your event a name'
    }
    if (step === 1) {
      if (!form.startDate) return 'Pick a start date'
      if (form.startDate < todayKey() && !(editing && form.startDate === localDate(editing.start_date))) return 'The start date has passed'
      if (form.endDate && form.endDate < form.startDate) return 'The end date is before the start'
      if (form.venueType !== 'virtual' && !form.venueName.trim()) return 'Add the venue'
      if (form.venueType !== 'physical' && !/^https?:\/\/\S+\.\S+/.test(form.meetingLink.trim())) return 'Add the meeting link (starting with https://)'
    }
    if (step === 2 && !form.isFree && !sales.enabled) return 'Paid tickets are being switched on. Try again shortly, or make it free for now.'
    if (step === 2 && !form.isFree) {
      const p = Number(form.price)
      const tiered = sellOnWanda && form.tiersOn
      if (tiered) { const tp = tiersProblem(form.tiers); if (tp) return tp }
      if (!tiered && !(p > 0)) return 'Set the ticket price'
      if (!tiered && sellOnWanda && p < 100) return 'Tickets sold on Wanda start at ₦100'
      if (sellOnWanda && !payout) return 'Connect the bank account for ticket sales'
      if (form.maxCapacity && !(Number(form.maxCapacity) >= 1)) return 'Capacity must be 1 or more'
      if (!tiered && form.priceChangeOn && (!(Number(form.priceChange) > 0) || !form.priceChangeFrom)) return 'Set the new price and the date it starts'
    }
    if (step === 2 && editing && soldTickets > 0 && (form.isFree || !sellOnWanda) && editing.pay_in_app) return 'Tickets have been sold on Wanda, so payment stays on Wanda'
    if (step === 3) {
      const bad = fields.find((f) => !f.label.trim() || ((f.type === 'choice' || f.type === 'multi') && f.options.filter((o) => o.trim()).length < 2))
      if (bad) return !bad.label.trim() ? 'Every question needs a title (or delete it)' : `“${bad.label}” needs at least two options`
    }
    return null
  }
  const problem = problemAt(step)

  async function publish() {
    if (!session) return navigate('/auth?redirect=/pass/create')
    setSubmitting(true)
    setError(null)
    try {
      // a long form can outlast the sign-in: check it (the draft is kept on this device) before uploading anything
      const { data: live } = await supabase.auth.getSession()
      if (!live?.session) throw new Error('JWT expired')
      const imageUrlUp = image ? await uploadFile(image, 'events') : null
      const logoUrlUp = logo ? await uploadFile(logo, 'events') : null
      const cat = form.category === '_custom' ? form.customCategory.trim() : form.category
      if (form.category === '_custom' && cat) {
        await supabase.from('event_categories').upsert({ name: cat, is_custom: true, created_by: session.user.id }, { onConflict: 'name' })
      }
      const slug = editing ? editing.slug : slugify(form.title)
      const sponsors = cleanSponsors(form.sponsors)
      const links = Object.fromEntries(Object.entries(form.links || {}).map(([k, v]) => [k, String(v || '').trim()]).filter(([, v]) => v))
      const questions = cleanFields(fields)
      const tiers = sellOnWanda && form.tiersOn ? cleanTiers(form.tiers) : []
      const fromPrice = tiers.length ? Math.min(...tiers.map((t) => t.price).filter((n) => n > 0)) : null
      const row = {
        ...(editing ? {} : { organizer_id: session.user.id, slug }),
        title: form.title.trim(),
        description: form.description.trim() || null,
        category: cat,
        ...(imageUrlUp || !editing ? { image_url: imageUrlUp } : {}),
        venue_type: form.venueType,
        venue_name: form.venueType === 'virtual' ? null : form.venueName.trim() || null,
        venue_address: form.venueType === 'virtual' ? null : form.venueAddress.trim() || null,
        meeting_link: form.venueType === 'physical' ? null : form.meetingLink.trim() || null,
        start_date: new Date(`${form.startDate}T${form.startTime || '00:00'}`).toISOString(),
        end_date: form.endDate ? new Date(`${form.endDate}T${form.endTime || '23:59'}`).toISOString() : null,
        start_time: form.startTime || null,
        end_time: form.endTime || null,
        is_free: form.isFree,
        price: form.isFree ? null : fromPrice ?? Number(form.price),
        ...(tiers.length || editing ? { ticket_types: tiers } : {}),
        currency: sellOnWanda ? 'NGN' : form.currency,
        // organiser-collected: structured bank details (shown in the app with copy buttons); the text copy is for older app versions
        payment_link: form.isFree || sellOnWanda ? null : `${form.bankName.trim()} · ${form.accountNumber.replace(/\s/g, '')} · ${form.accountName.trim()}${form.payNote.trim() ? `\n${form.payNote.trim()}` : ''}`,
        ...(form.isFree || sellOnWanda ? {} : { pay_details: { bank: form.bankName.trim(), account_number: form.accountNumber.replace(/\s/g, ''), account_name: form.accountName.trim(), note: form.payNote.trim() || null } }),
        max_capacity: form.maxCapacity ? parseInt(form.maxCapacity, 10) : null,
        visibility: form.visibility,
        aso_ebi_details: form.asoEbiDetails.trim() || null,
        aso_ebi_link: form.asoEbiLink.trim() || null,
        organizer_name: form.organizerName.trim() || null,
        ...(logoUrlUp || !editing ? { organizer_logo_url: logoUrlUp } : {}),
        sponsors: sponsors.length ? sponsors : null,
        ...(editing ? {} : { status: 'published' }),
        // only sent when used (or when editing, so a question can be removed), for older databases
        ...(questions.length || editing ? { registration_fields: questions } : {}),
        ...(sellOnWanda || editing ? { pay_in_app: sellOnWanda } : {}),
        ...((form.requireApproval && !sellOnWanda) || editing ? { require_approval: !!form.requireApproval && !sellOnWanda } : {}),
        ...(Object.keys(links).length || editing ? { links: Object.keys(links).length ? links : null } : {}),
        pass_style: normalizePassStyle(form.passStyle),
        allow_waitlist: !!form.allowWaitlist && !sellOnWanda,
        price_change: !form.isFree && !tiers.length && form.priceChangeOn && Number(form.priceChange) > 0 && form.priceChangeFrom
          ? { price: Math.round(Number(form.priceChange)), from: new Date(`${form.priceChangeFrom}T00:00`).toISOString() } : null,
        collect: { ...(form.collectEmail ? { email: true } : {}), ...(form.collectPhone ? { phone: true } : {}) },
        ...(editing ? { updated_at: new Date().toISOString() } : {}),
      }
      if (editing && (form.isFree || sellOnWanda)) { row.pay_details = null }
      const write = (x) => (editing ? supabase.from('events').update(x).eq('id', editing.id) : supabase.from('events').insert(x))
      let { error: e } = await write(row)
      // older databases: save without the newer options
      if (e && /ticket_types/i.test(e.message)) {
        if (tiers.length) throw new Error('Ticket types are being switched on. Try again shortly, or use one price for now.')
        delete row.ticket_types
        ;({ error: e } = await write(row))
      }
      if (e && /links|pass_style|pay_details|allow_waitlist|price_change|collect/i.test(e.message)) {
        ;['links', 'pass_style', 'pay_details', 'allow_waitlist', 'price_change', 'collect'].forEach((k) => delete row[k])
        ;({ error: e } = await write(row))
      }
      if (e) {
        if (/registration_fields|pay_in_app|require_approval|column/i.test(e.message)) throw new Error('Questions and ticket sales are being switched on. Try again shortly, or publish without them.')
        throw e
      }
      if (editing) {
        forgetDraft(key)
        trackFeature('event.edited', { questions: questions.length })
        toast('Changes saved')
        navigate(`/pass/${editing.slug}/manage`)
        return
      }
      forgetDraft(DRAFT)
      trackFeature('event.created', { questions: questions.length, paid: !form.isFree, in_app: sellOnWanda })
      const d = new Date(`${form.startDate}T${form.startTime || '00:00'}`)
      const { data: made } = await supabase.from('events').select('id, short_code').eq('slug', slug).maybeSingle()
      // brought by a business developer: link the event to them (never stops the publish)
      if (made?.id && form.developerCode) await claimDeveloper('event', made.id, form.developerCode)
      setDone({ slug, short_code: made?.short_code, title: row.title, when: d.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long' }) + (form.startTime ? `, ${d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' })}` : '') })
      window.scrollTo(0, 0)
    } catch (e) {
      setError(saveError(e, 'Your event'))
    }
    setSubmitting(false)
  }

  if (editing === undefined) return <div className="ce"><div className="ed-skel" style={{ height: 320, borderRadius: 24 }} /></div>
  if (done) return <Published event={done} onAnother={() => { setDone(null); setForm(BLANK); setImage(null); setLogo(null); setStep(0) }} />

  const next = () => { if (problem) { toast(problem); return } setStep((s) => s + 1); window.scrollTo(0, 0) }
  const back = () => (step > 0 ? setStep((s) => s - 1) : goBack(navigate, '/pass'))
  // editing: every section is open, and saving checks them all
  function saveEdits() {
    for (let i = 0; i < EDIT_SECTIONS; i++) {
      const p = problemAt(i)
      if (p) { setStep(i); toast(p); window.scrollTo(0, 0); return }
    }
    publish()
  }
  const moveField = (i, dir) => { const f = [...fields]; const [x] = f.splice(i, 1); f.splice(i + dir, 0, x); setFields(f) }
  const startLabel = form.startDate ? new Date(`${form.startDate}T${form.startTime || '00:00'}`).toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''

  return (
    <div className="ce">
      {editing ? (
        <>
          <header className="ce-top">
            <button className="ce-icon" aria-label="Back to Manage event" onClick={() => navigate(`/pass/${editing.slug}/manage`)}><ArrowLeftRegular /></button>
            <span><small>Edit event</small><b>{form.title || editing.title}</b></span>
            {started && <button type="button" className="ce-later" onClick={later}><SaveRegular /> Save for later</button>}
          </header>
          <nav className="ce-sections" role="tablist" aria-label="Sections">
            {STEPS.slice(0, EDIT_SECTIONS).map((l, i) => <button key={l} type="button" role="tab" aria-selected={step === i} className={step === i ? 'on' : ''} onClick={() => { setStep(i); window.scrollTo(0, 0) }}>{l}</button>)}
          </nav>
        </>
      ) : (
        <>
          <header className="ce-top">
            <button className="ce-icon" aria-label={step ? 'Back' : 'Close'} onClick={back}><ArrowLeftRegular /></button>
            <span><small>Step {step + 1} of {STEPS.length}</small><b>{STEPS[step]}</b></span>
            <button type="button" className="ce-later" onClick={later}><SaveRegular /> Save for later</button>
          </header>
          <div className="ce-bar" aria-hidden="true"><i style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} /></div>
        </>
      )}

      {step === 0 && (
        <section className="ce-step">
          <h1>{editing ? 'Edit your event' : 'What are you hosting?'}</h1>
          <div className="ce-chips" role="radiogroup" aria-label="Category">
            {[...new Set([...categories, ...(form.category && form.category !== '_custom' ? [form.category] : [])]), '_custom'].map((c) => (
              <button key={c} type="button" role="radio" aria-checked={form.category === c} className={form.category === c ? 'on' : ''} onClick={() => update('category', c)}>{c === '_custom' ? 'Something else' : c}</button>
            ))}
          </div>
          {form.category === '_custom' && <input className="ce-in" placeholder="Type the category, e.g. Brunch, Pool party" maxLength={40} value={form.customCategory} onChange={(e) => update('customCategory', e.target.value)} />}
          <label className="ce-f"><span>Event name</span><input className="ce-in ce-in--lg" placeholder="Give it a name people will remember" maxLength={80} value={form.title} onChange={(e) => update('title', e.target.value)} /></label>
          <label className="ce-f"><span>About (optional)</span><textarea className="ce-in" rows={4} maxLength={2000} placeholder="What should guests expect? Dress code, line-up, what to bring…" value={form.description} onChange={(e) => update('description', e.target.value)} /></label>
          <label className={`ce-poster ${imageUrl ? 'has' : ''}`}>
            {imageUrl ? <img src={imageUrl} alt="Event poster preview" /> : <span><ImageRegular /><b>Add a poster or photo</b><small>Events with a poster get far more RSVPs</small></span>}
            <input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; const ed = f && await editImage(f, { title: 'Event image', ratios: ['original', '4:5', '1:1', '16:9'], ratio: 'original' }); if (ed) setImage(ed) }} />
          </label>
        </section>
      )}

      {step === 1 && (
        <section className="ce-step">
          <h1>When and where?</h1>
          <div className="ce-two">
            <label className="ce-f"><span>Starts</span><input className="ce-in" type="date" min={todayKey()} value={form.startDate} onChange={(e) => update('startDate', e.target.value)} /></label>
            <label className="ce-f"><span>Time</span><input className="ce-in" type="time" value={form.startTime} onChange={(e) => update('startTime', e.target.value)} /></label>
            <label className="ce-f"><span>Ends (optional)</span><input className="ce-in" type="date" min={form.startDate || todayKey()} value={form.endDate} onChange={(e) => update('endDate', e.target.value)} /></label>
            <label className="ce-f"><span>Time</span><input className="ce-in" type="time" value={form.endTime} onChange={(e) => update('endTime', e.target.value)} /></label>
          </div>
          <div className="ce-seg" role="radiogroup" aria-label="Venue type">
            {VENUES.map(([v, l, Icon]) => <button key={v} type="button" role="radio" aria-checked={form.venueType === v} className={form.venueType === v ? 'on' : ''} onClick={() => update('venueType', v)}><Icon /> {l}</button>)}
          </div>
          {form.venueType !== 'virtual' && (
            <>
              <label className="ce-f"><span>Venue</span><input className="ce-in" placeholder="e.g. Muri Okunola Park" maxLength={120} value={form.venueName} onChange={(e) => update('venueName', e.target.value)} /></label>
              <label className="ce-f"><span>Address (optional)</span><input className="ce-in" placeholder="Street, area" maxLength={200} value={form.venueAddress} onChange={(e) => update('venueAddress', e.target.value)} /></label>
            </>
          )}
          {form.venueType !== 'physical' && (
            <label className="ce-f"><span>Meeting link</span><input className="ce-in" type="url" inputMode="url" placeholder="https://meet.google.com/…" value={form.meetingLink} onChange={(e) => update('meetingLink', e.target.value)} /><small>Only guests who RSVP see it.</small></label>
          )}
        </section>
      )}

      {step === 2 && (
        <section className="ce-step">
          <h1>Tickets</h1>
          <div className="ce-cards">
            <button type="button" className={`ce-card ${form.isFree ? 'on' : ''}`} onClick={() => update('isFree', true)}>
              <TicketDiagonalRegular /><b>Free</b><small>Guests RSVP and get a pass</small>
            </button>
            <button type="button" className={`ce-card ${!form.isFree ? 'on' : ''}`} onClick={() => update('isFree', false)}>
              <WalletRegular /><b>Paid</b><small>Sell tickets or collect a fee</small>
            </button>
          </div>
          {!form.isFree && (
            <>
              <p className="ce-lead">{sales.enabled ? 'Guests pay on Wanda by card, transfer or USSD and get their pass straight away. The money goes to your bank.' : 'Paid tickets are being switched on. Check back shortly.'}</p>
              {sellOnWanda && (
                <label className="ce-toggle"><input type="checkbox" checked={form.tiersOn} onChange={(e) => { const on = e.target.checked; setForm((p) => ({ ...p, tiersOn: on, tiers: p.tiers.length ? p.tiers : [newTier('Regular', p.price, 'black'), newTier('VIP', '', 'gold')] })) }} />
                  <span><b>Different ticket types</b><small>Regular, VIP, Table for 4, Early bird… each with its own price and limit. The pass shows which one they bought.</small></span></label>
              )}
              {sellOnWanda && form.tiersOn && <TicketTypesEditor tiers={form.tiers} onChange={(t) => update('tiers', t)} commission={sales.commission} />}
              <div className="ce-two">
                {!(sellOnWanda && form.tiersOn) && <label className="ce-f">
                  <span>Price per ticket</span>
                  <span className="ce-money">
                    {sellOnWanda ? <i>₦</i> : (
                      <select value={form.currency} aria-label="Currency" onChange={(e) => update('currency', e.target.value)}>
                        <option value="NGN">₦</option><option value="USD">$</option><option value="GBP">£</option><option value="EUR">€</option>
                      </select>
                    )}
                    <input className="ce-in" type="number" inputMode="decimal" min="0" step="any" placeholder="5000" value={form.price} onChange={(e) => update('price', e.target.value)} />
                  </span>
                </label>}
                <label className="ce-f"><span><PeopleRegular /> Capacity (optional)</span><input className="ce-in" type="number" inputMode="numeric" min="1" placeholder="Unlimited" value={form.maxCapacity} onChange={(e) => update('maxCapacity', e.target.value)} /></label>
              </div>
              {sellOnWanda && !form.tiersOn && Number(form.price) > 0 && (
                <p className="ce-hint">You receive about <b>{naira(Number(form.price) * (1 - sales.commission / 100))}</b> per ticket after Wanda’s {sales.commission}%. Guests cover the small processing fee at checkout.</p>
              )}
              {sellOnWanda && payout !== undefined && <EventPayoutSetup payout={payout} commission={sales.commission} onConnected={setPayout} />}
            </>
          )}
          {form.isFree && (
            <label className="ce-f"><span><PeopleRegular /> Capacity (optional)</span><input className="ce-in" type="number" inputMode="numeric" min="1" placeholder="Unlimited" value={form.maxCapacity} onChange={(e) => update('maxCapacity', e.target.value)} /><small>RSVPs close when it’s full, unless you keep a waitlist.</small></label>
          )}
          {form.maxCapacity && !sellOnWanda && (
            <label className="ce-toggle"><input type="checkbox" checked={form.allowWaitlist} onChange={(e) => update('allowWaitlist', e.target.checked)} />
              <span><b>Keep a waitlist when it’s full</b><small>People can join it; you let them in from your guest list (raise the capacity to make room).</small></span></label>
          )}
          {!form.isFree && !(sellOnWanda && form.tiersOn) && (
            <>
              <label className="ce-toggle"><input type="checkbox" checked={form.priceChangeOn} onChange={(e) => update('priceChangeOn', e.target.checked)} />
                <span><b>Change the price on a date</b><small>Early bird ends, or a late price starts. Guests see what’s coming.</small></span></label>
              {form.priceChangeOn && (
                <div className="ce-two">
                  <label className="ce-f"><span>New price</span><input className="ce-in" type="number" inputMode="decimal" min="0" value={form.priceChange} onChange={(e) => update('priceChange', e.target.value)} /></label>
                  <label className="ce-f"><span>From</span><input className="ce-in" type="date" value={form.priceChangeFrom} onChange={(e) => update('priceChangeFrom', e.target.value)} /></label>
                </div>
              )}
            </>
          )}
          {editing && soldTickets > 0 && <p className="ce-hint">{soldTickets} ticket{soldTickets === 1 ? ' has' : 's have'} been sold. Price changes apply to new buyers.</p>}
        </section>
      )}

      {step === 3 && (
        <section className="ce-step">
          <h1>Registration form</h1>
          {editing && <p className="ce-hint">People who already registered keep their answers. Changes apply to new registrations.</p>}
          <div className="ce-subhead">Details we collect for you</div>
          <div className="ce-collect">
            <label className="cq-chip on"><input type="checkbox" checked disabled /> Name</label>
            <label className="cq-chip"><input type="checkbox" checked={form.collectEmail} onChange={(e) => update('collectEmail', e.target.checked)} /> Email (required)</label>
            <label className="cq-chip"><input type="checkbox" checked={form.collectPhone} onChange={(e) => update('collectPhone', e.target.checked)} /> Phone (required)</label>
          </div>
          <small className="ce-hint ce-hint--plain">Guests are told these are shared with you. You’ll see them in your guest list and export.</small>
          <div className="ce-subhead">Your own questions</div>
          <p className="ce-lead">Guests give their name{!form.isFree && sellOnWanda ? ' and email' : ''} already. Ask anything else you need, like a form.</p>
          {fields.map((f, i) => (
            <QuestionEditor key={f.id} field={f} index={i} count={fields.length} earlier={fields.slice(0, i)}
              onChange={(nf) => setFields(fields.map((x) => (x.id === f.id ? nf : x)))}
              onRemove={() => setFields(fields.filter((x) => x.id !== f.id))}
              onDuplicate={fields.length < MAX_FIELDS ? () => setFields([...fields.slice(0, i + 1), { ...f, id: newField().id, label: f.label ? `${f.label} (copy)` : '', options: f.options ? [...f.options] : undefined }, ...fields.slice(i + 1)]) : undefined}
              onMove={(dir) => moveField(i, dir)} />
          ))}
          {fields.length < MAX_FIELDS && (
            <div className="ce-addq">
              <div className="ce-addq-row">
                <button type="button" className="ui-btn ui-btn--primary" onClick={() => setFields([...fields, newField()])}><AddRegular /> Add a question</button>
                <button type="button" className="ui-btn" onClick={() => setFields([...fields, newField('section')])}><AddRegular /> Add a section</button>
              </div>
              <div className="ce-presets">
                {PRESETS.filter((p) => !fields.some((f) => f.label === p.label)).map((p) => (
                  <button key={p.label} type="button" onClick={() => { const q = { ...p }; delete q.presetName; setFields([...fields, { ...newField(q.type), ...q, options: q.options ? [...q.options] : undefined }]) }}><AddRegular /> {p.presetName || p.label}</button>
                ))}
              </div>
            </div>
          )}
          {fields.length > 0 && (
            <>
              <button type="button" className="ce-preview-btn" onClick={() => setPreview((v) => !v)}><EyeRegular /> {preview ? 'Hide preview' : 'Preview what guests see'}</button>
              {preview && <div className="ce-preview">{fields.map((f) => <FieldInput key={f.id} field={f} value={undefined} onChange={() => {}} preview />)}</div>}
            </>
          )}
        </section>
      )}

      {step === 4 && (
        <section className="ce-step">
          <h1>Finishing touches</h1>
          <div className="ce-subhead">Who can see it</div>
          <div className="ce-cards">
            <button type="button" className={`ce-card ${form.visibility === 'public' ? 'on' : ''}`} onClick={() => update('visibility', 'public')}><GlobeRegular /><b>Public</b><small>Listed on Wanda Events and the calendar</small></button>
            <button type="button" className={`ce-card ${form.visibility === 'private' ? 'on' : ''}`} onClick={() => update('visibility', 'private')}><LockClosedRegular /><b>Invite only</b><small>Only people with the link can find it</small></button>
          </div>
          <div className="ce-subhead">Who can come</div>
          {sellOnWanda ? <p className="ce-hint">Tickets sold on Wanda are paid for up front, so everyone who buys gets in.</p> : (
            <div className="ce-cards">
              <button type="button" className={`ce-card ${!form.requireApproval ? 'on' : ''}`} onClick={() => update('requireApproval', false)}><PeopleRegular /><b>Anyone who RSVPs</b><small>Guests get their pass straight away</small></button>
              <button type="button" className={`ce-card ${form.requireApproval ? 'on' : ''}`} onClick={() => update('requireApproval', true)}><ShieldCheckmarkRegular /><b>I approve guests</b><small>Review each request and their answers first</small></button>
            </div>
          )}
          <div className="ce-subhead">Organiser (optional)</div>
          <div className="ce-org">
            <label className="ce-logo">{logoUrl ? <img src={logoUrl} alt="Logo preview" /> : <ImageRegular />}<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; const ed = f && await editImage(f, { title: 'Organiser logo', ratios: ['1:1'], ratio: '1:1', fit: true, round: true, maxSize: 640 }); if (ed) setLogo(ed) }} /></label>
            <input className="ce-in" placeholder="Brand or organiser name" maxLength={80} value={form.organizerName} onChange={(e) => update('organizerName', e.target.value)} />
          </div>
          <div className="ce-subhead">Organiser’s website and socials (optional)</div>
          <LinksEditor value={form.links} onChange={(v) => update('links', v)} />
          <div className="ce-subhead">Sponsors (optional)</div>
          <SponsorsEditor value={form.sponsors} onChange={(v) => update('sponsors', v)} />
          <div className="ce-subhead">Access card design</div>
          <p className="ce-hint">Pick a design for your guests’ passes, or upload your own artwork and place the QR code on it.</p>
          <PassDesigner value={form.passStyle} onChange={(v) => update('passStyle', v)} title={form.title} />
          <div className="ce-subhead">Aso-ebi or souvenirs (optional)</div>
          <textarea className="ce-in" rows={3} maxLength={1500} placeholder="Colours, fabric, prices, dress code…" value={form.asoEbiDetails} onChange={(e) => update('asoEbiDetails', e.target.value)} />
          <input className="ce-in" placeholder="Where to order: link or WhatsApp number" maxLength={200} value={form.asoEbiLink} onChange={(e) => update('asoEbiLink', e.target.value)} />
        </section>
      )}

      {step === 5 && (
        <section className="ce-step">
          <h1>{editing ? 'Save your changes?' : 'Ready to publish?'}</h1>
          <article className="ce-review">
            {imageUrl ? <img src={imageUrl} alt="" /> : <span className="ce-review-blank"><TicketDiagonalRegular /></span>}
            <div>
              <small>{form.category === '_custom' ? form.customCategory : form.category}</small>
              <h2>{form.title}</h2>
              <p>{startLabel}{form.startTime ? ` · ${form.startTime}` : ''}</p>
              <p>{form.venueType === 'virtual' ? 'Online' : form.venueName}{form.venueType === 'both' ? ' + online' : ''}</p>
            </div>
          </article>
          <dl className="ce-sum">
            <div><dt>Tickets</dt><dd>{form.isFree ? 'Free' : sellOnWanda && form.tiersOn ? `${cleanTiers(form.tiers).map((t) => `${t.name} ${t.price ? naira(t.price) : 'free'}`).join(', ')} · sold on Wanda` : `${sellOnWanda ? '₦' : { NGN: '₦', USD: '$', GBP: '£', EUR: '€' }[form.currency]}${Number(form.price).toLocaleString('en-NG')} · ${sellOnWanda ? 'sold on Wanda' : 'you collect payment'}`}</dd></div>
            <div><dt>Capacity</dt><dd>{form.maxCapacity || 'Unlimited'}</dd></div>
            <div><dt>Questions</dt><dd>{cleanFields(fields).length || 'None'}</dd></div>
            <div><dt>Visibility</dt><dd>{form.visibility === 'public' ? 'Public' : 'Invite only'}</dd></div>
            <div><dt>Guests</dt><dd>{form.requireApproval && !sellOnWanda ? 'You approve each one' : 'Anyone who RSVPs'}</dd></div>
            <div><dt>Access card</dt><dd>{form.passStyle?.mode === 'custom' ? 'Your own design' : `${(form.passStyle?.theme || 'wanda').replace(/^./, (c) => c.toUpperCase())} design`}</dd></div>
          </dl>
          {!editing && <DeveloperCodeField value={form.developerCode} onChange={(v) => update('developerCode', v)} inputClass="ce-in" />}
          {error && <p className="ce-err" role="alert">{error}</p>}
        </section>
      )}

      <footer className="ce-foot">
        {editing ? (
          <>
            {error && <p className="ce-err" role="alert">{error}</p>}
            <button type="button" className="ui-btn ui-btn--primary" disabled={submitting} onClick={saveEdits}>{submitting ? 'Saving…' : 'Save changes'}</button>
          </>
        ) : (
          <>
            {step > 0 && <button type="button" className="ui-btn" onClick={back}>Back</button>}
            {step < STEPS.length - 1
              ? <button type="button" className={`ui-btn ui-btn--primary ${problem ? 'is-blocked' : ''}`} onClick={next}>Continue</button>
              : <button type="button" className="ui-btn ui-btn--primary" disabled={submitting} onClick={publish}>{submitting ? 'Publishing…' : 'Publish event'}</button>}
          </>
        )}
      </footer>
    </div>
  )
}
