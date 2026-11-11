/**
 * Event form responses: the summary behind the charts (like Google Forms' Summary tab), and exports
 * to CSV, Excel, Word and PDF. The export libraries load only when someone exports.
 */
import { supabase } from './supabase.js'
import { answerable, answerText, isFileAnswer, isOther, OTHER_PREFIX, NUMERIC_TYPES, OPTION_TYPES, fileName } from './events.js'

export const guestName = (r) => r.guest_name || r.profiles?.full_name || r.profiles?.username || 'Guest'
const statusText = (r) => (r.approval_status === 'pending' ? (r.waitlist ? 'Waitlist' : 'Waiting for approval') : r.approval_status === 'declined' ? 'Declined'
  : r.status === 'interested' ? 'Going' : r.status === 'pending' ? 'Paying' : 'Not going')

/** Everyone who filled the form (cancelled and abandoned payments left out). */
export const responsesOf = (rsvps) => (rsvps || []).filter((r) => r.status !== 'not_interested')

/** One row per response, the same columns in every export. */
export function responseTable(event, rsvps) {
  const fields = answerable(event.registration_fields)
  const head = ['Name', 'Email', 'Phone', 'Status', 'Tickets', 'Paid', 'Checked in', 'Registered', ...fields.map((f) => f.label)]
  const rows = responsesOf(rsvps).map((r) => [
    guestName(r), r.guest_email || '', r.guest_phone || '', statusText(r), r.qty || 1,
    r.payment_status === 'paid' ? `₦${Number(r.amount || 0).toLocaleString('en-NG')}` : r.has_paid ? (r.organizer_confirmed ? 'Confirmed' : 'Says paid') : '',
    r.checked_in_at ? new Date(r.checked_in_at).toLocaleString('en-NG') : '', new Date(r.created_at).toLocaleString('en-NG'),
    ...fields.map((f) => { const v = r.answers?.[f.id]; return isFileAnswer(v) ? fileName(v) : answerText(v) }),
  ])
  return { head, rows }
}

const day = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }

/** Registrations per day, from the first to the last (or today), gaps filled with 0. */
export function dailySeries(rsvps) {
  const list = responsesOf(rsvps)
  if (!list.length) return []
  const counts = {}
  for (const r of list) counts[day(r.created_at)] = (counts[day(r.created_at)] || 0) + 1
  const first = new Date(Math.min(...list.map((r) => new Date(r.created_at))))
  const lastSeen = new Date(Math.max(...list.map((r) => new Date(r.created_at))))
  const end = new Date(Math.min(Date.now(), Math.max(lastSeen.getTime(), first.getTime() + 6 * 864e5)))
  const out = []
  for (let d = new Date(first.getFullYear(), first.getMonth(), first.getDate()); d <= end && out.length < 400; d.setDate(d.getDate() + 1)) {
    out.push({ date: day(d), count: counts[day(d)] || 0 })
  }
  return out
}

/** The headline numbers. */
export function kpis(event, rsvps) {
  const list = responsesOf(rsvps)
  const going = list.filter((r) => r.status === 'interested' && (!r.approval_status || r.approval_status === 'approved'))
  const guests = going.reduce((n, r) => n + (r.qty || 1), 0)
  const checkedIn = going.filter((r) => r.checked_in_at).reduce((n, r) => n + (r.qty || 1), 0)
  const revenue = list.filter((r) => r.payment_status === 'paid').reduce((n, r) => n + Number(r.amount || 0), 0)
  return { responses: list.length, guests, checkedIn, revenue, pending: list.filter((r) => r.approval_status === 'pending').length }
}

/**
 * Per question: what the chart shows.
 *   kind 'bars'    options with counts (choice, checkboxes, dropdown), plus "Other" answers
 *   kind 'columns' counts for each value of a scale or rating, with the average
 *   kind 'stats'   numbers: average, lowest, highest
 *   kind 'list'    text, dates, times, emails, phones: the answers
 *   kind 'files'   uploaded files
 */
