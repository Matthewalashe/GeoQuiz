import { useEffect, useMemo, useRef, useState } from 'react'
import { AddRegular, DismissRegular, ArrowUploadRegular, CheckmarkFilled, EditRegular, DeleteRegular } from '@fluentui/react-icons'
import { supabase } from '../../lib/supabase.js'
import { uploadPostImage, checkPostImage } from '../../lib/sellerPosts.js'
import { cleanLetter, newsletterHtml } from '../../../api/_newsletter.js'

const nameOf = (p) => decodeURIComponent(String(p).split('/').pop()).replace(/\.(jpe?g|png|webp|gif)$/i, '').replace(/^\d+_\w+$/, 'Upload').replace(/[-_]+/g, ' ')

/**
 * CMS → Mail → Letters: the letter every member gets (api/_newsletter.js). Whoever sends it can change the words,
 * the headline picture and the attachments, and sees it exactly as people will. Locked once it starts going out.
 */
export default function Letters({ toast, ask }) {
  const [info, setInfo] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [tested, setTested] = useState(false)
  const [edit, setEdit] = useState(false)
  const [draft, setDraft] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [note, setNote] = useState('') // how sending a batch by hand went
  const [extra, setExtra] = useState([]) // pictures uploaded in this session
  const [uploading, setUploading] = useState(null)
  const heroFile = useRef(null)
  const attachFile = useRef(null)

  async function call(mode, extraBody) {
    const { data } = await supabase.auth.getSession()
    const r = await fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data?.session?.access_token || ''}` }, body: JSON.stringify({ type: 'newsletter', mode, ...extraBody }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.error || 'That didn’t work. Try again.')
    return j
  }
  const take = (j) => { setInfo((x) => ({ ...x, ...j })); if (j.letter) { setDraft(j.letter); setDirty(false) } }
  useEffect(() => { call('status').then(take, (e) => setErr(e.message)) }, [])

  const letter = draft || info?.letter
  const preview = useMemo(() => (letter ? newsletterHtml(cleanLetter(letter), '#') : info?.html), [letter, info?.html])
  const library = useMemo(() => [...new Set([...(info?.library || []), ...extra])], [info?.library, extra])
  const locked = !!info?.started

  const line = (j) => (j.done ? `Sent to all ${j.total}` : j.started ? `Sending: ${j.sent} of ${j.total}. More go out every morning and evening.` : 'Not sent yet')
  const change = (patch) => { setDraft((d) => ({ ...d, ...patch })); setDirty(true) }
  const setSection = (i, patch) => change({ sections: letter.sections.map((s, j) => (j === i ? { ...s, ...patch } : s)) })
  const setItem = (i, k, patch) => setSection(i, { items: letter.sections[i].items.map((it, j) => (j === k ? { ...it, ...patch } : it)) })

  async function save() {
    setBusy(true)
    try { take(await call('save', { letter: draft })); toast('Letter saved') } catch (e) { toast(e.message) }
    setBusy(false)
  }
  async function reset() {
    if (!(await ask({ title: 'Start over?', body: 'The letter goes back to how it was first written.', ok: 'Start over' }))) return
    setBusy(true)
    try { take(await call('reset')); toast('Back to the original') } catch (e) { toast(e.message) }
    setBusy(false)
  }
  async function send(mode) {
    if (dirty) { toast('Save your changes first'); return }
    if (mode === 'all' && !(await ask({ title: `Send the ${info?.label || 'letter'} to every member?`, body: 'It goes out a batch at a time, mornings and evenings. It can’t be changed or stopped after this.', ok: 'Send to everyone' }))) return
    setBusy(true)
    try {
      const j = await call(mode)
      if (mode === 'test') { setTested(true); toast(`Test sent to ${j.to}`) } else { setInfo((x) => ({ ...x, ...j })); setEdit(false); toast(line(j)) }
    } catch (e) { toast(e.message) }
    setBusy(false)
  }
  async function batch() {
    setBusy(true)
    try {
      const j = await call('batch')
      setInfo((x) => ({ ...x, ...j }))
      setNote(j.batch ? `${j.batch} sent just now` : j.waiting ? 'No room left today. More go out tomorrow morning' : 'Nothing left to send')
    } catch (e) { setNote(e.message) }
    setBusy(false)
  }
  async function upload(e, use) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    const bad = await checkPostImage(f)
    if (bad) { toast(bad); return }
    setUploading(use)
    try {
      const { data } = await supabase.auth.getSession()
      const url = await uploadPostImage(data?.session?.user?.id, f)
      setExtra((x) => [...x, url])
      if (use === 'hero') change({ hero: url })
      else change({ attachments: [...letter.attachments, url] })
    } catch (er) { toast(er.message) }
    setUploading(null)
  }
  const toggleFile = (p) => change({ attachments: letter.attachments.includes(p) ? letter.attachments.filter((x) => x !== p) : [...letter.attachments, p] })

  if (err) return <div className="wm-empty">{err}</div>
  if (!info) return <div className="wm-empty">Loading…</div>
  const attached = letter?.attachments || []

  return (
    <div className="wm-letters">
      <div className="wm-letter-head">
        <div>
          <small>{info.label}</small>
          <h2>{letter?.subject || info.subject}</h2>
          <p>{line(info)}{info.saved && !locked ? ` · Edited ${new Date(info.saved).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}${info.savedBy ? ` by ${info.savedBy}` : ''}` : ''}</p>
          {note && <p role="status"><b>{note}</b></p>}
        </div>
        <div className="wm-letter-act">
          {!locked && !edit && <button type="button" className="wm-pill" onClick={() => setEdit(true)}><EditRegular /> Edit letter</button>}
          <button type="button" className="wm-pill" disabled={busy} onClick={() => send('test')}>{busy ? 'Working…' : 'Send test to me'}</button>
          {locked && !info.done && <button type="button" className="wm-send" disabled={busy} onClick={batch}>{busy ? 'Sending…' : 'Send a batch now'}</button>}
          {!locked && <button type="button" className="wm-send" disabled={busy || !tested || dirty} title={tested ? '' : 'Send yourself a test first'} onClick={() => send('all')}>Send to everyone</button>}
        </div>
      </div>

      {edit && !locked && letter && (
        <div className="wm-le">
          {info.canSave === false && <p className="wm-le-warn">Run supabase/update-2026-12-28e-letters.sql in Supabase to save changes.</p>}
          <label className="wm-le-f"><span>Subject</span><input value={letter.subject} maxLength={150} onChange={(e) => change({ subject: e.target.value })} /></label>
          <label className="wm-le-f"><span>Preview line</span><input value={letter.preview} maxLength={200} placeholder="Shows next to the subject in the inbox" onChange={(e) => change({ preview: e.target.value })} /></label>

          <div className="wm-le-f">
            <span>Headline picture</span>
            <div className="wm-le-pics">
              {library.map((p) => (
                <button type="button" key={p} className={letter.hero === p ? 'on' : ''} onClick={() => change({ hero: p })} title={nameOf(p)}>
                  <img src={p} alt="" loading="lazy" />{letter.hero === p && <CheckmarkFilled className="wm-le-tick" />}
                </button>
              ))}
              <button type="button" className={`wm-le-none ${!letter.hero ? 'on' : ''}`} onClick={() => change({ hero: '' })}>No picture</button>
              <button type="button" className="wm-le-up" disabled={!!uploading} onClick={() => heroFile.current?.click()}><ArrowUploadRegular />{uploading === 'hero' ? 'Uploading…' : 'Upload'}</button>
              <input ref={heroFile} type="file" accept="image/*" hidden onChange={(e) => upload(e, 'hero')} />
            </div>
          </div>
          {letter.hero && <label className="wm-le-f"><span>Picture description</span><input value={letter.heroAlt} maxLength={300} placeholder="For people who can’t see pictures" onChange={(e) => change({ heroAlt: e.target.value })} /></label>}

          <label className="wm-le-f"><span>Opening</span><textarea rows={4} value={letter.opening} onChange={(e) => change({ opening: e.target.value })} /><small>Leave a blank line between paragraphs.</small></label>

          {letter.sections.map((s, i) => (
            <div key={i} className="wm-le-sec">
              <div className="wm-le-sec-top">
                <input className="wm-le-sec-title" value={s.title} placeholder="Section heading" maxLength={80} onChange={(e) => setSection(i, { title: e.target.value })} />
                <div className="wm-le-seg">
                  <button type="button" className={s.style !== 'cards' ? 'on' : ''} onClick={() => setSection(i, { style: 'list' })}>List</button>
                  <button type="button" className={s.style === 'cards' ? 'on' : ''} onClick={() => setSection(i, { style: 'cards' })}>Cards</button>
                </div>
                <button type="button" className="wm-icon" aria-label="Remove section" title="Remove section" onClick={() => change({ sections: letter.sections.filter((_, j) => j !== i) })}><DeleteRegular /></button>
              </div>
              {s.items.map((it, k) => (
                <div key={k} className="wm-le-item">
                  <input value={it.title} placeholder="Title" maxLength={80} onChange={(e) => setItem(i, k, { title: e.target.value })} />
                  <input value={it.text} placeholder="Line" maxLength={300} onChange={(e) => setItem(i, k, { text: e.target.value })} />
                  <button type="button" className="wm-icon" aria-label="Remove line" onClick={() => setSection(i, { items: s.items.filter((_, j) => j !== k) })}><DismissRegular /></button>
                </div>
              ))}
              {s.items.length < 12 && <button type="button" className="wm-le-add" onClick={() => setSection(i, { items: [...s.items, { title: '', text: '' }] })}><AddRegular /> Add a line</button>}
            </div>
          ))}
          {letter.sections.length < 6 && <button type="button" className="wm-le-add" onClick={() => change({ sections: [...letter.sections, { title: '', style: 'list', items: [{ title: '', text: '' }] }] })}><AddRegular /> Add a section</button>}

          <label className="wm-le-f"><span>Conclusion</span><textarea rows={3} value={letter.closing} onChange={(e) => change({ closing: e.target.value })} /></label>
          <div className="wm-le-row">
            <label className="wm-le-f"><span>Button</span><input value={letter.button} maxLength={60} placeholder="No button" onChange={(e) => change({ button: e.target.value })} /></label>
            <label className="wm-le-f"><span>Button opens</span><input value={letter.buttonUrl} maxLength={300} placeholder="/" onChange={(e) => change({ buttonUrl: e.target.value })} /></label>
          </div>
          <div className="wm-le-row">
            <label className="wm-le-f"><span>Sign-off</span><input value={letter.signoff} maxLength={60} onChange={(e) => change({ signoff: e.target.value })} /></label>
            <label className="wm-le-f"><span>From</span><input value={letter.signature} maxLength={120} onChange={(e) => change({ signature: e.target.value })} /></label>
          </div>

          <div className="wm-le-f">
            <span>Attachments · {attached.length}</span>
            <div className="wm-le-pics">
              {library.map((p) => (
                <button type="button" key={p} className={attached.includes(p) ? 'on' : ''} onClick={() => toggleFile(p)} title={nameOf(p)} aria-pressed={attached.includes(p)}>
                  <img src={p} alt="" loading="lazy" />{attached.includes(p) && <CheckmarkFilled className="wm-le-tick" />}
                </button>
              ))}
              {attached.length < 10 && <button type="button" className="wm-le-up" disabled={!!uploading} onClick={() => attachFile.current?.click()}><ArrowUploadRegular />{uploading === 'file' ? 'Uploading…' : 'Upload'}</button>}
              <input ref={attachFile} type="file" accept="image/*" hidden onChange={(e) => upload(e, 'file')} />
            </div>
          </div>

          <div className="wm-le-foot">
            <button type="button" className="wm-le-reset" disabled={busy} onClick={reset}>Start over</button>
            <span />
            <button type="button" className="wm-pill" disabled={busy} onClick={() => { setDraft(info.letter); setDirty(false); setEdit(false) }}>{dirty ? 'Discard' : 'Close'}</button>
            <button type="button" className="wm-send" disabled={busy || !dirty || info.canSave === false} onClick={save}>{busy ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      )}

      {!edit && attached.length > 0 && (
        <div className="wm-letter-files">
          <b>{attached.length} attached</b>
          <div>
            {attached.map((p) => (
              <a key={p} href={p} target="_blank" rel="noopener noreferrer" title={nameOf(p)}><img src={p} alt="" loading="lazy" /><span>{nameOf(p)}</span></a>
            ))}
          </div>
        </div>
      )}
      {preview && <iframe className="wm-letter-frame" title={letter?.subject || 'Letter'} srcDoc={preview} sandbox="allow-same-origin" onLoad={(e) => { const d = e.currentTarget.contentDocument; if (d) e.currentTarget.style.height = `${d.documentElement.scrollHeight + 4}px` }} />}
    </div>
  )
}
