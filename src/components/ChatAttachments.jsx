import { useEffect, useRef, useState } from 'react'
import {
  PlayFilled, PauseFilled, DocumentRegular, ArrowDownloadRegular, DismissRegular, AddRegular, DeleteRegular,
  FormRegular, CheckmarkCircleFilled,
} from '@fluentui/react-icons'
import { chatFileUrl, sizeText, durationText } from '../lib/chatMedia.js'

// What photos, videos, voice notes, documents and forms look like inside a chat bubble, and the sheets
// for making and filling in a form.

/** A signed link for a chat file (or the local preview while it's still uploading). */
function useFileUrl(media, localUrl, download) {
  const [got, setGot] = useState({ path: null, url: null })
  useEffect(() => {
    if (localUrl || !media?.path) return undefined
    let live = true
    chatFileUrl(media.path, download ? { download } : undefined).then((url) => { if (live) setGot({ path: media.path, url }) })
    return () => { live = false }
  }, [media?.path, localUrl, download])
  return localUrl || (got.path === media?.path ? got.url : null)
}

/** Keeps the picture's shape before it loads, within the bubble's size. */
function box(media, max = 260) {
  const w = media?.w || 4, h = media?.h || 3
  const s = Math.min(max / w, (max * 1.25) / h, 1e9)
  return { width: Math.round(w * s), aspectRatio: `${w} / ${h}` }
}

export function ChatPhoto({ media, localUrl, onOpen }) {
  const url = useFileUrl(media, localUrl)
  return (
    <button type="button" className="cva-photo" style={box(media)} onClick={() => url && onOpen?.(url)} aria-label="Open photo">
      {url ? <img src={url} alt="" /> : <span className="cva-skel" />}
    </button>
  )
}

export function ChatVideo({ media, localUrl }) {
  const url = useFileUrl(media, localUrl)
  return (
    <div className="cva-video" style={box(media)}>
      {url ? <video src={url} controls playsInline preload="metadata" /> : <span className="cva-skel" />}
      {media?.duration > 0 && !url && <small>{durationText(media.duration)}</small>}
    </div>
  )
}

export function VoiceNote({ media, localUrl, mine }) {
  const url = useFileUrl(media, localUrl)
  const ref = useRef(null)
  const [playing, setPlaying] = useState(false)
  const [at, setAt] = useState(0)
  const total = media?.duration || 0
  const toggle = () => {
    const a = ref.current
    if (!a) return
    if (a.paused) a.play().catch(() => {}); else a.pause()
  }
  const seek = (e) => {
    const a = ref.current, r = e.currentTarget.getBoundingClientRect()
    if (!a || !total) return
    a.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (Number.isFinite(a.duration) ? a.duration : total)
  }
  const shown = playing || at > 0 ? at : total
  return (
    <div className={`cva-voice ${mine ? 'cva-voice--mine' : ''}`}>
      <button type="button" className="cva-play" onClick={toggle} disabled={!url} aria-label={playing ? 'Pause' : 'Play voice note'}>{playing ? <PauseFilled /> : <PlayFilled />}</button>
      <div className="cva-wave" onClick={seek} role="presentation">
        {Array.from({ length: 28 }, (_, i) => <i key={i} style={{ height: `${30 + ((i * 37) % 70)}%` }} className={total && at / total > i / 28 ? 'on' : ''} />)}
      </div>
      <small>{durationText(shown)}</small>
      {url && (
        <audio ref={ref} src={url} preload="metadata"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onEnded={() => { setPlaying(false); setAt(0) }} onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)} />
      )}
    </div>
  )
}

export function ChatDocument({ media, localUrl }) {
  const url = useFileUrl(media, localUrl, media?.name || true)
  const ext = (media?.name?.match(/\.([a-z0-9]+)$/i)?.[1] || 'file').toUpperCase()
  return (
    <a className="cva-doc" href={url || undefined} target="_blank" rel="noopener noreferrer" download={media?.name} aria-disabled={!url}>
      <span className="cva-doc-ico"><DocumentRegular /><em>{ext}</em></span>
      <span className="cva-doc-txt"><b>{media?.name || 'Document'}</b><small>{media?.size ? sizeText(media.size) : ''}{media?.size ? ' · ' : ''}{ext}</small></span>
      <ArrowDownloadRegular className="cva-doc-go" />
    </a>
  )
}

