import UserPicker from './UserPicker.jsx'
import { useEffect, useRef, useState } from 'react'
import {
  GlobeRegular, AddRegular, DismissRegular, ImageAddRegular, CheckmarkCircleFilled,
  DeleteRegular, ArrowUploadRegular, QrCodeRegular, OpenRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { uploadFile } from '../lib/cms.js'
import { img } from '../lib/imageOptimizer.js'
import { editImage } from '../lib/editImage.jsx'
import { toast } from '../lib/share.js'
import { PASS_THEMES, normalizePassStyle } from '../lib/passThemes.js'
import { eventLinkItems } from '../lib/eventExtras.js'
import { WhatsAppIcon } from './PlaceParts.jsx'
import './create.css' // shared field styles (ce-in, ce-hint…): the team panel also shows on the event page
import './eventExtras.css'

// ── Links: the event's or organiser's website and socials ──
const LINKS = [
  ['website', 'Website', 'https://yourevent.com'],
  ['instagram', 'Instagram', '@yourevent'],
  ['x', 'X (Twitter)', '@yourevent'],
  ['tiktok', 'TikTok', '@yourevent'],
  ['facebook', 'Facebook', 'facebook.com/yourevent'],
  ['whatsapp', 'WhatsApp', '0803 000 0000 or chat link'],
]
const SocialIcon = ({ k }) => {
  const paths = {
    instagram: 'M7 2h10a5 5 0 015 5v10a5 5 0 01-5 5H7a5 5 0 01-5-5V7a5 5 0 015-5zm0 2a3 3 0 00-3 3v10a3 3 0 003 3h10a3 3 0 003-3V7a3 3 0 00-3-3H7zm5 3.5a4.5 4.5 0 110 9 4.5 4.5 0 010-9zm0 2a2.5 2.5 0 100 5 2.5 2.5 0 000-5zm5-3.2a1.1 1.1 0 110 2.2 1.1 1.1 0 010-2.2z',
    x: 'M17.7 3h3.1l-6.8 7.8L22 21h-6.3l-4.9-6.4L5.2 21H2.1l7.3-8.3L1.8 3h6.4l4.4 5.9L17.7 3zm-1.1 16.2h1.7L7.3 4.7H5.5l11.1 14.5z',
    tiktok: 'M16.6 3c.3 2.2 1.6 3.6 3.9 3.8v3.1c-1.4.1-2.6-.3-3.9-1.1v5.9c0 7.4-8.1 9.7-11.3 4.4-2.1-3.4-.8-9.3 6-9.5v3.3c-.5.1-1.1.2-1.6.4-1.5.5-2.3 1.4-2.1 3 .5 3.2 6.3 4.2 5.8-2.1V3h3.2z',
    facebook: 'M14 8V6.2c0-.8.2-1.2 1.4-1.2H17V2h-2.6C11.3 2 10 3.5 10 6.1V8H8v3h2v11h4V11h2.7l.3-3H14z',
  }
  if (k === 'website') return <GlobeRegular />
  if (k === 'whatsapp') return <WhatsAppIcon />
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={paths[k]} /></svg>
}


export function LinksEditor({ value, onChange, website = false }) {
  const v = value || {}
  return (
    <div className="ex-links">
      {LINKS.filter(([k]) => website || k !== 'website').map(([k, label, ph]) => (
        <label key={k} className="ex-link-in">
          <span className="ex-ico"><SocialIcon k={k} /></span>
          <input value={v[k] || ''} placeholder={`${label}: ${ph}`} maxLength={200} aria-label={label}
            onChange={(e) => onChange({ ...v, [k]: e.target.value })} />
        </label>
      ))}
    </div>
  )
}

/** What a link shows under its name: the site's address or the @handle. */
function linkShown(k, href) {
  try {
    const u = new URL(href)
    if (k === 'website') return u.hostname.replace(/^www\./, '')
    if (k === 'whatsapp') return 'Chat with the organiser'
    const handle = u.pathname.split('/').filter(Boolean)[0]
    return handle ? `@${handle.replace(/^@/, '')}` : u.hostname.replace(/^www\./, '')
  } catch { return '' }
}

/** The organiser's website and socials as rows inside their card: each says where it goes. */
export function OrganiserLinks({ links, website = false }) {
  const items = eventLinkItems(links, { website })
  if (!items.length) return null
  return (
    <div className="ex-orgln">
      {items.map((x) => (
        <a key={x.k} href={x.href} target="_blank" rel="noopener noreferrer">
          <span className="ex-orgln-ico"><SocialIcon k={x.k} /></span>
          <span className="ex-orgln-txt"><b>{x.label}</b><small>{linkShown(x.k, x.href)}</small></span>
          <OpenRegular className="ex-orgln-go" aria-hidden="true" />
        </a>
      ))}
    </div>
  )
}

/** Round buttons for the event's links (event page). */
export function EventLinks({ links, website = false }) {
  const items = eventLinkItems(links, { website })
  if (!items.length) return null
  return (
    <div className="ex-linkrow">
      {items.map((x) => <a key={x.k} href={x.href} target="_blank" rel="noopener noreferrer" aria-label={x.label} title={x.label}><SocialIcon k={x.k} /></a>)}
    </div>
  )
}

// ── Sponsors with logos ──
export function SponsorsEditor({ value, onChange }) {
  const list = value?.length ? value : [{ name: '', logo: null }]
  const [busy, setBusy] = useState(null)
  const set = (i, patch) => onChange(list.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  async function pickLogo(i, file) {
    const edited = file && await editImage(file, { title: 'Sponsor logo', ratios: ['original', '1:1', '16:9'], ratio: 'original', fit: true, background: 'transparent', maxSize: 600 })
    if (!edited) return
    setBusy(i)
    try { set(i, { logo: await uploadFile(edited, 'events') }) } catch { toast('The logo didn’t upload. Try again.') }
    setBusy(null)
  }
  return (
    <div className="ex-sponsors">
      {list.map((s, i) => (
        <div key={i} className="ex-sponsor">
          <label className={`ex-sp-logo ${s.logo ? 'has' : ''}`} aria-label="Sponsor logo">
            {busy === i ? <span className="ex-spin" /> : s.logo ? <img src={img(s.logo, 160)} alt="" /> : <ImageAddRegular />}
            <input type="file" accept="image/*" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; pickLogo(i, f) }} />
          </label>
          <div className="ex-sp-fields">
            <input className="ce-in" placeholder="Sponsor name" maxLength={60} aria-label="Sponsor name" value={s.name || ''} onChange={(e) => set(i, { name: e.target.value })} />
          </div>
          {(list.length > 1 || s.name || s.logo) && <button type="button" className="ce-icon" aria-label="Remove sponsor" onClick={() => onChange(list.filter((_, j) => j !== i))}><DismissRegular /></button>}
        </div>
      ))}
      {list.length < 12 && <button type="button" className="ce-text-btn" onClick={() => onChange([...list, { name: '', logo: null }])}><AddRegular /> Add sponsor</button>}
    </div>
  )
}

