/**
 * Mail: hello@visitnaija.online inside the CMS, laid out like Gmail. Folders on the left, the list in the
 * middle, a conversation when you open one, and a compose window in the corner. Drafts save as you type.
 * The Email list shows registered members' emails (staff only) to write to, one by one or all at once.
 * Who can use it: admins and moderators; the database checks the same.
 * Sending goes through /api/send-email (mail_send); incoming mail arrives from the Cloudflare Email Worker.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ComposeRegular, MailInboxRegular, MailRegular, SendRegular, DocumentRegular, DeleteRegular, StarRegular, StarFilled, ArrowLeftRegular,
  ArrowReplyRegular, ArrowReplyAllRegular, ArrowForwardRegular, AttachRegular, DismissRegular, TextBoldRegular, TextItalicRegular,
  TextUnderlineRegular, TextBulletListLtrRegular, TextNumberListLtrRegular, LinkRegular, SearchRegular, ArrowClockwiseRegular,
  MailUnreadRegular, MailReadRegular, ArrowUndoRegular, SettingsRegular, SubtractRegular, ArrowMaximizeRegular, LineHorizontal3Regular,
  PeopleRegular, ArrowDownloadRegular, CopyRegular, CheckmarkRegular, DocumentPdfRegular, ImageRegular, DocumentTextRegular, CalendarLtrRegular,
} from '@fluentui/react-icons'
import { supabase } from '../../lib/supabase.js'
import { EventInbox } from './Queues.jsx'
import EventNotice from './EventNotice.jsx'
import Letters from './Letters.jsx'
import { sendEmail } from '../../lib/email.js'
import './mail.css'

const MAIL_ROLES = ['admin', 'super_admin', 'moderator']
const ADDRESS = 'hello@visitnaija.online'
const EMAIL = /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/
const MAX_FILE = 20 * 1024 * 1024
const MAX_TOTAL = 25 * 1024 * 1024
const FOLDERS = [
  { id: 'inbox', label: 'Inbox', icon: <MailInboxRegular /> },
  { id: 'starred', label: 'Starred', icon: <StarRegular /> },
  { id: 'sent', label: 'Sent', icon: <SendRegular /> },
  { id: 'draft', label: 'Drafts', icon: <DocumentRegular /> },
  { id: 'trash', label: 'Trash', icon: <DeleteRegular /> },
]
const STAFF_TYPES = { admin: 'Admin', super_admin: 'Admin', moderator: 'Moderator', editor: 'Editor', sales: 'Business developer' }
/** What kind of user someone is on Wanda. */
const userType = (r) => STAFF_TYPES[r.role] || (r.shop && r.organiser ? 'Shop owner · Organiser' : r.shop ? 'Shop owner' : r.organiser ? 'Event organiser' : 'Member')
const joinedOn = (d) => {
  if (!d) return ''
  const x = new Date(d), today = new Date()
  return x.toDateString() === today.toDateString() ? 'Joined today' : `Joined ${x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(x.getFullYear() !== today.getFullYear() ? { year: 'numeric' } : {}) })}`
}
const SEGMENTS = [['all', 'All members'], ['new', 'Joined in the last 30 days'], ['shops', 'Shop owners'], ['organisers', 'Event organisers']]
const COLS = 'id,thread_id,folder,status,from_email,from_name,to_emails,cc_emails,bcc_emails,subject,snippet,is_read,starred,attachments,error,created_at,updated_at,sent_at,received_at'

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const whenOf = (m) => m.received_at || m.sent_at || m.updated_at || m.created_at
const shortDate = (d) => {
  const x = new Date(d), now = new Date()
  if (x.toDateString() === now.toDateString()) return x.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' })
  return x.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(x.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) })
}
const longDate = (d) => new Date(d).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })
const who = (m) => {
  if (m.folder === 'inbox' || m.status === 'received') return m.from_name || m.from_email
  const to = m.to_emails || []
  return to.length ? `To: ${to.slice(0, 3).join(', ')}${to.length > 3 ? ` and ${to.length - 3} more` : ''}` : '(no recipients)'
}
const baseSubject = (s) => String(s || '').replace(/^\s*((re|fwd?)\s*:\s*)+/i, '').trim()
// a calm colour per sender, like Gmail's letter avatars
const TONES = ['#11161A', '#7a5c00', '#475569', '#0f766e', '#9a3412', '#4d5b2a', '#6b2f5b']
const tone = (s) => TONES[[...String(s || '')].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TONES.length]
const initial = (s) => (String(s || '?').trim().charAt(0) || '?').toUpperCase()
const size = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)
const isImage = (a) => /^image\//.test(a?.type || '') || /\.(png|jpe?g|gif|webp|heic)$/i.test(a?.name || '')
const kindOf = (a) => (isImage(a) ? 'Image' : /pdf$/i.test(a?.type || a?.name || '') ? 'PDF' : (String(a?.name || '').split('.').pop() || 'File').toUpperCase().slice(0, 4))
const FileIcon = ({ a }) => (isImage(a) ? <ImageRegular /> : /pdf$/i.test(a?.type || a?.name || '') ? <DocumentPdfRegular /> : <DocumentTextRegular />)

/** Short-lived links to files in the private mail bucket (pictures for thumbnails). */
function useSigned(paths) {
  const [urls, setUrls] = useState({})
  const key = paths.join('|')
  useEffect(() => {
    if (!key) return undefined
    let live = true
    supabase.storage.from('mail').createSignedUrls(key.split('|'), 3600).then(({ data }) => {
      if (live) setUrls(Object.fromEntries((data || []).filter((s) => s.signedUrl).map((s) => [s.path, s.signedUrl])))
    })
    return () => { live = false }
  }, [key])
  return urls
}