export function summarise(event, rsvps) {
  const list = responsesOf(rsvps)
  return answerable(event.registration_fields).map((f) => {
    const vals = list.map((r) => ({ v: r.answers?.[f.id], r })).filter(({ v }) => v != null && v !== '' && !(Array.isArray(v) && !v.length))
    const base = { field: f, answered: vals.length, total: list.length }
    if (OPTION_TYPES.includes(f.type)) {
      const counts = Object.fromEntries((f.options || []).map((o) => [o, 0]))
      const others = []
      for (const { v } of vals) {
        for (const a of Array.isArray(v) ? v : [v]) {
          if (isOther(a)) { others.push(a.slice(OTHER_PREFIX.length)); continue }
          counts[a] = (counts[a] || 0) + 1
        }
      }
      const bars = Object.entries(counts).map(([label, count]) => ({ label, count }))
      if (others.length) bars.push({ label: 'Other', count: others.length })
      return { ...base, kind: 'bars', bars, others, multi: f.type === 'multi' }
    }
    if (f.type === 'scale' || f.type === 'rating') {
      const lo = f.type === 'scale' ? f.min ?? 1 : 1, hi = f.max ?? 5
      const nums = vals.map(({ v }) => Number(v)).filter(Number.isFinite)
      const columns = Array.from({ length: hi - lo + 1 }, (_, i) => ({ label: String(lo + i), count: nums.filter((n) => n === lo + i).length }))
      const avg = nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null
      return { ...base, kind: 'columns', columns, avg, max: hi, ends: [f.minLabel, f.maxLabel] }
    }
    if (NUMERIC_TYPES.includes(f.type)) {
      const nums = vals.map(({ v }) => Number(v)).filter(Number.isFinite)
      return { ...base, kind: 'stats', avg: nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null, min: nums.length ? Math.min(...nums) : null, max: nums.length ? Math.max(...nums) : null }
    }
    if (f.type === 'file') return { ...base, kind: 'files', files: vals.map(({ v, r }) => ({ value: v, name: guestName(r) })) }
    return { ...base, kind: 'list', answers: vals.map(({ v, r }) => ({ text: answerText(v), name: guestName(r), at: r.created_at })) }
  })
}

/** Make an event premium from the organiser's wallet: { success } or { success: false, reason, needed, naira }. */
export async function buyEventPremium(eventId) {
  const { data, error } = await supabase.rpc('buy_event_premium', { p_event: eventId })
  if (error) throw new Error(/function/i.test(error.message) ? 'Premium events are not switched on yet.' : error.message)
  return data
}

/** Message everyone going: phone notification and email, sent by the server. Premium only. */
export async function broadcastToGuests(eventId, message) {
  const token = (await supabase.auth.getSession()).data?.session?.access_token
  const r = await fetch('/api/send-email', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ type: 'event_broadcast', eventId, message }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'That didn’t send. Try again.')
  return j
}

// ── exports ──

