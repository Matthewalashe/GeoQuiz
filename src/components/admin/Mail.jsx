/**
 * Mail: hello@visitnaija.online inside the CMS, laid out like Gmail. Folders on the left, the list in the
 * middle, a conversation when you open one, and a compose window in the corner. Drafts save as you type.
 * Who can use it: admin, super_admin and sales (business developers); the database checks the same.
 * Sending goes through /api/send-email (mail_send); incoming mail arrives from the Cloudflare Email Worker.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ComposeRegular, MailInboxRegular, SendRegular, DocumentRegular, DeleteRegular, StarRegular, StarFilled, ArrowLeftRegular,
  ArrowReplyRegular, ArrowReplyAllRegular, ArrowForwardRegular, AttachRegular, DismissRegular, TextBoldRegular, TextItalicRegular,
  TextUnderlineRegular, TextBulletListLtrRegular, TextNumberListLtrRegular, LinkRegular, SearchRegular, ArrowClockwiseRegular,
  MailUnreadRegular, ArrowUndoRegular, SettingsRegular, SubtractRegular, ArrowMaximizeRegular, LineHorizontal3Regular,
} from '@fluentui/react-icons'
import { supabase } from '../../lib/supabase.js'
import { sendEmail } from '../../lib/email.js'
import './mail.css'

const MAIL_ROLES = ['admin', 'super_admin', 'sales']
const ADDRESS = 'hello@visitnaija.online'
const EMAIL = /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/
const FOLDERS = [
  { id: 'inbox', label: 'Inbox', icon: <MailInboxRegular /> },
  { id: 'starred', label: 'Starred', icon: <StarRegular /> },
  { id: 'sent', label: 'Sent', icon: <SendRegular /> },
  { id: 'draft', label: 'Drafts', icon: <DocumentRegular /> },
  { id: 'trash', label: 'Trash', icon: <DeleteRegular /> },
]
const COLS = 'id,thread_id,folder,status,from_email,from_name,to_emails,cc_emails,bcc_emails,subject,snippet,is_read,starred,attachments,error,created_at,updated_at,sent_at,received_at'

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const whenOf = (m) => m.received_at || m.sent_at || m.updated_at || m.created_at
const shortDate = (d) => {
  const x = new Date(d), now = new Date()
  if (x.toDateString() === now.toDateString()) return x.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' })
  return x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(x.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) })
}
const longDate = (d) => new Date(d).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
const who = (m) => (m.folder === 'inbox' || m.status === 'received' ? (m.from_name || m.from_email) : `To: ${(m.to_emails || []).join(', ') || '(no recipients)'}`)
const baseSubject = (s) => String(s || '').replace(/^\s*((re|fwd?)\s*:\s*)+/i, '').trim()
// a calm colour per sender, like Gmail's letter avatars
const TONES = ['#11161A', '#7a5c00', '#475569', '#0f766e', '#9a3412', '#4d5b2a', '#6b2f5b']
const tone = (s) => TONES[[...String(s || '')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length]
const initial = (s) => (String(s || '?').trim().charAt(0) || '?').toUpperCase()
const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

/** A recipient box: addresses become chips; typing suggests Wanda members, shops, places and past contacts. */
function Recipients({ label, value, onChange, autoFocus }) {
  const [text, setText] = useState('')
  const [hints, setHints] = useState([])
  const [pick, setPick] = useState(0)
  useEffect(() => {
    const q = text.trim()
    if (q.length < 2) return undefined
    let live = true
    const t = setTimeout(() => {
      supabase.rpc('mail_contacts', { p_q: q }).then(({ data }) => { if (live) { setHints((data || []).filter((h) => !value.includes(h.email.toLowerCase()))); setPick(0) } })
    }, 200)
    return () => { live = false; clearTimeout(t) }
  }, [text, value])
  const shown = text.trim().length >= 2 ? hints : []
  const add = (raw) => {
    const found = String(raw || '').split(/[,;\s]+/).map((e) => e.replace(/^<|>$/g, '').trim().toLowerCase()).filter((e) => EMAIL.test(e))
    if (found.length) onChange([...new Set([...value, ...found])])
    setText(''); setHints([])
  }
  return (
    <div className="wm-rcpt">
      <span className="wm-rcpt-label">{label}</span>
      <div className="wm-chips">
        {value.map((e) => <span key={e} className={`wm-chip ${EMAIL.test(e) ? '' : 'bad'}`}>{e}<button type="button" onClick={() => onChange(value.filter((x) => x !== e))} aria-label={`Remove ${e}`}><DismissRegular /></button></span>)}
        <input
          value={text} autoFocus={autoFocus} type="email" inputMode="email" autoComplete="off"
          onChange={(e) => { if (/[,;]$/.test(e.target.value)) add(e.target.value); else setText(e.target.value) }}
          onKeyDown={(e) => {
            if (shown.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) { e.preventDefault(); setPick((p) => (p + (e.key === 'ArrowDown' ? 1 : shown.length - 1)) % shown.length) }
            else if ((e.key === 'Enter' || e.key === 'Tab') && shown[pick] && text.trim()) { e.preventDefault(); add(shown[pick].email) }
            else if ((e.key === 'Enter' || e.key === 'Tab') && text.trim()) { e.preventDefault(); add(text) }
            else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1))
          }}
          onBlur={() => setTimeout(() => { if (text.trim()) add(text) }, 150)}
          onPaste={(e) => { const t = e.clipboardData.getData('text'); if (/[,;\s]/.test(t.trim())) { e.preventDefault(); add(t) } }}
          aria-label={label}
        />
      </div>
      {shown.length > 0 && (
        <ul className="wm-hints" role="listbox">
          {shown.map((h, i) => (
            <li key={h.email} role="option" aria-selected={i === pick} className={i === pick ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); add(h.email) }}>
              <b>{h.name || h.email}</b><small>{h.email}{h.kind && h.kind !== 'contact' ? ` · ${h.kind === 'member' ? 'Wanda member' : h.kind}` : ''}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** The compose window: a draft row that saves itself as you type. */
function Compose({ draft, me, onClose, onSent, toast }) {
  const [d, setD] = useState(draft)
  const [showCc, setShowCc] = useState(!!(draft.cc_emails?.length || draft.bcc_emails?.length))
  const [min, setMin] = useState(false)
  const [big, setBig] = useState(false)
  const [saving, setSaving] = useState('')
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(0)
  const body = useRef(null)
  const dirty = useRef(false)
  const fileIn = useRef(null)
  const saved = useRef(draft)

  useEffect(() => { if (body.current) body.current.innerHTML = draft.html || '' }, [draft.id]) // eslint-disable-line react-hooks/exhaustive-deps -- only when a different draft opens

  const save = useCallback(async (next) => {
    const row = { ...next, html: body.current?.innerHTML || '', updated_at: new Date().toISOString() }
    row.text = body.current?.innerText || ''
    row.snippet = row.text.replace(/\s+/g, ' ').trim().slice(0, 180)
    setSaving('Saving…')
    const { error } = await supabase.from('mail_messages').upsert({
      id: row.id, thread_id: row.thread_id, folder: 'draft', status: 'draft', to_emails: row.to_emails, cc_emails: row.cc_emails, bcc_emails: row.bcc_emails,
      subject: row.subject, html: row.html, text: row.text, snippet: row.snippet, in_reply_to: row.in_reply_to || null, refs: row.refs || null,
      attachments: row.attachments, created_by: row.created_by || me.id, updated_at: row.updated_at, from_email: ADDRESS,
    })
    setSaving(error ? 'Not saved' : 'Saved')
    if (!error) { saved.current = row; dirty.current = false }
    return !error
  }, [me.id])

  // save a moment after each change
  useEffect(() => {
    if (!dirty.current) return undefined
    const t = setTimeout(() => save(d), 1200)
    return () => clearTimeout(t)
  }, [d, save])
  const change = (patch) => { dirty.current = true; setD((x) => ({ ...x, ...patch })) }

  const fmt = (cmd, arg) => { body.current?.focus(); document.execCommand(cmd, false, arg); dirty.current = true; setD((x) => ({ ...x })) }
  const link = () => {
    const url = window.prompt('Link address (https://…)')
    if (url && /^(https?:\/\/|mailto:)/i.test(url.trim())) fmt('createLink', url.trim())
  }

  async function attach(files) {
    const list = [...files]
    setUploading((n) => n + list.length)
    for (const f of list) {
      if (f.size > 20 * 1024 * 1024) { toast(`${f.name} is over 20 MB`); setUploading((n) => n - 1); continue }
      const path = `drafts/${d.id}/${Date.now()}-${f.name.replace(/[^\w.\- ]+/g, '_')}`
      const { error } = await supabase.storage.from('mail').upload(path, f, { contentType: f.type || 'application/octet-stream' })
      setUploading((n) => n - 1)
      if (error) { toast(`Couldn’t attach ${f.name}`); continue }
      // added one at a time from the latest list, so several files in one go all stay
      dirty.current = true
      setD((x) => ({ ...x, attachments: [...(x.attachments || []), { name: f.name, size: f.size, type: f.type, path }] }))
    }
  }

  async function send() {
    const all = [...d.to_emails, ...d.cc_emails, ...d.bcc_emails]
    if (!d.to_emails.length) { toast('Add at least one recipient'); return }
    if (all.some((e) => !EMAIL.test(e))) { toast('One of the addresses isn’t valid'); return }
    if (!d.subject.trim() && !window.confirm('Send without a subject?')) return
    if (uploading) { toast('Wait for the attachments to finish'); return }
    setSending(true)
    if (!(await save(d))) { setSending(false); toast('Couldn’t save the draft. Check your connection.'); return }
    const r = await sendEmail({ type: 'mail_send', id: d.id }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    setSending(false)
    if (!r || !r.ok) { toast(j.error || 'Not sent. Try again.'); return }
    toast('Message sent')
    onSent()
  }

  async function discard() {
    if (!window.confirm('Discard this draft?')) return
    await supabase.from('mail_messages').delete().eq('id', d.id)
    const paths = (d.attachments || []).map((a) => a.path).filter((p) => p.startsWith('drafts/'))
    if (paths.length) supabase.storage.from('mail').remove(paths)
    onClose(true)
  }

  async function close() {
    if (dirty.current) await save(d)
    onClose(false)
  }

  return (
    <div className={`wm-compose ${min ? 'min' : ''} ${big ? 'big' : ''}`} role="dialog" aria-label="New message">
      <header className="wm-compose-head" onClick={() => min && setMin(false)}>
        <button type="button" className="wm-phone-only" onClick={(e) => { e.stopPropagation(); close() }} aria-label="Save and close"><ArrowLeftRegular /></button>
        <b>{d.subject?.trim() || (d.in_reply_to ? 'Reply' : 'New message')}</b>
        <span className="wm-compose-saved">{saving}</span>
        <button type="button" className="wm-hide-phone" onClick={(e) => { e.stopPropagation(); setMin(!min) }} aria-label={min ? 'Open' : 'Minimise'}><SubtractRegular /></button>
        <button type="button" className="wm-hide-phone" onClick={(e) => { e.stopPropagation(); setBig(!big); setMin(false) }} aria-label="Full screen"><ArrowMaximizeRegular /></button>
        <button type="button" className="wm-phone-only" onClick={(e) => { e.stopPropagation(); fileIn.current?.click() }} aria-label="Attach files"><AttachRegular /></button>
        <button type="button" className="wm-phone-only wm-head-send" onClick={(e) => { e.stopPropagation(); send() }} disabled={sending} aria-label="Send"><SendRegular /></button>
        <button type="button" className="wm-hide-phone" onClick={(e) => { e.stopPropagation(); close() }} aria-label="Save and close"><DismissRegular /></button>
      </header>
      {!min && (
        <>
          <div className="wm-compose-fields">
            <div className="wm-from"><span>From</span>{ADDRESS}</div>
            <div className="wm-to-row">
              <Recipients label="To" value={d.to_emails} onChange={(v) => change({ to_emails: v })} autoFocus={!d.to_emails.length} />
              {!showCc && <button type="button" className="wm-ccbtn" onClick={() => setShowCc(true)}>Cc Bcc</button>}
            </div>
            {showCc && <Recipients label="Cc" value={d.cc_emails} onChange={(v) => change({ cc_emails: v })} />}
            {showCc && <Recipients label="Bcc" value={d.bcc_emails} onChange={(v) => change({ bcc_emails: v })} />}
            <input className="wm-subject" placeholder="Subject" value={d.subject} onChange={(e) => change({ subject: e.target.value })} aria-label="Subject" />
          </div>
          <div className="wm-body" ref={body} data-placeholder="Compose email" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Message"
            onInput={() => { dirty.current = true; setD((x) => ({ ...x })) }} />
          {(d.attachments?.length > 0 || uploading > 0) && (
            <div className="wm-atts">
              {(d.attachments || []).map((a) => (
                <span key={a.path} className="wm-att"><AttachRegular /> {a.name} <small>{size(a.size || 0)}</small>
                  <button type="button" aria-label={`Remove ${a.name}`} onClick={() => change({ attachments: d.attachments.filter((x) => x.path !== a.path) })}><DismissRegular /></button></span>
              ))}
              {uploading > 0 && <span className="wm-att">Attaching…</span>}
            </div>
          )}
          <footer className="wm-compose-foot">
            <button type="button" className="wm-send wm-hide-phone" onClick={send} disabled={sending}>{sending ? 'Sending…' : 'Send'}</button>
            <div className="wm-tools" role="toolbar" aria-label="Formatting">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt('bold')} aria-label="Bold"><TextBoldRegular /></button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt('italic')} aria-label="Italic"><TextItalicRegular /></button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt('underline')} aria-label="Underline"><TextUnderlineRegular /></button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt('insertUnorderedList')} aria-label="Bulleted list"><TextBulletListLtrRegular /></button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt('insertOrderedList')} aria-label="Numbered list"><TextNumberListLtrRegular /></button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={link} aria-label="Insert link"><LinkRegular /></button>
              <button type="button" className="wm-hide-phone" onClick={() => fileIn.current?.click()} aria-label="Attach files"><AttachRegular /></button>
              <input ref={fileIn} type="file" multiple hidden onChange={(e) => { attach(e.target.files); e.target.value = '' }} />
            </div>
            <button type="button" className="wm-icon" onClick={discard} aria-label="Discard draft"><DeleteRegular /></button>
          </footer>
        </>
      )}
    </div>
  )
}