/** "With thanks to": sponsor logos on the event page and pass. */
export function SponsorsStrip({ sponsors, title = 'Sponsors' }) {
  const list = (sponsors || []).filter((s) => s.name || s.logo)
  if (!list.length) return null
  return (
    <section className="ex-strip">
      <h3>{title}</h3>
      <div className="ex-strip-row">
        {list.map((s, i) => {
          return <span key={i} className="ex-sp" title={s.name}>{s.logo ? <img src={img(s.logo, 200)} alt={s.name || 'Sponsor'} loading="lazy" /> : <b>{s.name}</b>}</span>
        })}
      </div>
    </section>
  )
}

// ── Access card design ──
export function PassDesigner({ value, onChange, title = 'Your event' }) {
  const style = normalizePassStyle(value)
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  const drag = useRef(false)

  async function upload(file) {
    const edited = file && await editImage(file, { title: 'Your access card', ratios: ['original', '4:5', '1:1', '16:9'], ratio: 'original', maxSize: 1600 })
    if (!edited) return
    setBusy(true)
    try {
      const bmp = await createImageBitmap(edited).catch(() => null)
      const url = await uploadFile(edited, 'events')
      onChange({ mode: 'custom', image: url, w: bmp?.width || null, h: bmp?.height || null, qr: { x: 0.78, y: 0.74, s: 0.26 } })
      bmp?.close?.()
    } catch { toast('Your design didn’t upload. Try again.') }
    setBusy(false)
  }
  function place(e) {
    const r = box.current?.getBoundingClientRect()
    if (!r) return
    const x = Math.min(0.95, Math.max(0.05, (e.clientX - r.left) / r.width))
    const y = Math.min(0.95, Math.max(0.05, (e.clientY - r.top) / r.height))
    onChange({ ...style, qr: { ...style.qr, x, y } })
  }

  return (
    <div className="ex-pd">
      <div className="ex-themes" role="radiogroup" aria-label="Access card design">
        {PASS_THEMES.map((t) => (
          <button key={t.id} type="button" role="radio" aria-checked={style.mode === 'theme' && style.theme === t.id}
            className={`ex-theme ${style.mode === 'theme' && style.theme === t.id ? 'on' : ''}`} onClick={() => onChange({ mode: 'theme', theme: t.id })}>
            <span className="ex-mini" style={{ background: t.bg, color: t.ink }}>
              <i style={{ background: t.accent }} />
              <b>{title.slice(0, 18) || 'Your event'}</b>
              <span className="ex-mini-qr" style={{ borderColor: t.id === 'paper' || t.id === 'gold' ? 'rgba(0,0,0,0.12)' : 'transparent' }}><QrCodeRegular /></span>
            </span>
            <small><b>{t.label}</b>{t.note}</small>
          </button>
        ))}
        <label className={`ex-theme ex-upload ${style.mode === 'custom' ? 'on' : ''}`}>
          <span className="ex-mini ex-mini--upload">{busy ? <span className="ex-spin" /> : <ArrowUploadRegular />}</span>
          <small><b>Your own design</b>Upload artwork, we add the QR</small>
          <input type="file" accept="image/*" hidden disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; upload(f) }} />
        </label>
      </div>

      {style.mode === 'custom' && (
        <div className="ex-custom">
          <p className="ce-hint">Tap or drag on your design to place the QR code. Keep it on a plain area so it scans easily.</p>
          <div className="ex-art" ref={box} style={{ aspectRatio: style.w && style.h ? `${style.w} / ${style.h}` : '4 / 5' }}
            onPointerDown={(e) => { drag.current = true; e.currentTarget.setPointerCapture?.(e.pointerId); place(e) }}
            onPointerMove={(e) => drag.current && place(e)} onPointerUp={() => { drag.current = false }}>
            <img src={style.image} alt="Your access card design" draggable={false} />
            <span className="ex-qr" style={{ left: `${style.qr.x * 100}%`, top: `${style.qr.y * 100}%`, width: `${style.qr.s * 100}%` }}><QrCodeRegular /></span>
          </div>
          <label className="ex-size">QR size
            <input type="range" min={0.14} max={0.45} step={0.01} value={style.qr.s} onChange={(e) => onChange({ ...style, qr: { ...style.qr, s: Number(e.target.value) } })} />
          </label>
          <small className="ex-fine">Each guest’s name and pass number print under your design.</small>
        </div>
      )}
    </div>
  )
}

