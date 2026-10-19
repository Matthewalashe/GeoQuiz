import { useEffect, useRef, useState } from 'react'
import {
  GlobeRegular, AddRegular, DismissRegular, ImageAddRegular, CheckmarkCircleFilled, PersonAddRegular, MailRegular,
  LinkRegular, DeleteRegular, ArrowUploadRegular, QrCodeRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { uploadFile } from '../lib/cms.js'
import { img } from '../lib/imageOptimizer.js'
import { editImage } from '../lib/editImage.jsx'
import { copyText, toast } from '../lib/share.js'
import { PASS_THEMES, normalizePassStyle } from '../lib/passThemes.js'
import { linkHref } from '../lib/eventExtras.js'
import { WhatsAppIcon } from './PlaceParts.jsx'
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


export function LinksEditor({ value, onChange }) {
  const v = value || {}
  return (
    <div className="ex-links">
      {LINKS.map(([k, label, ph]) => (
        <label key={k} className="ex-link-in">
          <span className="ex-ico"><SocialIcon k={k} /></span>
          <input value={v[k] || ''} placeholder={`${label}: ${ph}`} maxLength={200} aria-label={label}
            onChange={(e) => onChange({ ...v, [k]: e.target.value })} />
        </label>
      ))}
    </div>
  )
}

/** Round buttons for the event's links (event page). */
export function EventLinks({ links }) {
  const items = LINKS.map(([k, label]) => ({ k, label, href: linkHref(k, links?.[k]) })).filter((x) => x.href)
  if (!items.length) return null
  return (
    <div className="ex-linkrow">
      {items.map((x) => <a key={x.k} href={x.href} target="_blank" rel="noopener noreferrer" aria-label={x.label} title={x.label}><SocialIcon k={x.k} /></a>)}
    </div>
  )
}

// ── Sponsors with logos ──
export function SponsorsEditor({ value, onChange }) {
  const list = value?.length ? value : [{ name: '', link: '', logo: null }]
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
            <input className="ce-in" placeholder="Sponsor name" maxLength={60} value={s.name || ''} onChange={(e) => set(i, { name: e.target.value })} />
            <input className="ce-in" placeholder="Website (optional)" maxLength={200} value={s.link || ''} onChange={(e) => set(i, { link: e.target.value })} />
          </div>
          {(list.length > 1 || s.name || s.logo) && <button type="button" className="ce-icon" aria-label="Remove sponsor" onClick={() => onChange(list.filter((_, j) => j !== i))}><DismissRegular /></button>}
        </div>
      ))}
      {list.length < 12 && <button type="button" className="ce-text-btn" onClick={() => onChange([...list, { name: '', link: '', logo: null }])}><AddRegular /> Add sponsor</button>}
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
          const inner = s.logo ? <img src={img(s.logo, 200)} alt={s.name || 'Sponsor'} loading="lazy" /> : <b>{s.name}</b>
          const href = s.link ? linkHref('website', s.link) : null
          return href ? <a key={i} href={href} target="_blank" rel="noopener noreferrer" className="ex-sp" title={s.name}>{inner}</a> : <span key={i} className="ex-sp" title={s.name}>{inner}</span>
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