/** An email's own content, safely: in a sandboxed frame that can't run scripts; inline pictures come from its attachments. */
function Body({ m, urls }) {
  const frame = useRef(null)
  const [h, setH] = useState(120)
  const html = useMemo(() => {
    let src = m.html || `<div style="white-space:pre-wrap">${esc(m.text || '')}</div>`
    for (const a of m.attachments || []) if (a.cid && urls[a.path]) src = src.split(`cid:${a.cid}`).join(urls[a.path])
    return `<!DOCTYPE html><html><head><meta charset="utf-8"><base target="_blank"><style>body{margin:0;font:15px/1.6 'Public Sans',Arial,sans-serif;color:#11161A;word-wrap:break-word}img{max-width:100%;height:auto}blockquote{margin:0 0 0 .6em;padding-left:.8em;color:#4b5563}</style></head><body>${src}</body></html>`
  }, [m, urls])
  const fit = () => { try { setH(Math.min(4000, (frame.current?.contentDocument?.documentElement?.scrollHeight || 120) + 8)) } catch { /* cross-origin */ } }
  return <iframe ref={frame} className="wm-frame" title={m.subject || 'Email'} sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" srcDoc={html} style={{ height: h }} onLoad={() => { fit(); setTimeout(fit, 600) }} />
}

