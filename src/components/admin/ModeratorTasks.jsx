import { useCallback, useEffect, useState } from 'react'
import { AddRegular } from '@fluentui/react-icons'
import { adminModeratorTasks, PERIODS, period } from '../../lib/developers.js'
import { KpiStrip, TaskCard } from '../DeveloperTasks.jsx'
import { AssignForm } from './DeveloperPerformance.jsx'
import '../developer.css'

/** Admin: give moderators tasks and follow them, like the business developers. */
export default function ModeratorTasks() {
  const [key, setKey] = useState('month')
  const [list, setList] = useState(null)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState(null) // the moderator a task is being given to
  const load = useCallback(() => { const [a, b] = period(key); return adminModeratorTasks(a, b).then((l) => { setList(l || []); setErr('') }).catch((e) => { setErr(e.message); setList([]) }) }, [key])
  useEffect(() => { load() }, [load])

  return (
    <section className="dv-card dvt-perf" style={{ marginTop: 20 }}>
      <div className="dvt-head">
        <h3>Your moderators</h3>
        <select value={key} onChange={(e) => setKey(e.target.value)} aria-label="Period">{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      {err && <p className="dv-muted" role="alert">{/admin_moderator_tasks|schema cache/.test(err) ? 'Run supabase/update-2026-12-08-moderator-desk.sql to give moderators tasks.' : err}</p>}
      {!list ? <p className="dv-muted">Loading…</p> : !list.length ? <p className="dv-muted">No moderators yet. Make someone a moderator in Users.</p> : list.map((m) => (
        <div className="dvt-dev" key={m.user_id}>
          <div className="dvt-head">
            <h4>{m.name || 'Moderator'}</h4>
            <button className="ui-btn ui-btn--primary" onClick={() => setOpen(open === m.user_id ? null : m.user_id)}><AddRegular /> Give a task</button>
          </div>
          {open === m.user_id && <AssignForm dev={m.user_id} onDone={() => { setOpen(null); load() }} />}
          <KpiStrip k={m.kpis} staff />
          {m.tasks.length ? m.tasks.map((t) => <TaskCard key={t.id} task={t} onChanged={load} admin />) : <p className="dv-muted">No tasks yet.</p>}
        </div>
      ))}
    </section>
  )
}