// ── Team: co-admins and door staff ──
const ROLE = { admin: 'Co-admin', door: 'Door staff' }

const ROLE_NOTE = { admin: 'Can manage guests, approve requests and edit the event.', door: 'Can only scan passes and check guests in.' }

export function TeamPanel({ event, isOwner, me }) {
  const [team, setTeam] = useState(null)
  const [role, setRole] = useState('door')
  const [person, setPerson] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = () => supabase.from('event_team').select('id, user_id, role, status, invited_label, profiles:user_id(username, full_name, avatar_url)').eq('event_id', event.id).order('created_at')
    .then(({ data, error }) => setTeam(error ? [] : data || []), () => setTeam([]))
  useEffect(() => { load() }, [event.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function invite(e) {
    e.preventDefault()
    if (busy || !person) return
    setBusy(true)
    const { data, error } = await supabase.rpc('event_team_invite', { p_event: event.id, p_role: role, p_username: person.username, p_label: null })
    setBusy(false)
    if (error) { toast('That didn’t work. Try again.'); return }
    if (!data?.success) { toast({ no_user: 'No Wanda user with that username', is_you: 'That’s you', too_many: 'A team can have up to 20 people', not_allowed: 'Only the organiser can invite' }[data?.reason] || 'That didn’t work'); return }
    toast('Invite sent. They’ll get a notification.')
    setPerson(null)
    load()
  }

  async function remove(t) {
    if (!window.confirm(t.status === 'active' ? 'Remove them from the team?' : 'Cancel this invite?')) return
    const { data } = await supabase.rpc('event_team_remove', { p_id: t.id })
    if (data?.success) load(); else toast('That didn’t work')
  }

  return (
    <div className="ex-team">
      {isOwner && (
        <form className="ex-invite" onSubmit={invite}>
          <h2>Add someone to your team</h2>
          <p className="ex-note">They need a Wanda account. They accept from their notifications.</p>
          {person ? (
            <div className="ex-picked">
              <span className="ex-av">{person.avatar_url ? <img src={img(person.avatar_url, 64)} alt="" /> : (person.full_name || person.username).charAt(0).toUpperCase()}</span>
              <span className="ex-who"><b>{person.full_name || person.username}</b><small>@{person.username}</small></span>
              <button type="button" className="ce-icon" aria-label="Choose someone else" onClick={() => setPerson(null)}><DismissRegular /></button>
            </div>
          ) : <UserPicker me={me} needUsername onPick={setPerson} exclude={(team || []).map((t) => t.user_id).filter(Boolean)} label="Find a Wanda user" />}
          <div className="ex-roles" role="radiogroup" aria-label="Role">
            {Object.entries(ROLE).map(([k, l]) => (
              <label key={k} className="ex-role">
                <input type="radio" name="team-role" checked={role === k} onChange={() => setRole(k)} />
                <span><b>{l}</b><small>{ROLE_NOTE[k]}</small></span>
              </label>
            ))}
          </div>
          <button className="ui-btn ui-btn--primary" disabled={busy || !person}>{busy ? 'Sending…' : 'Send invite'}</button>
        </form>
      )}
      <section>
        <h2>Team</h2>
        {team === null ? <div className="ed-skel" style={{ height: 60, borderRadius: 12 }} />
          : team.length === 0 ? <p className="ex-note">No one yet. It’s just you.</p> : (
            <ul className="ex-team-list">
              {team.map((t) => (
                <li key={t.id}>
                  <span className="ex-av">{t.profiles?.avatar_url ? <img src={img(t.profiles.avatar_url, 64)} alt="" /> : (t.profiles?.full_name || t.invited_label || '?').replace('@', '').charAt(0).toUpperCase()}</span>
                  <span className="ex-who"><b>{t.profiles?.full_name || t.profiles?.username || t.invited_label}</b><small>{ROLE[t.role]}{t.status === 'active' ? '' : ' · Invited'}</small></span>
                  {isOwner && <button type="button" className="ce-icon" aria-label={t.status === 'active' ? 'Remove from team' : 'Cancel invite'} onClick={() => remove(t)}><DeleteRegular /></button>}
                </li>
              ))}
            </ul>
          )}
      </section>
    </div>
  )
}

export function TeamBadge({ role }) {
  return <span className="ex-badge"><CheckmarkCircleFilled /> {ROLE[role] || 'Team'}</span>
}