/** A conversation: every message in the thread, the newest open. */
function Thread({ threadId, folder, onBack, onReply, onChanged, toast }) {
  const [msgs, setMsgs] = useState(null)
  const [open, setOpen] = useState({})
  const [urls, setUrls] = useState({})
  const load = useCallback(async () => {
    const { data } = await supabase.from('mail_messages').select('*').eq('thread_id', threadId).neq('folder', 'draft').order('created_at')
    const rows = (data || []).filter((m) => folder === 'trash' ? true : m.folder !== 'trash').sort((a, b) => new Date(whenOf(a)) - new Date(whenOf(b)))
    setMsgs(rows)
    if (rows.length) setOpen({ [rows[rows.length - 1].id]: true, ...Object.fromEntries(rows.filter((m) => !m.is_read).map((m) => [m.id, true])) })
    const unread = rows.filter((m) => !m.is_read).map((m) => m.id)
    if (unread.length) { await supabase.from('mail_messages').update({ is_read: true }).in('id', unread); onChanged() }
    // pictures inside the emails (cid:) need a short-lived link
    const inline = rows.flatMap((m) => (m.attachments || []).filter((a) => a.cid))
    if (inline.length) {
      const { data: signed } = await supabase.storage.from('mail').createSignedUrls(inline.map((a) => a.path), 3600)
      setUrls(Object.fromEntries((signed || []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl])))
    }
  }, [threadId, folder, onChanged])
  useEffect(() => { load() }, [load]) // eslint-disable-line react-hooks/set-state-in-effect -- state is set after the request resolves

  const download = async (a) => {
    const { data } = await supabase.storage.from('mail').createSignedUrl(a.path, 300, { download: a.name })
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener')
    else toast('Couldn’t open that file')
  }
  const update = async (patch, ids = msgs.map((m) => m.id)) => { await supabase.from('mail_messages').update(patch).in('id', ids); onChanged() }
  if (!msgs) return <div className="wm-empty">Loading…</div>
  if (!msgs.length) return <div className="wm-empty">This conversation is empty. <button type="button" className="wm-link" onClick={onBack}>Back</button></div>
  const last = msgs[msgs.length - 1]
  const inTrash = msgs.every((m) => m.folder === 'trash')
  const starred = msgs.some((m) => m.starred)

  return (
    <div className="wm-thread">
      <div className="wm-bar">
        <button type="button" className="wm-icon wm-back" onClick={onBack} aria-label="Back"><ArrowLeftRegular /></button>
        {inTrash ? (
          <>
            <button type="button" className="wm-icon" title="Move back" aria-label="Move back" onClick={async () => { for (const m of msgs) await supabase.from('mail_messages').update({ folder: m.status === 'received' ? 'inbox' : 'sent' }).eq('id', m.id); onChanged(); onBack() }}><ArrowUndoRegular /></button>
            <button type="button" className="wm-icon" title="Delete forever" aria-label="Delete forever" onClick={async () => { if (!window.confirm('Delete this conversation forever?')) return; await supabase.from('mail_messages').delete().in('id', msgs.map((m) => m.id)); onChanged(); onBack() }}><DeleteRegular /></button>
          </>
        ) : (
          <button type="button" className="wm-icon" title="Delete" aria-label="Delete" onClick={async () => { await update({ folder: 'trash' }); toast('Moved to Trash'); onBack() }}><DeleteRegular /></button>
        )}
        <button type="button" className="wm-icon" title="Mark as unread" aria-label="Mark as unread" onClick={async () => { await update({ is_read: false }, [last.id]); onBack() }}><MailUnreadRegular /></button>
        <button type="button" className={`wm-icon ${starred ? 'star' : ''}`} title={starred ? 'Unstar' : 'Star'} aria-label={starred ? 'Unstar' : 'Star'} onClick={async () => { await update({ starred: !starred }, [last.id]); load() }}>{starred ? <StarFilled /> : <StarRegular />}</button>
      </div>
      <h2 className="wm-thread-subject">{baseSubject(last.subject) || '(no subject)'}</h2>
      {msgs.map((m) => (
        <article key={m.id} className={`wm-msg ${open[m.id] ? 'open' : ''}`}>
          <header className="wm-msg-head" onClick={() => setOpen((o) => ({ ...o, [m.id]: !o[m.id] }))}>
            <span className="wm-avatar" style={{ background: m.status === 'received' ? tone(m.from_email) : '#11161A' }} aria-hidden="true">{m.status === 'received' ? initial(m.from_name || m.from_email) : 'W'}</span>
            <span className="wm-msg-who">
              <b>{m.status === 'received' ? (m.from_name || m.from_email) : (m.from_name || 'Wanda')}</b>
              {m.status === 'received' && m.from_name && <small className="wm-msg-addr">&lt;{m.from_email}&gt;</small>}
              {open[m.id] ? <small className="wm-msg-to">to {(m.to_emails || []).join(', ')}{m.cc_emails?.length ? `, cc ${m.cc_emails.join(', ')}` : ''}</small> : <small className="wm-msg-snip">{m.snippet}</small>}
            </span>
            <time>{longDate(whenOf(m))}</time>
          </header>
          {open[m.id] && (
            <>
              <Body m={m} urls={urls} />
              {(m.attachments || []).filter((a) => !a.inline).length > 0 && (
                <div className="wm-atts">{m.attachments.filter((a) => !a.inline).map((a) => <button type="button" key={a.path} className="wm-att" onClick={() => download(a)}><AttachRegular /> {a.name} <small>{size(a.size || 0)}</small></button>)}</div>
              )}
            </>
          )}
        </article>
      ))}
      <div className="wm-replies">
        <button type="button" className="wm-pill" onClick={() => onReply(last, 'reply')}><ArrowReplyRegular /> Reply</button>
        {[...(last.to_emails || []), ...(last.cc_emails || [])].filter((e) => e !== ADDRESS).length + (last.status === 'received' ? 1 : 0) > 1 && <button type="button" className="wm-pill" onClick={() => onReply(last, 'all')}><ArrowReplyAllRegular /> Reply all</button>}
        <button type="button" className="wm-pill" onClick={() => onReply(last, 'forward')}><ArrowForwardRegular /> Forward</button>
      </div>
    </div>
  )
}

