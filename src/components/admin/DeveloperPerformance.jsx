import { useCallback, useEffect, useState } from 'react'
import { AddRegular, TargetRegular } from '@fluentui/react-icons'
import { adminPerformance, adminAssignTask, adminSetTargets, TASK_KINDS, kpiSummary } from '../../lib/developers.js'
import { KpiStrip, TaskCard } from '../DeveloperTasks.jsx'
import { toast } from '../../lib/share.js'
import '../developer.css'

const naira = (n) => `₦${Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 0 })}`
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
function period(key) {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth()
  if (key === 'last_month') return [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))]
  if (key === '30') return [iso(new Date(Date.now() - 29 * 864e5)), iso(now)]
  if (key === 'quarter') return [iso(new Date(y, Math.floor(m / 3) * 3, 1)), iso(now)]
  return [iso(new Date(y, m, 1)), iso(now)]
}
const PERIODS = [['month', 'This month'], ['last_month', 'Last month'], ['30', 'Last 30 days'], ['quarter', 'This quarter']]
const blankTask = { title: '', details: '', kind: 'shop', priority: 'normal', due: '', target: '' }

function AssignForm({ dev, onDone }) {
  const [f, setF] = useState(blankTask)
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { await adminAssignTask(dev, f); toast('Task given'); setF(blankTask); onDone() } catch (x) { toast(x.message) }
    setBusy(false)
  }
  return (
    <form className="dvt-add" onSubmit={submit}>
      <input value={f.title} required minLength={2} maxLength={140} placeholder="e.g. Sign 5 restaurants in Lekki" onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus />
      <textarea rows={2} value={f.details} maxLength={2000} placeholder="Details (optional)" onChange={(e) => setF({ ...f, details: e.target.value })} />
      <div className="dvt-add-row">
        <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} aria-label="Kind">{TASK_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value })} aria-label="Priority"><option value="normal">Normal priority</option><option value="high">High priority</option><option value="low">Low priority</option></select>
        <input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} aria-label="Due date" />
        <input type="number" min="1" value={f.target} placeholder="How many (optional)" onChange={(e) => setF({ ...f, target: e.target.value })} aria-label="How many" />
      </div>
      <div className="dvt-actions"><button type="button" className="ui-btn" onClick={onDone}>Cancel</button><button className="ui-btn ui-btn--primary" disabled={busy}>Give task</button></div>
    </form>
  )
}

function TargetsForm({ d, onDone }) {
  const k = d.kpis || {}
  const [f, setF] = useState({ shops: k.target_shops || '', events: k.target_events || '', revenue: Number(k.target_revenue) || '' })
  const [busy, setBusy] = useState(false)
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    try { await adminSetTargets(d.user_id, f); toast('Targets saved'); onDone(true) } catch (x) { toast(x.message) }
    setBusy(false)
  }
  return (
    <form className="dvt-add" onSubmit={submit}>
      <p className="dv-muted">Monthly targets. Leave empty for none.</p>
      <div className="dvt-add-row">
        <label>Shops<input type="number" min="0" value={f.shops} onChange={(e) => setF({ ...f, shops: e.target.value })} /></label>
        <label>Events<input type="number" min="0" value={f.events} onChange={(e) => setF({ ...f, events: e.target.value })} /></label>
        <label>Wanda makes (₦)<input type="number" min="0" value={f.revenue} onChange={(e) => setF({ ...f, revenue: e.target.value })} /></label>
      </div>
      <div className="dvt-actions"><button type="button" className="ui-btn" onClick={() => onDone(false)}>Cancel</button><button className="ui-btn ui-btn--primary" disabled={busy}>Save targets</button></div>
    </form>
  )
}

/** Admin: each developer's tasks and numbers for a period; give tasks and set targets. */
export default function DeveloperPerformance({ extra }) {
  const [key, setKey] = useState('month')
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState({}) // { [user_id]: 'task' | 'targets' }
  const load = useCallback(() => { const [a, b] = period(key); return adminPerformance(a, b).then((l) => { setList(l || []); setErr('') }).catch((e) => { setErr(e.message); setList([]) }) }, [key])
  useEffect(() => { load() }, [load])

  return (
    <section className="dv-card dvt-perf">
      <div className="dvt-head">
        <h3>Your business developers</h3>
        <select value={key} onChange={(e) => setKey(e.target.value)} aria-label="Period">{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      {err && <p className="dv-muted" role="alert">{err}</p>}
      {!list ? <p className="dv-muted">Loading…</p> : !list.length ? <p className="dv-muted">No business developers yet.</p> : (
        <>
          <div className="dvt-table-wrap">
            <table className="dvt-table">
              <thead><tr><th>Developer</th><th>Done</th><th>On time</th><th>Overdue</th><th>Shops</th><th>Events</th><th>Wanda made</th><th>Activity</th></tr></thead>
              <tbody>
                {list.map((d) => {
                  const k = d.kpis || {}, s = kpiSummary(k)
                  return (
                    <tr key={d.user_id}>
                      <td><b>{d.name || d.code}</b><small>{d.code}{d.active ? '' : ' · paused'}</small></td>
                      <td>{k.tasks_done || 0}{s.completion != null && <small>{s.completion}%</small>}</td>
                      <td>{s.onTime != null ? `${s.onTime}%` : '–'}</td>
                      <td className={k.overdue ? 'warn' : ''}>{k.overdue || 0}</td>
                      <td>{k.shops || 0}{k.target_shops ? <small>of {k.target_shops}</small> : null}</td>
                      <td>{k.events || 0}{k.target_events ? <small>of {k.target_events}</small> : null}</td>
                      <td>{naira(k.wanda_made)}{Number(k.target_revenue) ? <small>{s.revenueVsTarget}% of target</small> : null}</td>
                      <td>{k.updates || 0}<small>{k.last_active ? `last ${new Date(k.last_active).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}` : 'no updates'}</small></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {list.map((d) => (
            <div className="dvt-dev" key={d.user_id}>
              <div className="dvt-head">
                <h4>{d.name || d.code}</h4>
                <div className="dvt-actions">
                  <button className="ui-btn" onClick={() => setOpen({ ...open, [d.user_id]: open[d.user_id] === 'targets' ? null : 'targets' })}><TargetRegular /> Targets</button>
                  <button className="ui-btn ui-btn--primary" onClick={() => setOpen({ ...open, [d.user_id]: open[d.user_id] === 'task' ? null : 'task' })}><AddRegular /> Give a task</button>
                </div>
              </div>
              {open[d.user_id] === 'task' && <AssignForm dev={d.user_id} onDone={() => { setOpen({ ...open, [d.user_id]: null }); load() }} />}
              {open[d.user_id] === 'targets' && <TargetsForm d={d} onDone={(saved) => { setOpen({ ...open, [d.user_id]: null }); if (saved) load() }} />}
              <KpiStrip k={d.kpis} />
              {d.tasks.length ? d.tasks.map((t) => <TaskCard key={t.id} task={t} onChanged={load} admin />) : <p className="dv-muted">No tasks yet.</p>}
              {extra?.(d.user_id)}
            </div>
          ))}
        </>
      )}
    </section>
  )
}