export function ChatForm({ media, mine, filled, onFill }) {
  const n = media?.fields?.length || 0
  return (
    <div className="cva-form">
      <span className="cva-form-ico"><FormRegular /></span>
      <b>{media?.title || 'Form'}</b>
      {media?.note && <p>{media.note}</p>}
      <small>{n} {n === 1 ? 'question' : 'questions'}</small>
      {mine ? <span className="cva-form-state">{filled ? <><CheckmarkCircleFilled /> Filled in</> : 'Waiting for their answers'}</span>
        : filled ? <span className="cva-form-state"><CheckmarkCircleFilled /> You filled this in</span>
          : <button type="button" className="ui-btn ui-btn--primary" onClick={onFill}>Fill in</button>}
    </div>
  )
}

export function ChatFormReply({ media }) {
  return (
    <div className="cva-reply">
      <div className="cva-reply-head"><CheckmarkCircleFilled /> <b>{media?.title || 'Form'}</b></div>
      <dl>
        {(media?.answers || []).map((a, i) => <div key={i}><dt>{a.label}</dt><dd>{a.value || '·'}</dd></div>)}
      </dl>
    </div>
  )
}

export function PhotoViewer({ url, onClose }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="cva-viewer" role="dialog" aria-label="Photo" onClick={onClose}>
      <button type="button" className="cva-viewer-x" aria-label="Close"><DismissRegular /></button>
      <img src={url} alt="" onClick={(e) => e.stopPropagation()} />
    </div>
  )
}

// ── Forms ──
const TYPES = [['text', 'Short answer'], ['long', 'Paragraph'], ['choice', 'One choice'], ['multi', 'Checkboxes'], ['number', 'Number'], ['date', 'Date'], ['phone', 'Phone number'], ['email', 'Email']]
const withOptions = (t) => t === 'choice' || t === 'multi'
const newQ = () => ({ id: `q${Math.random().toString(36).slice(2, 8)}`, label: '', type: 'text', required: false, options: '' })

function Sheet({ title, onClose, children, footer }) {
  return (
    <div className="cva-sheet-back" onClick={onClose}>
      <div className="cva-sheet" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <header><b>{title}</b><button type="button" className="cv-icon" onClick={onClose} aria-label="Close"><DismissRegular /></button></header>
        <div className="cva-sheet-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </div>
    </div>
  )
}