/** A recipient box: addresses become chips; typing suggests Wanda members, shops, places and past contacts. Long lists fold. */
function Recipients({ label, value, onChange, autoFocus }) {
  const [text, setText] = useState('')
  const [hints, setHints] = useState([])
  const [pick, setPick] = useState(0)
  const [all, setAll] = useState(false)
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
  const folded = !all && value.length > 10
  return (
    <div className="wm-rcpt">
      <span className="wm-rcpt-label">{label}</span>
      <div className="wm-chips">
        {(folded ? value.slice(0, 6) : value).map((e) => <span key={e} className={`wm-chip ${EMAIL.test(e) ? '' : 'bad'}`}>{e}<button type="button" onClick={() => onChange(value.filter((x) => x !== e))} aria-label={`Remove ${e}`}><DismissRegular /></button></span>)}
        {folded && <button type="button" className="wm-chip wm-chip-more" onClick={() => setAll(true)}>and {value.length - 6} more</button>}
        {value.length > 10 && all && <button type="button" className="wm-chip wm-chip-more" onClick={() => setAll(false)}>Show fewer</button>}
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

/** Wanda's own dialog in place of the browser's confirm and prompt: a question, an optional text box, and two buttons. */
function Ask({ ask, onDone }) {
  const [value, setValue] = useState(ask.value || '')
  const input = useRef(null)
  useEffect(() => {
    const t = setTimeout(() => (ask.input ? input.current?.focus() : null), 50)
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onDone(null) } }
    window.addEventListener('keydown', key, true)
    return () => { clearTimeout(t); window.removeEventListener('keydown', key, true) }
  }, [ask, onDone])
  const ok = () => onDone(ask.input ? value.trim() || null : true)
  return (
    <div className="wm-ask" role="dialog" aria-modal="true" aria-label={ask.title} onClick={(e) => e.target === e.currentTarget && onDone(null)}>
      <form className="wm-ask-card" onSubmit={(e) => { e.preventDefault(); ok() }}>
        <h3>{ask.title}</h3>
        {ask.body && <p>{ask.body}</p>}
        {ask.input && <input ref={input} value={value} onChange={(e) => setValue(e.target.value)} placeholder={ask.placeholder} inputMode={ask.inputMode} aria-label={ask.title} />}
        <div className="wm-ask-foot">
          <button type="button" className="wm-pill" onClick={() => onDone(null)}>{ask.cancel || 'Cancel'}</button>
          <button type="submit" className={`wm-send ${ask.danger ? 'danger' : ''}`}>{ask.ok || 'OK'}</button>
        </div>
      </form>
    </div>
  )
}

/** Grey rows while the list loads. */
const Skeleton = ({ n = 6 }) => <div aria-busy="true" aria-label="Loading">{Array.from({ length: n }, (_, i) => <div key={i} className="wm-skel"><i /><i /><i /></div>)}</div>

/** A file on an email: a picture shows itself; other files show their type. */
function Attachment({ a, url, onOpen, onRemove }) {
  const pic = isImage(a) && url
  return (
    <span className={`wm-file ${pic ? 'pic' : ''}`}>
      <button type="button" className="wm-file-main" onClick={onOpen} title={onOpen ? `Open ${a.name}` : a.name} disabled={!onOpen}>
        {pic ? <img src={url} alt="" loading="lazy" /> : <span className="wm-file-ic"><FileIcon a={a} /></span>}
        <span className="wm-file-text"><b>{a.name}</b><small>{kindOf(a)} · {size(a.size || 0)}</small></span>
        {onOpen && <ArrowDownloadRegular className="wm-file-dl" aria-hidden="true" />}
      </button>
      {onRemove && <button type="button" className="wm-file-x" onClick={onRemove} aria-label={`Remove ${a.name}`}><DismissRegular /></button>}
    </span>
  )
}