/** Your name on emails ("Tolu from Wanda") and the signature under each one. */
function Signature({ me, onClose, toast }) {
  const [s, setS] = useState({ display_name: '', signature: '' })
  useEffect(() => {
    supabase.from('mail_settings').select('display_name,signature').eq('user_id', me.id).maybeSingle().then(({ data }) => { if (data) setS({ display_name: data.display_name || '', signature: data.signature || '' }) })
  }, [me.id])
  const save = async () => {
    const { error } = await supabase.from('mail_settings').upsert({ user_id: me.id, display_name: s.display_name.trim() || null, signature: s.signature.trim() || null, updated_at: new Date().toISOString() })
    toast(error ? 'Couldn’t save' : 'Saved'); if (!error) onClose()
  }
  return (
    <div className="wm-modal" role="dialog" aria-label="Your name and signature" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="wm-modal-card">
        <h3>Your name and signature</h3>
        <label>Your name<input value={s.display_name} onChange={(e) => setS({ ...s, display_name: e.target.value })} placeholder="Tolu" maxLength={40} /></label>
        <small>Emails come from “{s.display_name.trim() || 'Your name'} from Wanda” &lt;{ADDRESS}&gt;.</small>
        <label>Signature<textarea rows={5} value={s.signature} onChange={(e) => setS({ ...s, signature: e.target.value })} placeholder={'Tolu Ade\nBusiness Development, Wanda\n+234 …\nvisitnaija.online'} maxLength={600} /></label>
        <div className="wm-modal-foot"><button type="button" className="wm-pill" onClick={onClose}>Cancel</button><button type="button" className="wm-send" onClick={save}>Save</button></div>
      </div>
    </div>
  )
}