function download(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const fileBase = (event) => `${event.slug || 'event'}-responses`

/** One CSV cell. A guest's answer that starts like a formula (=, +, -, @) would run when the
 *  organiser opens the file in Excel, so it gets a leading apostrophe and stays text. */
export const csvCell = (c) => {
  const s = String(c ?? '')
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
}

export function exportCsv(event, rsvps) {
  const { head, rows } = responseTable(event, rsvps)
  const csv = [head, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
  download(new Blob(['﻿', csv], { type: 'text/csv' }), `${fileBase(event)}.csv`)
}

/** Excel: a Responses sheet, and a Summary sheet with every question's counts. */
export async function exportXlsx(event, rsvps) {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const { head, rows } = responseTable(event, rsvps)
  const bold = (value) => ({ value: String(value), fontWeight: 'bold' })
  const cell = (v) => (typeof v === 'number' ? { value: v, type: Number } : { value: String(v ?? ''), type: String })
  const sheet1 = [head.map(bold), ...rows.map((r) => r.map(cell))]
  const sheet2 = [[bold('Question'), bold('Answer'), bold('Count'), bold('Share')]]
  for (const s of summarise(event, rsvps)) {
    if (s.kind === 'bars') for (const b of s.bars) sheet2.push([cell(s.field.label), cell(b.label), cell(b.count), cell(pct(b.count, s.answered))])
    else if (s.kind === 'columns') { for (const c of s.columns) sheet2.push([cell(s.field.label), cell(c.label), cell(c.count), cell(pct(c.count, s.answered))]); sheet2.push([cell(s.field.label), cell('Average'), cell(s.avg == null ? '' : Number(s.avg.toFixed(2))), cell('')]) }
    else if (s.kind === 'stats') sheet2.push([cell(s.field.label), cell('Average · lowest · highest'), cell(s.avg == null ? '' : Number(s.avg.toFixed(2))), cell(s.min == null ? '' : `${s.min} to ${s.max}`)])
    else sheet2.push([cell(s.field.label), cell('Answers'), cell(s.answered), cell(pct(s.answered, s.total))])
  }
  const blob = await writeXlsxFile([
    { sheet: 'Responses', data: sheet1, columns: head.map(() => ({ width: 24 })), stickyRowsCount: 1 },
    { sheet: 'Summary', data: sheet2, columns: [{ width: 40 }, { width: 32 }, { width: 10 }, { width: 10 }], stickyRowsCount: 1 },
  ]).toBlob()
  download(blob, `${fileBase(event)}.xlsx`)
}

export const pct = (n, of) => (of ? `${Math.round((n / of) * 100)}%` : '0%')

/** Word: the summary (counts and shares for each question) and every response. */
export async function exportDocx(event, rsvps) {
  const d = await import('docx')
  const { Document, Packer, Paragraph, HeadingLevel, Table, TableRow, TableCell, TextRun, WidthType } = d
  const k = kpis(event, rsvps)
  const tbl = (rows, bold0 = true) => new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: rows.map((r, i) => new TableRow({ children: r.map((c) => new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: String(c ?? ''), bold: bold0 && i === 0, size: 18 })] })] })) })),
  })
  const children = [
    new Paragraph({ text: `${event.title}: responses`, heading: HeadingLevel.TITLE }),
    new Paragraph({ text: `${k.responses} responses · ${k.guests} going · ${k.checkedIn} checked in${k.revenue ? ` · ₦${k.revenue.toLocaleString('en-NG')} in tickets` : ''}. Exported ${new Date().toLocaleString('en-NG')} from Wanda.` }),
    new Paragraph({ text: 'Summary', heading: HeadingLevel.HEADING_1 }),
  ]
  for (const s of summarise(event, rsvps)) {
    children.push(new Paragraph({ text: s.field.label, heading: HeadingLevel.HEADING_2 }))
    children.push(new Paragraph({ text: `${s.answered} of ${s.total} answered` }))
    if (s.kind === 'bars') children.push(tbl([['Answer', 'Count', 'Share'], ...s.bars.map((b) => [b.label, b.count, pct(b.count, s.answered)])]))
    else if (s.kind === 'columns') children.push(tbl([['Value', 'Count', 'Share'], ...s.columns.map((c) => [c.label, c.count, pct(c.count, s.answered)]), ['Average', s.avg == null ? '' : s.avg.toFixed(2), '']]))
    else if (s.kind === 'stats') children.push(new Paragraph({ text: s.avg == null ? 'No answers yet.' : `Average ${s.avg.toFixed(2)} · lowest ${s.min} · highest ${s.max}` }))
    else if (s.kind === 'files') children.push(new Paragraph({ text: `${s.files.length} file${s.files.length === 1 ? '' : 's'} uploaded (open them in Wanda).` }))
    else for (const a of s.answers.slice(0, 200)) children.push(new Paragraph({ text: `• ${a.text}  (${a.name})` }))
  }
  const { head, rows } = responseTable(event, rsvps)
  children.push(new Paragraph({ text: 'All responses', heading: HeadingLevel.HEADING_1 }))
  // one block per response reads better in Word than a table with 20 columns
  for (const r of rows) {
    children.push(new Paragraph({ children: [new TextRun({ text: r[0], bold: true })] }))
    head.slice(1).forEach((h, i) => { if (r[i + 1] !== '' && r[i + 1] != null) children.push(new Paragraph({ children: [new TextRun({ text: `${h}: `, bold: true, size: 18 }), new TextRun({ text: String(r[i + 1]), size: 18 })] })) })
    children.push(new Paragraph({ text: '' }))
  }
  const blob = await Packer.toBlob(new Document({ creator: 'Wanda', title: `${event.title} responses`, sections: [{ children }] }))
  download(blob, `${fileBase(event)}.docx`)
}

