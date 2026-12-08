import { useCallback, useEffect, useState } from 'react'
import { CheckmarkCircleFilled, PlayRegular, EditRegular, AddRegular, ChevronDownRegular, ChevronUpRegular } from '@fluentui/react-icons'
import { myDeveloperTasks, addMyTask, updateTask, TASK_KINDS, kindLabel, kpiSummary } from '../lib/developers.js'
import { toast } from '../lib/share.js'
import './developer.css'

const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`
const day = (d) => (d ? new Date(`${String(d).slice(0, 10)}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) : '')
const when = (d) => new Date(d).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const STATUS = { todo: 'To do', doing: 'In progress', done: 'Done', cancelled: 'Cancelled' }

/** The month's numbers: tasks, timeliness and what they brought, against any targets Wanda set. */
export function KpiStrip({ k, staff = false }) {
  if (!k) return null
  const s = kpiSummary(k)
  const items = [
    ['Tasks done', `${k.tasks_done || 0}`, s.completion != null ? `${s.completion}% of what was due` : 'Nothing due yet'],
    ['On time', s.onTime != null ? `${s.onTime}%` : '–', `${k.done_on_time || 0} of ${k.tasks_done || 0} done by the due date`],
    ['Open', `${k.open || 0}`, k.overdue ? `${k.overdue} overdue` : 'None overdue'],
    ['Shops brought', `${k.shops || 0}`, k.target_shops ? `Target ${k.target_shops} · ${s.shopsVsTarget}%` : 'No target set'],
    ['Events brought', `${k.events || 0}`, k.target_events ? `Target ${k.target_events} · ${s.eventsVsTarget}%` : 'No target set'],
    ['Wanda made', naira(k.wanda_made), Number(k.target_revenue) ? `Target ${naira(k.target_revenue)} · ${s.revenueVsTarget}%` : `You earned ${naira(k.earned)}`],
    ['Activity', `${k.updates || 0}`, `updates on ${k.active_days || 0} ${k.active_days === 1 ? 'day' : 'days'}`],
  ]
  // moderators: their tasks and activity only (shops, events and money are the developers')
  const shown = staff ? items.filter(([label]) => !['Shops brought', 'Events brought', 'Wanda made'].includes(label)) : items
  return (
    <div className="dvt-kpis">
      {shown.map(([label, value, sub]) => (
        <div key={label} className={label === 'Open' && k.overdue ? 'warn' : ''}><span>{label}</span><b>{value}</b><small>{sub}</small></div>
      ))}
    </div>
  )
}

/** One task: what it is, when it's due, where it's at, and its updates. */
export function TaskCard({ task, onChanged, admin = false }) {
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState('')
  const [progress, setProgress] = useState('')
  const [busy, setBusy] = useState(false)
  const act = async (patch, done) => {
    setBusy(true)
    try { await updateTask(task.id, patch); toast(done); setEditing(false); setNote(''); setProgress(''); onChanged?.() } catch (e) { toast(e.message) }
    setBusy(false)
  }
  const live = task.status === 'todo' || task.status === 'doing'
  return (
    <article className={`dvt-task dvt-task--${task.status}${task.overdue ? ' dvt-task--late' : ''}`}>
      <div className="dvt-task-top">
        <span className="dvt-dot" aria-hidden="true">{task.status === 'done' ? <CheckmarkCircleFilled /> : null}</span>
        <div className="dvt-task-main">
          <b>{task.title}</b>
          <small>
            {kindLabel(task.kind)}
            {task.priority === 'high' && <> · <em className="dvt-high">High priority</em></>}
            {task.due_on && <> · {task.overdue ? <em className="dvt-late">Overdue, was due {day(task.due_on)}</em> : `Due ${day(task.due_on)}`}</>}
            {' · '}{STATUS[task.status]}
            {task.target ? ` · ${task.progress || 0} of ${task.target}` : ''}
          </small>
          <small className="dvt-by">{task.self_made ? (admin ? 'Added by them' : 'Added by you') : `From Wanda${task.by ? ` · ${task.by}` : ''}`}{task.completed_at ? ` · done ${when(task.completed_at)}` : ''}</small>
          {task.target ? <div className="dvt-bar"><i style={{ width: `${Math.min(100, Math.round(((task.progress || 0) / task.target) * 100))}%` }} /></div> : null}
          {task.details && <p>{task.details}</p>}
        </div>
      </div>
      {live && !editing && (
        <div className="dvt-actions">
          {task.status === 'todo' && <button className="ui-btn" disabled={busy} onClick={() => act({ status: 'doing' }, 'Started')}><PlayRegular /> Start</button>}
          <button className="ui-btn" disabled={busy} onClick={() => setEditing(true)}><EditRegular /> Update</button>
          <button className="ui-btn ui-btn--primary" disabled={busy} onClick={() => act({ status: 'done' }, 'Task complete')}><CheckmarkCircleFilled /> Complete</button>
        </div>
      )}
      {editing && (
        <form className="dvt-update" onSubmit={(e) => { e.preventDefault(); act({ note, progress: task.target ? progress : null, status: task.status === 'todo' ? 'doing' : null }, 'Update saved') }}>
          <textarea rows={2} value={note} maxLength={2000} placeholder="What happened? e.g. Met the owner, they'll list on Friday" onChange={(e) => setNote(e.target.value)} autoFocus />
          {task.target ? <label>Done so far<input type="number" min="0" value={progress} placeholder={String(task.progress || 0)} onChange={(e) => setProgress(e.target.value)} /> of {task.target}</label> : null}
          <div className="dvt-actions">
            <button type="button" className="ui-btn" onClick={() => setEditing(false)}>Cancel</button>
            <button className="ui-btn ui-btn--primary" disabled={busy || (!note.trim() && progress === '')}>Save update</button>
          </div>
        </form>
      )}
      {admin && live && <button type="button" className="dvt-link" onClick={() => act({ status: 'cancelled', note: 'Cancelled by Wanda' }, 'Task cancelled')}>Cancel task</button>}
      {task.updates?.length > 0 && (
        <>
          <button type="button" className="dvt-link" onClick={() => setOpen(!open)}>{open ? <ChevronUpRegular /> : <ChevronDownRegular />} {task.updates.length} {task.updates.length === 1 ? 'update' : 'updates'}</button>
          {open && (
            <ol className="dvt-log">
              {task.updates.map((u) => (
                <li key={u.id}><small>{when(u.at)}{u.by ? ` · ${u.by}` : ''}{u.status ? ` · ${STATUS[u.status] || u.status}` : ''}{u.progress != null ? ` · ${u.progress} done` : ''}</small>{u.note && <p>{u.note}</p>}</li>
              ))}
            </ol>
          )}
        </>
      )}
    </article>
  )
}