export default function Mail({ profile, session }) {
  const me = useMemo(() => ({ id: session?.user?.id, role: profile?.role }), [session, profile])
  const [folder, setFolder] = useState('inbox')
  const [rows, setRows] = useState(null)
  const [problem, setProblem] = useState(null)
  const [q, setQ] = useState('')
  const [thread, setThread] = useState(null)
  const [compose, setCompose] = useState(null)
  const [counts, setCounts] = useState({ inbox: 0, draft: 0 })
  const [sig, setSig] = useState(false)
  const [note, setNote] = useState(null)
  const [rail, setRail] = useState(false)
  const toast = useCallback((msg) => { setNote(msg); setTimeout(() => setNote((n) => (n === msg ? null : n)), 3200) }, [])

  const load = useCallback(async () => {
    let query = supabase.from('mail_messages').select(COLS)
    query = folder === 'starred' ? query.eq('starred', true).neq('folder', 'trash') : query.eq('folder', folder)
    const term = q.trim().replace(/[%,()]/g, ' ')
    if (term) query = query.or(`subject.ilike.%${term}%,snippet.ilike.%${term}%,from_email.ilike.%${term}%,from_name.ilike.%${term}%`)
    const order = folder === 'inbox' ? 'received_at' : folder === 'sent' ? 'sent_at' : 'updated_at'
    const { data, error } = await query.order(order, { ascending: false, nullsFirst: false }).limit(300)
    if (error) { setProblem(/mail_messages|schema cache|does not exist/i.test(error.message) ? 'Run supabase/update-2026-12-02-mail.sql in Supabase to turn on Mail.' : error.message); setRows([]); return }
    setProblem(null)
    // one line per conversation (drafts stay one per draft)
    const seen = new Set()
    setRows((data || []).filter((m) => folder === 'draft' || (seen.has(m.thread_id) ? false : seen.add(m.thread_id))))
  }, [folder, q])
  const loadCounts = useCallback(async () => {
    const [a, b] = await Promise.all([
      supabase.from('mail_messages').select('id', { count: 'exact', head: true }).eq('folder', 'inbox').eq('is_read', false),
      supabase.from('mail_messages').select('id', { count: 'exact', head: true }).eq('folder', 'draft'),
    ])
    setCounts({ inbox: a.count || 0, draft: b.count || 0 })
  }, [])
  const refresh = useCallback(() => { load(); loadCounts() }, [load, loadCounts])

  useEffect(() => { const t = setTimeout(load, q ? 250 : 0); return () => clearTimeout(t) }, [load, q])
  useEffect(() => { loadCounts(); const t = setInterval(() => { loadCounts(); if (!thread) load() }, 30000); return () => clearInterval(t) }, [loadCounts, load, thread]) // eslint-disable-line react-hooks/set-state-in-effect -- new mail every 30 seconds; state is set when each request resolves

  const newDraft = (patch = {}) => ({ id: crypto.randomUUID(), thread_id: crypto.randomUUID(), to_emails: [], cc_emails: [], bcc_emails: [], subject: '', html: '', attachments: [], created_by: me.id, ...patch })
  const openCompose = (draft) => setCompose((c) => (c && c.id === draft.id ? c : draft))

  const reply = (m, kind) => {
    const name = m.status === 'received' ? (m.from_name || m.from_email) : 'Wanda'
    const quote = `<br><br><div>On ${esc(longDate(whenOf(m)))}, ${esc(name)} wrote:</div><blockquote style="margin:0 0 0 .8em;padding-left:.8em;color:#4b5563">${m.html || esc(m.text || '').replace(/\n/g, '<br>')}</blockquote>`
    if (kind === 'forward') {
      openCompose(newDraft({ subject: `Fwd: ${baseSubject(m.subject)}`, attachments: (m.attachments || []).filter((a) => !a.inline),
        html: `<br><br><div>---------- Forwarded message ----------<br>From: ${esc(name)} &lt;${esc(m.from_email || ADDRESS)}&gt;<br>Date: ${esc(longDate(whenOf(m)))}<br>Subject: ${esc(m.subject)}<br>To: ${esc((m.to_emails || []).join(', '))}</div><br>${m.html || esc(m.text || '').replace(/\n/g, '<br>')}` }))
      return
    }
    const them = m.status === 'received' ? [m.from_email] : (m.to_emails || [])
    const others = kind === 'all' ? [...(m.to_emails || []), ...(m.cc_emails || [])] : []
    const to = [...new Set([...them, ...(kind === 'all' && m.status === 'received' ? (m.to_emails || []) : [])].map((e) => e.toLowerCase()))].filter((e) => e !== ADDRESS)
    const cc = [...new Set(others.map((e) => e.toLowerCase()))].filter((e) => e !== ADDRESS && !to.includes(e))
    openCompose(newDraft({ thread_id: m.thread_id, to_emails: to, cc_emails: kind === 'all' ? cc : [], subject: /^re:/i.test(m.subject || '') ? m.subject : `Re: ${baseSubject(m.subject)}`, in_reply_to: m.message_id || null, refs: [m.refs, m.message_id].filter(Boolean).join(' ') || null, html: quote }))
  }

  const openRow = async (m) => {
    if (m.folder === 'draft') {
      const { data } = await supabase.from('mail_messages').select('*').eq('id', m.id).maybeSingle()
      if (data) openCompose({ ...data, to_emails: data.to_emails || [], cc_emails: data.cc_emails || [], bcc_emails: data.bcc_emails || [], attachments: data.attachments || [] })
      return
    }
    setThread(m.thread_id)
  }
  const star = async (e, m) => { e.stopPropagation(); await supabase.from('mail_messages').update({ starred: !m.starred }).eq('id', m.id); load() }

  if (!MAIL_ROLES.includes(String(profile?.role || '').toLowerCase())) return <div className="wm-empty">Mail is for admins and business developers.</div>

  return (
    <div className="wm">
      <aside className={`wm-rail ${rail ? 'open' : ''}`}>
        <button type="button" className="wm-compose-btn" onClick={() => { openCompose(newDraft()); setRail(false) }}><ComposeRegular /> Compose</button>
        <nav>
          {FOLDERS.map((f) => (
            <button type="button" key={f.id} className={`wm-folder ${folder === f.id ? 'on' : ''}`} onClick={() => { setFolder(f.id); setThread(null); setRail(false) }}>
              {f.icon}<span>{f.label}</span>{f.id === 'inbox' && counts.inbox > 0 && <b>{counts.inbox}</b>}{f.id === 'draft' && counts.draft > 0 && <small>{counts.draft}</small>}
            </button>
          ))}
        </nav>
        <button type="button" className="wm-folder wm-sig" onClick={() => setSig(true)}><SettingsRegular /><span>Name and signature</span></button>
        <p className="wm-addr">{ADDRESS}</p>
        <a className="wm-home" href="/">Back to Wanda</a>
      </aside>

      <section className="wm-main">
        <div className="wm-top">
          <div className="wm-search">
            <button type="button" className="wm-icon wm-railbtn" onClick={() => setRail(true)} aria-label="Folders"><LineHorizontal3Regular /></button>
            <SearchRegular className="wm-search-ic" />
            <input type="search" placeholder="Search mail" value={q} onChange={(e) => { setQ(e.target.value); setThread(null) }} aria-label="Search mail" />
            <button type="button" className="wm-icon" onClick={refresh} aria-label="Refresh"><ArrowClockwiseRegular /></button>
          </div>
        </div>
        {!thread && <p className="wm-folder-name">{FOLDERS.find((f) => f.id === folder)?.label}</p>}

        {thread ? (
          <Thread threadId={thread} folder={folder} onBack={() => { setThread(null); refresh() }} onReply={reply} onChanged={loadCounts} toast={toast} />
        ) : problem ? <div className="wm-empty">{problem}</div>
          : !rows ? <div className="wm-empty">Loading…</div>
            : !rows.length ? <div className="wm-empty">{q ? 'No messages match your search.' : { inbox: 'Your inbox is empty.', starred: 'No starred messages. Star the ones you want to find again.', sent: 'No sent messages yet.', draft: 'No drafts.', trash: 'Trash is empty.' }[folder]}</div>
              : (
                <ul className="wm-list">
                  {rows.map((m) => (
                    <li key={m.id} className={`wm-row ${!m.is_read && m.folder === 'inbox' ? 'unread' : ''}`} onClick={() => openRow(m)}>
                      <span className="wm-row-avatar" style={{ background: tone(m.status === 'received' ? m.from_email : (m.to_emails || [])[0]) }} aria-hidden="true">{initial(m.status === 'received' ? (m.from_name || m.from_email) : (m.to_emails || [])[0])}</span>
                      <button type="button" className={`wm-star ${m.starred ? 'on' : ''}`} onClick={(e) => star(e, m)} aria-label={m.starred ? 'Unstar' : 'Star'}>{m.starred ? <StarFilled /> : <StarRegular />}</button>
                      <span className="wm-row-who">{m.folder === 'draft' ? <em>Draft</em> : null}{m.folder === 'draft' ? ` ${(m.to_emails || []).join(', ')}` : who(m)}</span>
                      <span className="wm-row-text"><b>{m.subject || '(no subject)'}{m.status === 'failed' && <i className="wm-failed"> · Not sent</i>}</b><span className="wm-row-snip"><span className="wm-dash"> – </span>{m.snippet}</span></span>
                      {(m.attachments || []).some((a) => !a.inline) && <AttachRegular className="wm-row-att" aria-label="Has attachments" />}
                      <time>{shortDate(whenOf(m))}</time>
                    </li>
                  ))}
                </ul>
              )}
      </section>

      {!compose && !thread && <button type="button" className="wm-fab" onClick={() => openCompose(newDraft())}><ComposeRegular /> Compose</button>}
      {compose && <Compose key={compose.id} draft={compose} me={me} toast={toast} onClose={() => { setCompose(null); refresh() }} onSent={() => { setCompose(null); refresh() }} />}
      {sig && <Signature me={me} onClose={() => setSig(false)} toast={toast} />}
      {rail && <div className="wm-scrim" onClick={() => setRail(false)} />}
      {note && <div className="wm-toast" role="status">{note}</div>}
    </div>
  )
}