/** Make a form to send in the chat: a title, a note and up to 20 questions. */
export function FormBuilder({ onSend, onClose }) {
  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [qs, setQs] = useState([newQ()])
  const [err, setErr] = useState('')
  const set = (i, patch) => setQs(qs.map((q, j) => (j === i ? { ...q, ...patch } : q)))
  const send = () => {
    const fields = qs.map((q) => ({
      id: q.id, label: q.label.trim().slice(0, 160), type: q.type, required: !!q.required,
      ...(withOptions(q.type) ? { options: [...new Set(q.options.split('\n').map((o) => o.trim().slice(0, 80)).filter(Boolean))].slice(0, 20) } : {}),
    })).filter((q) => q.label)
    if (!title.trim()) return setErr('Give the form a title')
    if (!fields.length) return setErr('Add at least one question')
    const bad = fields.find((q) => q.options && q.options.length < 2)
    if (bad) return setErr(`“${bad.label}” needs at least two options, one per line`)
    onSend({ type: 'form', title: title.trim().slice(0, 100), ...(note.trim() ? { note: note.trim().slice(0, 300) } : {}), fields })
  }
  return (
    <Sheet title="Send a form" onClose={onClose}
      footer={<>{err && <p className="cva-err" role="alert">{err}</p>}<button type="button" className="ui-btn ui-btn--primary" onClick={send}>Send form</button></>}>
      <label className="cva-f"><span>Title</span><input value={title} maxLength={100} placeholder="e.g. Order details, Booking form" onChange={(e) => { setTitle(e.target.value); setErr('') }} /></label>
      <label className="cva-f"><span>Note (optional)</span><textarea rows={2} value={note} maxLength={300} placeholder="What it's for" onChange={(e) => setNote(e.target.value)} /></label>
      {qs.map((q, i) => (
        <div className="cva-q" key={q.id}>
          <div className="cva-q-top">
            <input value={q.label} maxLength={160} placeholder={`Question ${i + 1}`} aria-label={`Question ${i + 1}`} onChange={(e) => { set(i, { label: e.target.value }); setErr('') }} />
            <select value={q.type} aria-label="Answer type" onChange={(e) => set(i, { type: e.target.value })}>{TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </div>
          {withOptions(q.type) && <textarea rows={3} value={q.options} placeholder={'Options, one per line\nSmall\nMedium\nLarge'} onChange={(e) => set(i, { options: e.target.value })} />}
          <div className="cva-q-row">
            <label className="cva-req"><input type="checkbox" checked={q.required} onChange={(e) => set(i, { required: e.target.checked })} /> Required</label>
            {qs.length > 1 && <button type="button" className="cv-icon" aria-label="Delete question" onClick={() => setQs(qs.filter((_, j) => j !== i))}><DeleteRegular /></button>}
          </div>
        </div>
      ))}
      {qs.length < 20 && <button type="button" className="ui-btn cva-add" onClick={() => setQs([...qs, newQ()])}><AddRegular /> Add a question</button>}
    </Sheet>
  )
}

/** Fill in a form someone sent; the answers go back as a message. */
export function FormFill({ form, onSend, onClose }) {
  const [a, setA] = useState({})
  const [err, setErr] = useState('')
  const set = (id, v) => { setA({ ...a, [id]: v }); setErr('') }
  const send = () => {
    for (const f of form.fields || []) {
      const v = a[f.id]
      const empty = v == null || (Array.isArray(v) ? !v.length : !String(v).trim())
      if (f.required && empty) return setErr(`Answer “${f.label}”`)
      if (!empty && f.type === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v).trim())) return setErr(`“${f.label}” needs a valid email`)
      if (!empty && f.type === 'phone' && String(v).replace(/\D/g, '').length < 7) return setErr(`“${f.label}” needs a phone number`)
    }
    const answers = (form.fields || []).map((f) => ({ label: f.label, value: Array.isArray(a[f.id]) ? a[f.id].join(', ') : String(a[f.id] ?? '').trim().slice(0, 1000) }))
    if (!answers.some((x) => x.value)) return setErr('Answer at least one question')
    onSend({ type: 'form_reply', form: form.id, title: form.title, answers })
  }
  return (
    <Sheet title={form.title || 'Form'} onClose={onClose}
      footer={<>{err && <p className="cva-err" role="alert">{err}</p>}<button type="button" className="ui-btn ui-btn--primary" onClick={send}>Send answers</button></>}>
      {form.note && <p className="cva-note">{form.note}</p>}
      {(form.fields || []).map((f) => {
        const label = <span>{f.label}{f.required && <em aria-hidden="true"> *</em>}</span>
        if (withOptions(f.type)) {
          const list = Array.isArray(a[f.id]) ? a[f.id] : []
          return (
            <fieldset className="cva-f" key={f.id}><legend>{label}</legend>
              <div className="cva-opts">
                {(f.options || []).map((o) => {
                  const on = f.type === 'multi' ? list.includes(o) : a[f.id] === o
                  return (
                    <label key={o} className={on ? 'on' : ''}>
                      <input type={f.type === 'multi' ? 'checkbox' : 'radio'} name={f.id} checked={on}
                        onChange={() => set(f.id, f.type === 'multi' ? (on ? list.filter((x) => x !== o) : [...list, o]) : o)} /> {o}
                    </label>
                  )
                })}
              </div>
            </fieldset>
          )
        }
        const props = { value: a[f.id] || '', onChange: (e) => set(f.id, e.target.value) }
        return (
          <label className="cva-f" key={f.id}>{label}
            {f.type === 'long' ? <textarea rows={3} maxLength={1000} {...props} />
              : <input type={{ number: 'number', date: 'date', phone: 'tel', email: 'email' }[f.type] || 'text'} inputMode={f.type === 'number' ? 'decimal' : f.type === 'phone' ? 'tel' : undefined} maxLength={300} {...props} />}
          </label>
        )
      })}
    </Sheet>
  )
}