/** A business developer's tasks: what Wanda gave them, what they added, and the month's numbers. */
export default function DeveloperTasks() {
  const [data, setData] = useState(null)
  const [err, setErr] = useState('')
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState({ title: '', details: '', kind: 'visit', due: '', done: false })
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => myDeveloperTasks().then((d) => { setData(d); setErr('') }).catch((e) => { setErr(e.message); setData({ developer: true, tasks: [] }) }), [])
  useEffect(() => { load() }, [load])

  if (!data) return <p className="dv-muted">Loading your tasks…</p>
  if (!data.developer) {
    return (
      <section className="dv-card dv-empty">
        <h3>Tasks are for Wanda’s business developers</h3>
        <p className="dv-muted">Want to bring shops and events to Wanda and earn from them? Write to hello@visitnaija.online.</p>
      </section>
    )
  }
  const open = data.tasks.filter((t) => t.status === 'todo' || t.status === 'doing')
  const closed = data.tasks.filter((t) => t.status === 'done' || t.status === 'cancelled')
  const add = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { await addMyTask(form); toast(form.done ? 'Logged' : 'Task added'); setForm({ title: '', details: '', kind: 'visit', due: '', done: false }); setAdding(false); await load() } catch (x) { toast(x.message) }
    setBusy(false)
  }
  return (
    <div className="dvt">
      {err && <p className="dv-muted" role="alert">{err}</p>}
      <section className="dv-card">
        <h3>This month</h3>
        <KpiStrip k={data.month} staff={!!data.staff} />
      </section>

      <section className="dv-card">
        <div className="dvt-head">
          <h3>To do</h3>
          {!adding && <button className="ui-btn" onClick={() => setAdding(true)}><AddRegular /> Add a task or log a visit</button>}
        </div>
        {adding && (
          <form className="dvt-add" onSubmit={add}>
            <input value={form.title} required minLength={2} maxLength={140} placeholder="e.g. Visit Mama Put on Allen Avenue" onChange={(e) => setForm({ ...form, title: e.target.value })} autoFocus />
            <textarea rows={2} value={form.details} maxLength={2000} placeholder="Details (optional)" onChange={(e) => setForm({ ...form, details: e.target.value })} />
            <div className="dvt-add-row">
              <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} aria-label="Kind">{TASK_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
              {!form.done && <input type="date" value={form.due} onChange={(e) => setForm({ ...form, due: e.target.value })} aria-label="Due date" />}
              <label className="dvt-check"><input type="checkbox" checked={form.done} onChange={(e) => setForm({ ...form, done: e.target.checked })} /> Already done</label>
            </div>
            <div className="dvt-actions">
              <button type="button" className="ui-btn" onClick={() => setAdding(false)}>Cancel</button>
              <button className="ui-btn ui-btn--primary" disabled={busy}>{form.done ? 'Log it' : 'Add task'}</button>
            </div>
          </form>
        )}
        {open.length ? open.map((t) => <TaskCard key={t.id} task={t} onChanged={load} />) : <p className="dv-muted">Nothing to do right now.</p>}
      </section>

      {closed.length > 0 && (
        <section className="dv-card">
          <h3>Done</h3>
          {closed.map((t) => <TaskCard key={t.id} task={t} onChanged={load} />)}
        </section>
      )}
    </div>
  )
}