export function TeamPanel({ event, isOwner }) {
  const [team, setTeam] = useState(null)
  const [role, setRole] = useState('door')
  const [how, setHow] = useState('username')
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState(false)

  const load = () => supabase.from('event_team').select('id, user_id, role, status, invited_label, invite_code, profiles:user_id(username, full_name, avatar_url)').eq('event_id', event.id).order('created_at')
    .then(({ data, error }) => setTeam(error ? [] : data || []), () => setTeam([]))
  useEffect(() => { load() }, [event.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const inviteLink = (code) => `${window.location.origin}/pass/${event.slug}/team?code=${code}`

  async function invite(e) {
    e.preventDefault()
    if (busy) return
    const v = value.trim()
    if (how === 'username' && !v) { toast('Enter their Wanda username'); return }
    if (how === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) { toast('Enter a valid email'); return }
    setBusy(true)
    const { data, error } = await supabase.rpc('event_team_invite', { p_event: event.id, p_role: role, p_username: how === 'username' ? v : null, p_label: how === 'username' ? null : v || null })
    setBusy(false)
    if (error) { toast(/function|does not exist/i.test(error.message) ? 'Teams are switching on soon.' : 'That didn’t work. Try again.'); return }
    if (!data?.success) { toast({ no_user: 'No Wanda user with that username', is_you: 'That’s you', too_many: 'A team can have up to 20 people', not_allowed: 'Only the organiser can invite' }[data?.reason] || 'That didn’t work'); return }
    const link = inviteLink(data.code)
    const msg = `You’re invited to help ${role === 'admin' ? 'run' : 'check guests in at'} “${event.title}” on Wanda. Accept here: ${link}`
    if (how === 'username') toast('Invite sent. They’ll get a notification.')
    else if (how === 'email') {
      const token = (await supabase.auth.getSession()).data?.session?.access_token
      const r = await fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ type: 'team_invite', to: v, code: data.code }) }).catch(() => null)
      toast(r?.ok ? `Invite emailed to ${v}` : 'Couldn’t email it. The invite link is copied: send it yourself.')
      if (!r?.ok) copyText(link)
    } else {
      let d = v.replace(/\D/g, ''); if (d.startsWith('0')) d = '234' + d.slice(1)
      window.open(`https://wa.me/${d}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener')
    }
    setValue('')
    load()
  }

  async function remove(t) {
    if (!window.confirm(t.status === 'active' ? 'Remove them from the team?' : 'Cancel this invite?')) return
    const { data } = await supabase.rpc('event_team_remove', { p_id: t.id })
    if (data?.success) load(); else toast('That didn’t work')
  }

  return (
    <section className="ex-team">
      <h3><PersonAddRegular /> Team</h3>
      <p className="ed-muted">Co-admins can manage guests, approve requests and edit the event. Door staff can only check guests in.</p>
      {team === null ? <div className="ed-skel" style={{ height: 48, borderRadius: 12 }} />
        : team.length > 0 && (
          <ul className="ex-team-list">
            {team.map((t) => (
              <li key={t.id}>
                <span className="ex-av">{t.profiles?.avatar_url ? <img src={img(t.profiles.avatar_url, 64)} alt="" /> : (t.profiles?.full_name || t.invited_label || '?').replace('@', '').charAt(0).toUpperCase()}</span>
                <span className="ex-who"><b>{t.profiles?.full_name || t.profiles?.username || t.invited_label || 'Invite link'}</b><small>{ROLE[t.role]} · {t.status === 'active' ? 'Active' : 'Invited'}</small></span>
                {t.status !== 'active' && t.invite_code && isOwner && <button type="button" className="ce-icon" aria-label="Copy invite link" onClick={() => copyText(inviteLink(t.invite_code), 'Invite link copied')}><LinkRegular /></button>}
                {isOwner && <button type="button" className="ce-icon" aria-label="Remove" onClick={() => remove(t)}><DeleteRegular /></button>}
              </li>
            ))}
          </ul>
        )}
      {isOwner && (
        <form className="ex-invite" onSubmit={invite}>
          <div className="ex-seg" role="radiogroup" aria-label="Role">
            {Object.entries(ROLE).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={role === k} className={role === k ? 'on' : ''} onClick={() => setRole(k)}>{l}</button>)}
          </div>
          <div className="ex-seg" role="radiogroup" aria-label="Invite by">
            <button type="button" role="radio" aria-checked={how === 'username'} className={how === 'username' ? 'on' : ''} onClick={() => setHow('username')}>@ Username</button>
            <button type="button" role="radio" aria-checked={how === 'email'} className={how === 'email' ? 'on' : ''} onClick={() => setHow('email')}><MailRegular /> Email</button>
            <button type="button" role="radio" aria-checked={how === 'whatsapp'} className={how === 'whatsapp' ? 'on' : ''} onClick={() => setHow('whatsapp')}><WhatsAppIcon /> WhatsApp</button>
          </div>
          <div className="ex-invite-row">
            <input className="ce-in" value={value} onChange={(e) => setValue(e.target.value)} maxLength={120}
              type={how === 'email' ? 'email' : how === 'whatsapp' ? 'tel' : 'text'}
              placeholder={how === 'username' ? 'Their Wanda username' : how === 'email' ? 'their@email.com' : 'Their WhatsApp number (optional)'} />
            <button className="ui-btn ui-btn--primary" disabled={busy}>{busy ? '…' : how === 'whatsapp' ? 'Send' : 'Invite'}</button>
          </div>
        </form>
      )}
    </section>
  )
}

export function TeamBadge({ role }) {
  return <span className="ex-badge"><CheckmarkCircleFilled /> {ROLE[role] || 'Team'}</span>
}