/** PDF: the headline numbers, a bar chart for every choice, scale and rating question, then all responses. */
export async function exportPdf(event, rsvps, { dark = false } = {}) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 40
  const bar = dark ? [184, 138, 0] : [154, 107, 0] // the validated chart gold for print
  const k = kpis(event, rsvps)
  let y = M
  const need = (h) => { if (y + h > H - M) { doc.addPage(); y = M } }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.text(doc.splitTextToSize(event.title, W - 2 * M), M, y + 4); y += 30
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(90)
  doc.text(`Responses exported ${new Date().toLocaleString('en-NG')} from Wanda`, M, y); y += 22
  // headline numbers
  const tiles = [['Responses', k.responses], ['Going', k.guests], ['Checked in', k.checkedIn], ...(k.revenue ? [['Tickets', `N${k.revenue.toLocaleString('en-NG')}`]] : [])]
  const tw = (W - 2 * M - (tiles.length - 1) * 10) / tiles.length
  tiles.forEach(([label, v], i) => {
    const x = M + i * (tw + 10)
    doc.setDrawColor(225); doc.roundedRect(x, y, tw, 52, 6, 6)
    doc.setTextColor(90); doc.setFontSize(9); doc.text(label, x + 10, y + 18)
    doc.setTextColor(15, 20, 25); doc.setFont('helvetica', 'bold'); doc.setFontSize(16); doc.text(String(v), x + 10, y + 40); doc.setFont('helvetica', 'normal')
  })
  y += 74
  for (const s of summarise(event, rsvps)) {
    const items = s.kind === 'bars' ? s.bars : s.kind === 'columns' ? s.columns : null
    need(40 + (items ? items.length * 20 : 30))
    doc.setTextColor(15, 20, 25); doc.setFont('helvetica', 'bold'); doc.setFontSize(12)
    const title = doc.splitTextToSize(s.field.label, W - 2 * M); doc.text(title, M, y); y += title.length * 14
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(90)
    doc.text(`${s.answered} of ${s.total} answered${s.avg != null && s.kind !== 'bars' ? ` · average ${s.avg.toFixed(2)}` : ''}`, M, y); y += 14
    if (items) {
      const labelW = 150, max = Math.max(1, ...items.map((b) => b.count)), track = W - 2 * M - labelW - 70
      for (const b of items) {
        doc.setTextColor(15, 20, 25); doc.setFontSize(9)
        doc.text(doc.splitTextToSize(b.label || '-', labelW - 8)[0], M, y + 9)
        const w = Math.max(b.count ? 3 : 0, (b.count / max) * track)
        if (w) { doc.setFillColor(...bar); doc.roundedRect(M + labelW, y + 1, w, 11, 2, 2, 'F') }
        doc.setTextColor(60); doc.text(`${b.count} · ${pct(b.count, s.answered)}`, M + labelW + w + 6, y + 9)
        y += 18
      }
    } else if (s.kind === 'stats') { doc.setTextColor(15, 20, 25); doc.text(s.avg == null ? 'No answers yet.' : `Average ${s.avg.toFixed(2)} · lowest ${s.min} · highest ${s.max}`, M, y + 8); y += 18 }
    else if (s.kind === 'files') { doc.setTextColor(15, 20, 25); doc.text(`${s.files.length} file${s.files.length === 1 ? '' : 's'} uploaded (open them in Wanda).`, M, y + 8); y += 18 }
    else {
      doc.setTextColor(15, 20, 25)
      for (const a of s.answers.slice(0, 12)) { const lines = doc.splitTextToSize(`• ${a.text}`, W - 2 * M); need(lines.length * 12); doc.text(lines, M, y + 8); y += lines.length * 12 }
      if (s.answers.length > 12) { doc.setTextColor(90); doc.text(`and ${s.answers.length - 12} more (see the responses below)`, M, y + 8); y += 14 }
    }
    y += 14
  }
  const { head, rows } = responseTable(event, rsvps)
  doc.addPage()
  doc.setTextColor(15, 20, 25); doc.setFont('helvetica', 'bold'); doc.setFontSize(14); doc.text('All responses', M, M)
  autoTable(doc, {
    startY: M + 12, head: [head], body: rows.map((r) => r.map((c) => String(c ?? '').replace(/₦/g, 'N'))),
    styles: { fontSize: 7, cellPadding: 3, overflow: 'linebreak' }, headStyles: { fillColor: [15, 20, 25], textColor: 255 },
    margin: { left: M, right: M }, horizontalPageBreak: head.length > 9, horizontalPageBreakRepeat: 0,
  })
  download(doc.output('blob'), `${fileBase(event)}.pdf`)
}