/** The compose window: a draft row that saves itself as you type. Files attach by button, drag and drop, or paste. */
function Compose({ draft, me, onClose, onSent, toast, ask }) {
  const [d, setD] = useState(draft)
  const [showCc, setShowCc] = useState(!!(draft.cc_emails?.length || draft.bcc_emails?.length))
  const [min, setMin] = useState(false)
  const [big, setBig] = useState(false)
  const [saving, setSaving] = useState('')
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(0)
  const [drag, setDrag] = useState(false)
  const [local, setLocal] = useState({}) // pictures just attached: shown from the device straight away
  const body = useRef(null)
  const dirty = useRef(false)
  const fileIn = useRef(null)
  const box = useRef(null)
  const signed = useSigned((d.attachments || []).filter((a) => isImage(a) && !local[a.path]).map((a) => a.path))

  // phones: the window fits the space above the keyboard, so the toolbar and what you type stay in view
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv || !window.matchMedia('(max-width: 900px)').matches) return undefined
    const fit = () => {
      const el = box.current
      if (!el) return
      el.style.setProperty('--wm-vvh', `${Math.round(vv.height)}px`)
      el.style.top = `${Math.round(vv.offsetTop)}px`
    }
    fit()
    vv.addEventListener('resize', fit)
    vv.addEventListener('scroll', fit)
    return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit) }
  }, [])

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
      ...(row.send_mode ? { send_mode: row.send_mode } : {}),
    })
    setSaving(error ? 'Not saved' : 'Saved')
    if (!error) dirty.current = false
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
  const link = async () => {
    // keep the selection: the dialog takes focus away from the message
    const sel = window.getSelection()
    const range = sel && sel.rangeCount && body.current?.contains(sel.anchorNode) ? sel.getRangeAt(0).cloneRange() : null
    const raw = await ask({ title: 'Add a link', input: true, placeholder: 'https://…', inputMode: 'url', ok: 'Add link' })
    if (!raw) return
    const url = /^(https?:\/\/|mailto:)/i.test(raw) ? raw : /^[\w.-]+@[\w.-]+\.\w+$/.test(raw) ? `mailto:${raw}` : `https://${raw.replace(/^\/+/, '')}`
    body.current?.focus()
    if (range) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(range) }
    if (range && !range.collapsed) fmt('createLink', url)
    else fmt('insertHTML', `<a href="${esc(url)}">${esc(raw)}</a>&nbsp;`)
  }

  async function attach(files) {
    const list = [...(files || [])].filter((f) => f && f.size >= 0)
    if (!list.length) return
    let total = (d.attachments || []).reduce((n, a) => n + (a.size || 0), 0)
    for (const f of list) {
      if (f.size > MAX_FILE) { toast(`${f.name} is over 20 MB. Share a link to it instead.`); continue }
      if (total + f.size > MAX_TOTAL) { toast('Attachments can add up to 25 MB per email'); break }
      total += f.size
      setUploading((n) => n + 1)
      const name = f.name || `pasted-${Date.now()}.png`
      const path = `drafts/${d.id}/${Date.now()}-${name.replace(/[^\w.\- ]+/g, '_')}`
      const { error } = await supabase.storage.from('mail').upload(path, f, { contentType: f.type || 'application/octet-stream' })
      setUploading((n) => n - 1)
      if (error) { toast(`Couldn’t attach ${name}`); continue }
      if (/^image\//.test(f.type)) setLocal((l) => ({ ...l, [path]: URL.createObjectURL(f) }))
      // added one at a time from the latest list, so several files in one go all stay
      dirty.current = true
      setD((x) => ({ ...x, attachments: [...(x.attachments || []), { name, size: f.size, type: f.type, path }] }))
    }
  }

  const recipients = [...new Set([...(d.to_emails || []), ...(d.cc_emails || []), ...(d.bcc_emails || [])])]
  const separate = d.send_mode === 'separate'

  async function send() {
    if (!d.to_emails.length) { toast('Add at least one recipient'); return }
    if (recipients.some((e) => !EMAIL.test(e))) { toast('One of the addresses isn’t valid'); return }
    if (!separate && recipients.length > 50) { toast('Over 50 people: turn on “Send to each person separately”'); return }
    if (uploading) { toast('Wait for the attachments to finish'); return }
    if (!d.subject.trim() && !(await ask({ title: 'Send without a subject?', body: 'People are more likely to open an email with a subject.', ok: 'Send anyway', cancel: 'Add one' }))) return
    if (separate && recipients.length > 1 && !(await ask({ title: `Send to ${recipients.length} people?`, body: 'Each person gets their own copy. Anyone who unsubscribed is skipped.', ok: `Send ${recipients.length}` }))) return
    setSending(true)
    if (!(await save(d))) { setSending(false); toast('Couldn’t save the draft. Check your connection.'); return }
    const r = await sendEmail({ type: 'mail_send', id: d.id }).catch(() => null)
    const j = r ? await r.json().catch(() => ({})) : {}
    setSending(false)
    if (!r || !r.ok) { toast(j.error || 'Not sent. Try again.'); return }
    toast(separate ? `Sent to ${j.sent} ${j.sent === 1 ? 'person' : 'people'}${j.skipped ? ` (${j.skipped} unsubscribed, skipped)` : ''}` : 'Message sent')
    onSent()
  }

  async function discard() {
    if (!(await ask({ title: 'Discard this draft?', body: 'The message and its attachments will be deleted.', ok: 'Discard', danger: true }))) return
    await supabase.from('mail_messages').delete().eq('id', d.id)
    // only this draft's own uploads: a forward points at the original email's files, which must stay
    const paths = (d.attachments || []).map((a) => a.path).filter((p) => p.startsWith(`drafts/${d.id}/`))
    if (paths.length) supabase.storage.from('mail').remove(paths)
    onClose(true)
  }

  async function close() {
    if (dirty.current) await save(d)
    onClose(false)
  }

  // Escape closes the window (the draft is saved), unless a dialog is open
  const closeRef = useRef(null)
  useEffect(() => { closeRef.current = close })
  useEffect(() => {
    const key = (e) => { if (e.key === 'Escape' && !document.querySelector('.wm-ask')) closeRef.current() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  return (
    <div ref={box} className={`wm-compose ${min ? 'min' : ''} ${big ? 'big' : ''}`} role="dialog" aria-label="New message"
      onDragOver={(e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); setDrag(true) } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDrag(false) }}
      onDrop={(e) => { if (e.dataTransfer?.files?.length) { e.preventDefault(); setDrag(false); setMin(false); attach(e.dataTransfer.files) } }}>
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
            {recipients.length > 1 && (
              <label className="wm-sep">
                <input type="checkbox" checked={separate} onChange={(e) => change({ send_mode: e.target.checked ? 'separate' : 'together' })} />
                <span><b>Send to each person separately</b><small>{separate ? `${recipients.length} separate emails. No one sees the others; write {first_name} to greet each by name. Anyone who unsubscribed is skipped.` : 'Everyone gets one shared email and can see who else it went to.'}</small></span>
              </label>
            )}
            <input className="wm-subject" placeholder="Subject" value={d.subject} onChange={(e) => change({ subject: e.target.value })} aria-label="Subject" />
          </div>
          <div className="wm-body" ref={body} data-placeholder="Compose email" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label="Message"
            onInput={() => { dirty.current = true; setD((x) => ({ ...x })) }}
            onPaste={(e) => { const files = [...(e.clipboardData?.files || [])]; if (files.length) { e.preventDefault(); attach(files) } }} />
          {(d.attachments?.length > 0 || uploading > 0) && (
            <div className="wm-files">
              {(d.attachments || []).map((a) => (
                <Attachment key={a.path} a={a} url={local[a.path] || signed[a.path]} onRemove={() => change({ attachments: d.attachments.filter((x) => x.path !== a.path) })} />
              ))}
              {uploading > 0 && <span className="wm-file wm-file-busy"><span className="wm-file-text"><b>Attaching {uploading === 1 ? 'a file' : `${uploading} files`}…</b></span></span>}
            </div>
          )}
          {drag && <div className="wm-drop">Drop files to attach</div>}
          <footer className="wm-compose-foot">
            <button type="button" className="wm-send wm-hide-phone" onClick={send} disabled={sending}>{sending ? 'Sending…' : separate && recipients.length > 1 ? `Send ${recipients.length}` : 'Send'}</button>
            <div className="wm-tools" role="toolbar" aria-label="Formatting">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt('bold')} aria-label="Bold" title="Bold"><TextBoldRegular /></button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt('italic')} aria-label="Italic" title="Italic"><TextItalicRegular /></button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt('underline')} aria-label="Underline" title="Underline"><TextUnderlineRegular /></button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt('insertUnorderedList')} aria-label="Bulleted list" title="Bulleted list"><TextBulletListLtrRegular /></button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => fmt('insertOrderedList')} aria-label="Numbered list" title="Numbered list"><TextNumberListLtrRegular /></button>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={link} aria-label="Insert link" title="Insert link"><LinkRegular /></button>
              <button type="button" className="wm-hide-phone" onClick={() => fileIn.current?.click()} aria-label="Attach files" title="Attach files (or drop them here)"><AttachRegular /></button>
              <input ref={fileIn} type="file" multiple hidden onChange={(e) => { attach(e.target.files); e.target.value = '' }} />
            </div>
            <button type="button" className="wm-icon" onClick={discard} aria-label="Discard draft" title="Discard draft"><DeleteRegular /></button>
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
  const fit = () => { try { setH(Math.min(6000, (frame.current?.contentDocument?.documentElement?.scrollHeight || 120) + 8)) } catch { /* cross-origin */ } }
  const onLoad = () => {
    fit()
    // pictures load after the text: grow with them
    try { for (const im of frame.current?.contentDocument?.images || []) if (!im.complete) im.addEventListener('load', fit, { once: true }) } catch { /* cross-origin */ }
    setTimeout(fit, 800)
  }
  return <iframe ref={frame} className="wm-frame" title={m.subject || 'Email'} sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" srcDoc={html} style={{ height: h }} onLoad={onLoad} />
}

