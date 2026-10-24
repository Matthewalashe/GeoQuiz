import { useState } from 'react'
import { ArrowUploadRegular, CheckmarkCircleFilled, DocumentRegular, DismissRegular } from '@fluentui/react-icons'
import { uploadFormFile, isFileAnswer, answerText } from '../lib/events.js'
import { openPrivateDoc } from '../lib/upload.js'
import { toast } from '../lib/share.js'
import './event.css'

const fileName = (v) => decodeURIComponent(String(v).split('/').pop() || 'file')

/**
 * A "File upload" question: the respondent picks a photo or PDF (an ID, certificate, licence…),
 * it uploads straight away to the private bucket, and the answer becomes its path.
 * `scopeId` is the event or booking page the form belongs to.
 */
export function FileField({ field, value, onChange, scopeId, label, preview = false }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function pick(file) {
    if (!file || preview) return
    setBusy(true); setError('')
    try { onChange(await uploadFormFile(scopeId, file)) } catch (e) { setError(e.message) }
    setBusy(false)
  }
  const done = isFileAnswer(value)
  return (
    <div className="er-q er-file">
      {label}
      <div className={`er-file-box ${done ? 'on' : ''}`}>
        {done ? (
          <>
            <CheckmarkCircleFilled className="er-file-ok" />
            <span className="er-file-name">{fileName(value)}</span>
            <button type="button" className="er-file-x" aria-label="Remove file" onClick={() => onChange('')}><DismissRegular /></button>
          </>
        ) : (
          <label className={`ui-btn ${busy ? 'is-busy' : ''}`}>
            <ArrowUploadRegular /> {busy ? 'Uploading…' : 'Choose a photo or PDF'}
            <input type="file" hidden disabled={busy || preview} accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf,.pdf,.heic"
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; pick(f) }} aria-label={field.label || 'Upload a file'} />
          </label>
        )}
      </div>
      <small className="er-file-note">{error || 'Up to 10 MB. Only the organiser can see it.'}</small>
    </div>
  )
}

/** An answer in the organiser's or host's view: text, or a button that opens an uploaded file. */
export function AnswerValue({ value, empty = '' }) {
  if (!isFileAnswer(value)) return <>{answerText(value) || empty}</>
  async function open() {
    const tab = window.open('', '_blank')
    try { const url = await openPrivateDoc(value); if (tab) tab.location.href = url; else window.location.href = url }
    catch (e) { tab?.close(); toast(e.message) }
  }
  return <button type="button" className="er-file-open" onClick={open}><DocumentRegular /> {fileName(value)}</button>
}
