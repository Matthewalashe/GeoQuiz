import { useMemo, useState } from 'react'
import { DismissRegular, AddRegular } from '@fluentui/react-icons'
import { BASE_COLUMNS, attendanceTable, attendanceXlsx, attendancePdf, attendanceDocx, attendanceJpeg } from '../lib/attendance.js'
import { toast } from '../lib/share.js'
import { trackFeature } from '../lib/analytics.js'

const SUGGEST = ['Signature', 'Time in', 'Table']
const keyOf = (event) => `wanda.attendance.${event.id}`
function saved(event) { try { return JSON.parse(localStorage.getItem(keyOf(event)) || 'null') } catch { return null } }

/**
 * The attendance sheet (Premium): choose the columns, add your own, fill it with registered guests
 * or leave it blank, and download it as Excel, PDF, Word or JPEG.
 */
export default function AttendanceSheet({ event, rsvps }) {
  const start = saved(event)
  const [cols, setCols] = useState(start?.cols || BASE_COLUMNS.map((c) => c.key))
  const [extra, setExtra] = useState(start?.extra || [])
  const [fill, setFill] = useState(start?.fill || 'guests')
  const [blanks, setBlanks] = useState(start?.blanks ?? 10)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState('')
  const questions = useMemo(() => (Array.isArray(event.registration_fields) ? event.registration_fields : [])
    .filter((f) => f.type !== 'section' && f.type !== 'file' && f.label && f.label.length <= 40).map((f) => f.label), [event.registration_fields])
  const suggestions = [...SUGGEST, ...questions].filter((s, i, a) => a.indexOf(s) === i && !extra.some((e) => e.toLowerCase() === s.toLowerCase()) && !BASE_COLUMNS.some((c) => c.label.toLowerCase() === s.toLowerCase())).slice(0, 8)
  const remember = (patch) => { try { localStorage.setItem(keyOf(event), JSON.stringify({ cols, extra, fill, blanks, ...patch })) } catch { /* storage blocked */ } }
  const toggle = (k) => { const next = cols.includes(k) ? cols.filter((x) => x !== k) : [...cols, k]; setCols(next); remember({ cols: next }) }
  const add = (label) => { const l = label.trim().slice(0, 40); if (!l || extra.length >= 8 || extra.some((e) => e.toLowerCase() === l.toLowerCase())) return; const next = [...extra, l]; setExtra(next); setDraft(''); remember({ extra: next }) }
  const remove = (l) => { const next = extra.filter((x) => x !== l); setExtra(next); remember({ extra: next }) }
  const table = attendanceTable(event, rsvps, { columns: cols, extra, fill, blanks: Math.max(0, Math.min(200, Number(blanks) || 0)) })
  const guests = fill === 'guests' ? table.rows.length - (Number(blanks) || 0) : 0

  async function get(kind) {
    setBusy(kind)
    try {
      await ({ xlsx: attendanceXlsx, pdf: attendancePdf, docx: attendanceDocx, jpg: attendanceJpeg })[kind](event, table)
      trackFeature('event.attendance_sheet', { kind, rows: table.rows.length })
    } catch (e) { toast(e.message || 'That didn’t download. Try again.') }
    setBusy('')
  }

  return (
    <div className="att">
      <div className="att-row">
        <span className="att-label">Columns</span>
        <div className="att-chips">
          <span className="att-chip on fixed">S/N</span>
          {BASE_COLUMNS.map((c) => (
            <button key={c.key} type="button" className={`att-chip ${cols.includes(c.key) ? 'on' : ''}`} aria-pressed={cols.includes(c.key)} onClick={() => toggle(c.key)} disabled={c.key === 'name'}>{c.label}</button>
          ))}
          {extra.map((l) => (
            <span key={l} className="att-chip on">{l}<button type="button" aria-label={`Remove ${l}`} onClick={() => remove(l)}><DismissRegular /></button></span>
          ))}
        </div>
      </div>
      <form className="att-add" onSubmit={(e) => { e.preventDefault(); add(draft) }}>
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Add a column, e.g. Signature" maxLength={40} aria-label="New column name" />
        <button type="submit" className="ui-btn" disabled={!draft.trim() || extra.length >= 8}><AddRegular /> Add</button>
      </form>
      {suggestions.length > 0 && (
        <div className="att-suggest">{suggestions.map((s) => <button key={s} type="button" onClick={() => add(s)}>+ {s}</button>)}</div>
      )}
      <div className="att-row">
        <span className="att-label">Fill with</span>
        <div className="att-chips">
          <button type="button" className={`att-chip ${fill === 'guests' ? 'on' : ''}`} aria-pressed={fill === 'guests'} onClick={() => { setFill('guests'); remember({ fill: 'guests' }) }}>Registered guests</button>
          <button type="button" className={`att-chip ${fill === 'blank' ? 'on' : ''}`} aria-pressed={fill === 'blank'} onClick={() => { setFill('blank'); remember({ fill: 'blank' }) }}>Blank sheet</button>
        </div>
      </div>
      <label className="att-row att-blanks">
        <span className="att-label">{fill === 'guests' ? 'Blank rows for walk-ins' : 'Rows'}</span>
        <input type="number" inputMode="numeric" min={0} max={200} value={blanks} onChange={(e) => { setBlanks(e.target.value); remember({ blanks: e.target.value }) }} />
      </label>
      <p className="att-sum">{fill === 'guests' ? `${guests} guest${guests === 1 ? '' : 's'} + ${Number(blanks) || 0} blank rows` : `${table.rows.length} blank rows`} · {table.head.length} columns</p>
      <div className="att-get">
        {[['xlsx', 'Excel'], ['pdf', 'PDF'], ['docx', 'Word'], ['jpg', 'JPEG']].map(([k, l]) => (
          <button key={k} type="button" className="ui-btn" onClick={() => get(k)} disabled={!!busy}>{busy === k ? 'Making…' : l}</button>
        ))}
      </div>
    </div>
  )
}