/** A conversation: every message in the thread, the newest open. */
function Thread({ threadId, folder, onBack, onReply, onChanged, toast, ask, trash }) {
  const [msgs, setMsgs] = useState(null)
  const [open, setOpen] = useState({})
  const load = useCallback(async () => {
    const { data } = await supabase.from('mail_messages').select('*').eq('thread_id', threadId).neq('folder', 'draft').order('created_at')
    const rows = (data || []).filter((m) => folder === 'trash' ? true : m.folder !== 'trash').sort((a, b) => new Date(whenOf(a)) - new Date(whenOf(b)))
    setMsgs(rows)
    if (rows.length) setOpen({ [rows[rows.length - 1].id]: true, ...Object.fromEntries(rows.filter((m) => !m.is_read).map((m) => [m.id, true])) })
    const unread = rows.filter((m) => !m.is_read).map((m) => m.id)
    if (unread.length) { await supabase.from('mail_messages').update({ is_read: true }).in('id', unread); onChanged() }
  }, [threadId, folder, onChanged])
  useEffect(() => { load() }, [load]) // eslint-disable-line react-hooks/set-state-in-effect -- state is set after the request resolves
  // pictures: inside the emails (cid:) and as attachments
  const urls = useSigned((msgs || []).flatMap((m) => (m.attachments || []).filter((a) => a.cid || isImage(a)).map((a) => a.path)))

  const download = async (a) => {
    const { data } = await supabase.storage.from('mail').createSignedUrl(a.path, 300, { download: a.name })
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener')
    else toast('Couldn’t open that file')
  }
  const update = async (patch, ids = msgs.map((m) => m.id)) => { await supabase.from('mail_messages').update(patch).in('id', ids); onChanged() }
  if (!msgs) return <Skeleton n={3} />
  if (!msgs.length) return <div className="wm-empty">This conversation is empty. <button type="button" className="wm-link" onClick={onBack}>Back</button></div>
  const last = msgs[msgs.length - 1]
  const lastIn = [...msgs].reverse().find((m) => m.status === 'received')
  const inTrash = msgs.every((m) => m.folder === 'trash')
  const starred = msgs.some((m) => m.starred)

  return (
    <div className="wm-thread">
      <div className="wm-bar">
        <button type="button" className="wm-icon wm-back" onClick={onBack} aria-label="Back" title="Back"><ArrowLeftRegular /></button>
        {inTrash ? (
          <>
            <button type="button" className="wm-icon" title="Move back" aria-label="Move back" onClick={async () => { for (const m of msgs) await supabase.from('mail_messages').update({ folder: m.status === 'received' ? 'inbox' : 'sent' }).eq('id', m.id); onChanged(); onBack() }}><ArrowUndoRegular /></button>
            <button type="button" className="wm-icon" title="Delete forever" aria-label="Delete forever" onClick={async () => { if (!(await ask({ title: 'Delete this conversation forever?', body: 'It can’t be brought back.', ok: 'Delete forever', danger: true }))) return; await supabase.from('mail_messages').delete().in('id', msgs.map((m) => m.id)); onChanged(); onBack() }}><DeleteRegular /></button>
          </>
        ) : (
          <button type="button" className="wm-icon" title="Delete" aria-label="Delete" onClick={async () => { await trash(msgs); onBack() }}><DeleteRegular /></button>
        )}
        {lastIn && <button type="button" className="wm-icon" title="Mark as unread" aria-label="Mark as unread" onClick={async () => { await update({ is_read: false }, [lastIn.id]); onBack() }}><MailUnreadRegular /></button>}
        <button type="button" className={`wm-icon ${starred ? 'star' : ''}`} title={starred ? 'Unstar' : 'Star'} aria-label={starred ? 'Unstar' : 'Star'} onClick={async () => { await update({ starred: !starred }, starred ? msgs.map((m) => m.id) : [last.id]); load() }}>{starred ? <StarFilled /> : <StarRegular />}</button>
      </div>
      <h2 className="wm-thread-subject">{baseSubject(last.subject) || '(no subject)'}</h2>
      {msgs.map((m) => (
        <article key={m.id} className={`wm-msg ${open[m.id] ? 'open' : ''}`}>
          <header className="wm-msg-head" onClick={() => setOpen((o) => ({ ...o, [m.id]: !o[m.id] }))}>
            <span className="wm-avatar" style={{ background: m.status === 'received' ? tone(m.from_email) : '#11161A' }} aria-hidden="true">{m.status === 'received' ? initial(m.from_name || m.from_email) : 'W'}</span>
            <span className="wm-msg-who">
              <b>{m.status === 'received' ? (m.from_name || m.from_email) : (m.from_name || 'Wanda')}</b>
              {m.status === 'received' && m.from_name && <small className="wm-msg-addr">&lt;{m.from_email}&gt;</small>}
              {open[m.id]
                ? <small className="wm-msg-to">to {m.sent_count > 1 ? `${m.sent_count} people, each separately` : (m.to_emails || []).join(', ')}{m.cc_emails?.length ? `, cc ${m.cc_emails.join(', ')}` : ''}</small>
                : <small className="wm-msg-snip">{m.snippet}</small>}
            </span>
            <time>{longDate(whenOf(m))}</time>
          </header>
          {open[m.id] && (
            <>
              {m.error && m.status === 'sent' && <p className="wm-note">{m.error}</p>}
              <Body m={m} urls={urls} />
              {(m.attachments || []).filter((a) => !a.inline).length > 0 && (
                <div className="wm-files wm-files-read">
                  {m.attachments.filter((a) => !a.inline).map((a) => <Attachment key={a.path} a={a} url={urls[a.path]} onOpen={() => download(a)} />)}
                </div>
              )}
            </>
          )}
        </article>
      ))}
      <div className="wm-replies">
        <button type="button" className="wm-pill" onClick={() => onReply(last, 'reply')}><ArrowReplyRegular /> Reply</button>
        {[...(last.to_emails || []), ...(last.cc_emails || [])].filter((e) => e !== ADDRESS).length + (last.status === 'received' ? 1 : 0) > 1 && !(last.sent_count > 1) && <button type="button" className="wm-pill" onClick={() => onReply(last, 'all')}><ArrowReplyAllRegular /> Reply all</button>}
        <button type="button" className="wm-pill" onClick={() => onReply(last, 'forward')}><ArrowForwardRegular /> Forward</button>
      </div>
    </div>
  )
}

/** The email list: registered members to write to, filtered, searched, picked one by one or all at once. */
function Audience({ onWrite, toast }) {
  const [segment, setSegment] = useState('all')
  const [q, setQ] = useState('')
  const [data, setData] = useState(null)
  const [problem, setProblem] = useState(null)
  const [picked, setPicked] = useState(() => new Set())
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false)

  const fetchPage = useCallback(async (offset, limit = 100) => {
    const { data: out, error } = await supabase.rpc('mail_audience', { p_segment: segment, p_q: q.trim() || null, p_limit: limit, p_offset: offset })
    if (error) throw error
    return out || { total: 0, reachable: 0, rows: [] }
  }, [segment, q])
  useEffect(() => {
    let live = true
    const t = setTimeout(() => {
      fetchPage(0).then((out) => { if (live) { setData(out); setProblem(null) } }).catch((e) => {
        if (live) { setProblem(/mail_audience|schema cache|does not exist|PGRST202/i.test(`${e.code} ${e.message}`) ? 'Run supabase/update-2026-12-04-mail-lists.sql in Supabase to turn on the email list.' : e.message); setData({ total: 0, reachable: 0, rows: [] }) }
      })
    }, q ? 250 : 0)
    return () => { live = false; clearTimeout(t) }
  }, [fetchPage, q])

  const loadMore = async () => {
    setMore(true)
    try { const out = await fetchPage(data.rows.length); setData((d) => ({ ...d, rows: [...d.rows, ...out.rows] })) } catch (e) { toast(e.message) }
    setMore(false)
  }
  /** Everyone matching the filter who can be emailed (up to 5,000), for Select all, Copy and Download. */
  const everyone = async () => (await fetchPage(0, 5000)).rows
  const toggle = (email) => setPicked((s) => { const n = new Set(s); if (n.has(email)) n.delete(email); else n.add(email); return n })
  const reachableRows = (data?.rows || []).filter((r) => !r.opted_out)
  const allShownPicked = reachableRows.length > 0 && reachableRows.every((r) => picked.has(r.email))

  const selectAll = async () => {
    setBusy(true)
    try { const rows = await everyone(); setPicked(new Set(rows.filter((r) => !r.opted_out).map((r) => r.email))) } catch (e) { toast(e.message) }
    setBusy(false)
  }
  const chosen = async () => (picked.size ? [...picked] : (await everyone()).filter((r) => !r.opted_out).map((r) => r.email))
  const copy = async () => {
    setBusy(true)
    try { const list = await chosen(); await navigator.clipboard.writeText(list.join(', ')); toast(`Copied ${list.length} ${list.length === 1 ? 'email' : 'emails'}`) } catch { toast('Couldn’t copy. Try Download instead.') }
    setBusy(false)
  }
  const download = async () => {
    setBusy(true)
    try {
      const rows = (await everyone()).filter((r) => !r.opted_out && (!picked.size || picked.has(r.email)))
      const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
      const csv = ['full_name,username,email,user_type,joined', ...rows.map((r) => [r.full_name || '', r.username || '', r.email, userType(r), String(r.joined || '').slice(0, 10)].map(cell).join(','))].join('\n')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
      a.download = `wanda-email-list-${segment}-${new Date().toISOString().slice(0, 10)}.csv`
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    } catch (e) { toast(e.message) }
    setBusy(false)
  }
  const write = async () => {
    setBusy(true)
    try {
      const list = await chosen()
      if (!list.length) { toast('No one to write to'); setBusy(false); return }
      if (list.length > 500) { toast(`That’s ${list.length} people. Send to up to 500 at a time: narrow the list or pick people.`); setBusy(false); return }
      onWrite(list)
    } catch (e) { toast(e.message) }
    setBusy(false)
  }

  const count = picked.size
  return (
    <div className="wm-aud">
      <div className="wm-aud-head">
        <div className="wm-segs" role="tablist" aria-label="Who">
          {SEGMENTS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={segment === id} className={`wm-seg ${segment === id ? 'on' : ''}`} onClick={() => { setSegment(id); setPicked(new Set()); setData(null) }}>{label}</button>)}
        </div>
        <label className="wm-aud-search"><SearchRegular /><input type="search" placeholder="Search names, usernames and emails" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the email list" /></label>
      </div>
      {problem ? <div className="wm-empty">{problem}</div> : !data ? <Skeleton /> : (
        <>
          <div className="wm-aud-bar">
            <span className="wm-aud-count">
              {count ? <><b>{count.toLocaleString()}</b> selected</> : <><b>{data.total.toLocaleString()}</b> {data.total === 1 ? 'member' : 'members'}{data.total !== data.reachable ? ` · ${(data.total - data.reachable).toLocaleString()} unsubscribed` : ''}</>}
            </span>
            <span className="wm-aud-actions">
              {count ? <button type="button" className="wm-pill" onClick={() => setPicked(new Set())}>Clear</button> : data.reachable > 0 && <button type="button" className="wm-pill" onClick={selectAll} disabled={busy}>Select all {data.reachable.toLocaleString()}</button>}
              <button type="button" className="wm-icon" onClick={copy} disabled={busy || !data.reachable} title={count ? 'Copy the selected emails' : 'Copy every email in this list'} aria-label="Copy emails"><CopyRegular /></button>
              <button type="button" className="wm-icon" onClick={download} disabled={busy || !data.reachable} title={count ? 'Download the selected people (CSV)' : 'Download this list (CSV)'} aria-label="Download the list"><ArrowDownloadRegular /></button>
              <button type="button" className="wm-send" onClick={write} disabled={busy || !data.reachable}><ComposeRegular /> {count ? `Email ${count.toLocaleString()}` : 'Email all'}</button>
            </span>
          </div>
          {!data.rows.length ? <div className="wm-empty">{q ? 'No one matches your search.' : 'No members here yet.'}</div> : (
            <ul className="wm-list wm-aud-list">
              <li className="wm-aud-row wm-aud-all">
                <label className="wm-check"><input type="checkbox" checked={allShownPicked} onChange={() => setPicked((s) => { const n = new Set(s); reachableRows.forEach((r) => (allShownPicked ? n.delete(r.email) : n.add(r.email))); return n })} aria-label="Select everyone shown" /></label>
                <span>Select everyone shown</span>
              </li>
              {data.rows.map((r) => (
                <li key={r.id} className={`wm-aud-row ${r.opted_out ? 'off' : ''} ${picked.has(r.email) ? 'on' : ''}`} onClick={() => !r.opted_out && toggle(r.email)}>
                  <label className="wm-check" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={picked.has(r.email)} disabled={r.opted_out} onChange={() => toggle(r.email)} aria-label={`Select ${r.name}`} /></label>
                  <span className="wm-row-avatar wm-aud-avatar" style={{ background: tone(r.email) }} aria-hidden="true">{picked.has(r.email) ? <CheckmarkRegular /> : initial(r.name)}</span>
                  <span className="wm-aud-who"><b>{r.full_name || r.username || r.name}</b><small>{r.username ? `@${r.username} · ` : ''}{r.email}</small></span>
                  <span className="wm-aud-tags">
                    <i className={userType(r) === 'Member' ? 'plain' : ''}>{userType(r)}</i>{r.opted_out && <i className="off">Unsubscribed</i>}
                  </span>
                  <time title={r.joined ? new Date(r.joined).toLocaleString('en-GB') : ''}>{joinedOn(r.joined)}</time>
                </li>
              ))}
            </ul>
          )}
          {data.rows.length < data.total && <div className="wm-more"><button type="button" className="wm-pill" onClick={loadMore} disabled={more}>{more ? 'Loading…' : `Show more (${(data.total - data.rows.length).toLocaleString()} left)`}</button></div>}
        </>
      )}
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
  // ?folder=events (or the old Event inbox link) opens the event inbox
  const [folder, setFolder] = useState(() => { const p = new URLSearchParams(window.location.search); return p.get('folder') === 'events' || p.get('tab') === 'event_inbox' ? 'events' : p.get('folder') === 'letters' ? 'letters' : 'inbox' })
  const [rows, setRows] = useState(null)
  const [problem, setProblem] = useState(null)
  const [q, setQ] = useState('')
  const [thread, setThread] = useState(null)
  const [compose, setCompose] = useState(null)
  const [counts, setCounts] = useState({ inbox: 0, draft: 0 })
  const [sig, setSig] = useState(false)
  const [note, setNote] = useState(null)
  const [rail, setRail] = useState(false)
  const [sel, setSel] = useState(() => new Set()) // conversations ticked in the list (thread ids; draft ids in Drafts)
  const [asking, setAsking] = useState(null) // Wanda's own confirm / prompt dialog
  const toast = useCallback((msg, action) => {
    const n = { msg, action, at: Date.now() }
    setNote(n)
    setTimeout(() => setNote((x) => (x === n ? null : x)), action ? 6000 : 3600)
  }, [])
  /** Ask a question in Wanda's own dialog; resolves to true / the typed text, or null if cancelled. */
  const ask = useCallback((opts) => new Promise((resolve) => setAsking({ ...opts, resolve })), [])
  const isList = folder === 'list'
  const isEvents = folder === 'events'
  const isLetters = folder === 'letters'
  const isAdmin = MAIL_ROLES.includes(String(profile?.role || '').toLowerCase()) // admins and moderators: everything in Mail

  const load = useCallback(async () => {
    if (folder === 'list' || folder === 'events' || folder === 'letters') return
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
  useEffect(() => { loadCounts(); const t = setInterval(() => { loadCounts(); if (!thread && !sel.size) load() }, 30000); return () => clearInterval(t) }, [loadCounts, load, thread, sel.size]) // eslint-disable-line react-hooks/set-state-in-effect -- new mail every 30 seconds; state is set when each request resolves

  const newDraft = (patch = {}) => ({ id: crypto.randomUUID(), thread_id: crypto.randomUUID(), to_emails: [], cc_emails: [], bcc_emails: [], subject: '', html: '', attachments: [], created_by: me.id, ...patch })
  const openCompose = (draft) => setCompose((c) => (c && c.id === draft.id ? c : draft))
  const goFolder = (id) => { setFolder(id); setThread(null); setRail(false); setSel(new Set()); setRows(null) }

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
  const keyOf = (m) => (folder === 'draft' ? m.id : m.thread_id)
  const tick = (e, m) => { e.stopPropagation(); setSel((s) => { const n = new Set(s); const k = keyOf(m); if (n.has(k)) n.delete(k); else n.add(k); return n }) }

  /** Move messages to Trash, with Undo (each goes back to the folder it came from). */
  const trash = useCallback(async (msgs) => {
    const before = (msgs || []).filter((m) => m.folder !== 'trash' && m.folder !== 'draft').map((m) => ({ id: m.id, folder: m.folder }))
    if (!before.length) return
    const { error } = await supabase.from('mail_messages').update({ folder: 'trash' }).in('id', before.map((m) => m.id))
    if (error) { toast('That didn’t work. Try again.'); return }
    loadCounts()
    toast(before.length === 1 ? 'Moved to Trash' : 'Conversation moved to Trash', {
      label: 'Undo',
      run: async () => {
        for (const f of [...new Set(before.map((m) => m.folder))]) await supabase.from('mail_messages').update({ folder: f }).in('id', before.filter((m) => m.folder === f).map((m) => m.id))
        refresh()
      },
    })
  }, [toast, loadCounts, refresh])

  /** Bulk actions on the ticked conversations. */
  const bulk = async (action) => {
    const keys = [...sel]
    if (!keys.length) return
    let r
    if (folder === 'draft') {
      if (action !== 'delete' || !(await ask({ title: `Discard ${keys.length} ${keys.length === 1 ? 'draft' : 'drafts'}?`, ok: 'Discard', danger: true }))) return
      r = await supabase.from('mail_messages').delete().in('id', keys)
    } else if (action === 'trash') {
      const { data } = await supabase.from('mail_messages').select('id,folder').in('thread_id', keys).neq('folder', 'draft').neq('folder', 'trash')
      await trash(data || [])
      setSel(new Set()); refresh()
      return
    } else if (action === 'restore') {
      await supabase.from('mail_messages').update({ folder: 'inbox' }).in('thread_id', keys).eq('folder', 'trash').eq('status', 'received')
      r = await supabase.from('mail_messages').update({ folder: 'sent' }).in('thread_id', keys).eq('folder', 'trash').neq('status', 'received')
    } else if (action === 'delete') {
      if (!(await ask({ title: `Delete ${keys.length} ${keys.length === 1 ? 'conversation' : 'conversations'} forever?`, body: 'They can’t be brought back.', ok: 'Delete forever', danger: true }))) return
      r = await supabase.from('mail_messages').delete().in('thread_id', keys).eq('folder', 'trash')
    } else if (action === 'read' || action === 'unread') r = await supabase.from('mail_messages').update({ is_read: action === 'read' }).in('thread_id', keys).eq('folder', 'inbox')
    else if (action === 'star') r = await supabase.from('mail_messages').update({ starred: true }).in('id', (rows || []).filter((m) => keys.includes(m.thread_id)).map((m) => m.id))
    if (r?.error) { toast('That didn’t work. Try again.'); return }
    toast({ restore: 'Moved back', delete: 'Deleted', read: 'Marked as read', unread: 'Marked as unread', star: 'Starred' }[action])
    setSel(new Set()); refresh()
  }

  const writeTo = (emails) => {
    openCompose(newDraft({ to_emails: emails, send_mode: emails.length > 1 ? 'separate' : 'together', html: emails.length > 1 ? 'Hi {first_name},<br><br>' : '' }))
  }

  if (!MAIL_ROLES.includes(String(profile?.role || '').toLowerCase())) return <div className="wm-empty">Mail is for admins and moderators.</div>

  const allTicked = !!rows?.length && rows.every((m) => sel.has(keyOf(m)))
  return (
    <div className="wm">
      <aside className={`wm-rail ${rail ? 'open' : ''}`}>
        <button type="button" className="wm-compose-btn" onClick={() => { openCompose(newDraft()); setRail(false) }}><ComposeRegular /> Compose</button>
        <nav>
          {FOLDERS.map((f) => (
            <button type="button" key={f.id} className={`wm-folder ${folder === f.id ? 'on' : ''}`} onClick={() => goFolder(f.id)}>
              {f.icon}<span>{f.label}</span>{f.id === 'inbox' && counts.inbox > 0 && <b>{counts.inbox}</b>}{f.id === 'draft' && counts.draft > 0 && <small>{counts.draft}</small>}
            </button>
          ))}
          <button type="button" className={`wm-folder wm-folder-list ${isList ? 'on' : ''}`} onClick={() => goFolder('list')}><PeopleRegular /><span>Email list</span></button>
          <button type="button" className={`wm-folder ${isEvents ? 'on' : ''}`} onClick={() => goFolder('events')}><CalendarLtrRegular /><span>Event inbox</span></button>
          {isAdmin && <button type="button" className={`wm-folder ${isLetters ? 'on' : ''}`} onClick={() => goFolder('letters')}><MailRegular /><span>Letters</span></button>}
        </nav>
        <button type="button" className="wm-folder wm-sig" onClick={() => { setSig(true); setRail(false) }}><SettingsRegular /><span>Name and signature</span></button>
        <p className="wm-addr">{ADDRESS}</p>
        <a className="wm-home" href="/">Back to Wanda</a>
      </aside>

      <section className="wm-main">
        <div className="wm-top">
          <div className="wm-search">
            <button type="button" className="wm-icon wm-railbtn" onClick={() => setRail(true)} aria-label="Folders"><LineHorizontal3Regular /></button>
            {isList || isEvents || isLetters ? <b className="wm-top-title">{isList ? 'Email list' : isLetters ? 'Letters' : 'Event inbox'}</b> : (
              <>
                <SearchRegular className="wm-search-ic" />
                <input type="search" placeholder="Search mail" value={q} onChange={(e) => { setQ(e.target.value); setThread(null) }} aria-label="Search mail" />
                <button type="button" className="wm-icon" onClick={refresh} aria-label="Refresh" title="Refresh"><ArrowClockwiseRegular /></button>
              </>
            )}
          </div>
        </div>

        {isEvents ? (
          <div className="wm-events">
            {isAdmin && <EventNotice />}
            <EventInbox />
          </div>
        ) : isLetters ? <Letters toast={toast} ask={ask} /> : isList ? <Audience toast={toast} onWrite={writeTo} /> : (
          <>
            {!thread && (sel.size > 0 ? (
              <div className="wm-selbar">
                <label className="wm-check"><input type="checkbox" checked={allTicked} onChange={() => setSel(allTicked ? new Set() : new Set((rows || []).map(keyOf)))} aria-label="Select all" /></label>
                <b>{sel.size} selected</b>
                <span className="wm-selbar-actions">
                  {folder === 'trash' ? (
                    <>
                      <button type="button" className="wm-icon" onClick={() => bulk('restore')} title="Move back" aria-label="Move back"><ArrowUndoRegular /></button>
                      <button type="button" className="wm-icon" onClick={() => bulk('delete')} title="Delete forever" aria-label="Delete forever"><DeleteRegular /></button>
                    </>
                  ) : folder === 'draft' ? (
                    <button type="button" className="wm-icon" onClick={() => bulk('delete')} title="Discard drafts" aria-label="Discard drafts"><DeleteRegular /></button>
                  ) : (
                    <>
                      <button type="button" className="wm-icon" onClick={() => bulk('trash')} title="Delete" aria-label="Delete"><DeleteRegular /></button>
                      {folder !== 'sent' && <button type="button" className="wm-icon" onClick={() => bulk('read')} title="Mark as read" aria-label="Mark as read"><MailReadRegular /></button>}
                      {folder !== 'sent' && <button type="button" className="wm-icon" onClick={() => bulk('unread')} title="Mark as unread" aria-label="Mark as unread"><MailUnreadRegular /></button>}
                      <button type="button" className="wm-icon" onClick={() => bulk('star')} title="Star" aria-label="Star"><StarRegular /></button>
                    </>
                  )}
                  <button type="button" className="wm-icon" onClick={() => setSel(new Set())} title="Clear selection" aria-label="Clear selection"><DismissRegular /></button>
                </span>
              </div>
            ) : <p className="wm-folder-name">{FOLDERS.find((f) => f.id === folder)?.label}</p>)}

            {thread ? (
              <Thread threadId={thread} folder={folder} onBack={() => { setThread(null); refresh() }} onReply={reply} onChanged={loadCounts} toast={toast} ask={ask} trash={trash} />
            ) : problem ? <div className="wm-empty">{problem}</div>
              : !rows ? <Skeleton />
                : !rows.length ? <div className="wm-empty">{q ? 'No messages match your search.' : { inbox: 'Your inbox is empty.', starred: 'No starred messages. Star the ones you want to find again.', sent: 'No sent messages yet.', draft: 'No drafts.', trash: 'Trash is empty.' }[folder]}</div>
                  : (
                    <ul className="wm-list">
                      {rows.map((m) => {
                        const on = sel.has(keyOf(m))
                        return (
                          <li key={m.id} className={`wm-row ${!m.is_read && m.folder === 'inbox' ? 'unread' : ''} ${on ? 'picked' : ''}`} onClick={() => (sel.size ? tick({ stopPropagation() {} }, m) : openRow(m))}>
                            <label className="wm-check wm-row-check" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={on} onChange={(e) => tick(e, m)} aria-label="Select" /></label>
                            <button type="button" className="wm-row-avatar" style={{ background: on ? '#11161A' : tone(m.status === 'received' ? m.from_email : (m.to_emails || [])[0]) }} onClick={(e) => tick(e, m)} aria-label={on ? 'Unselect' : 'Select'}>{on ? <CheckmarkRegular /> : initial(m.status === 'received' ? (m.from_name || m.from_email) : (m.to_emails || [])[0])}</button>
                            <button type="button" className={`wm-star ${m.starred ? 'on' : ''}`} onClick={(e) => star(e, m)} aria-label={m.starred ? 'Unstar' : 'Star'}>{m.starred ? <StarFilled /> : <StarRegular />}</button>
                            <span className="wm-row-who">{m.folder === 'draft' ? <em>Draft</em> : null}{m.folder === 'draft' ? ` ${(m.to_emails || []).slice(0, 3).join(', ')}${(m.to_emails || []).length > 3 ? ` +${m.to_emails.length - 3}` : ''}` : m.sent_count > 1 ? `To: ${m.sent_count} people` : who(m)}</span>
                            <span className="wm-row-text"><b>{m.subject || '(no subject)'}{m.status === 'failed' && <i className="wm-failed"> · Not sent</i>}</b><span className="wm-row-snip"><span className="wm-dash"> – </span>{m.snippet}</span></span>
                            {(m.attachments || []).some((a) => !a.inline) && <AttachRegular className="wm-row-att" aria-label="Has attachments" />}
                            <time>{shortDate(whenOf(m))}</time>
                          </li>
                        )
                      })}
                    </ul>
                  )}
          </>
        )}
      </section>

      {!compose && !thread && !isList && !isEvents && !sel.size && <button type="button" className="wm-fab" onClick={() => openCompose(newDraft())}><ComposeRegular /> Compose</button>}
      {compose && <Compose key={compose.id} draft={compose} me={me} toast={toast} ask={ask} onClose={() => { setCompose(null); refresh() }} onSent={() => { setCompose(null); refresh() }} />}
      {sig && <Signature me={me} onClose={() => setSig(false)} toast={toast} />}
      {rail && <div className="wm-scrim" onClick={() => setRail(false)} />}
      {asking && <Ask ask={asking} onDone={(v) => { asking.resolve(v); setAsking(null) }} />}
      {note && (
        <div className={`wm-toast ${compose || thread || isList || isEvents || sel.size ? 'low' : ''}`} role="status">
          <span>{note.msg}</span>
          {note.action && <button type="button" onClick={() => { note.action.run(); setNote(null) }}>{note.action.label}</button>}
        </div>
      )}
    </div>
  )
}
