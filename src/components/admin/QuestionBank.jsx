import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import './UsageAnalytics.css'

const KINDS = { 'film-director': 'Film directors', 'film-year': 'Film years', 'book-author': 'Book authors', 'town-state': 'Towns and states', 'person-kind': 'Famous Nigerians' }
const fmt = (n) => Number(n || 0).toLocaleString('en-NG')

/**
 * The question bank: questions harvested from Wikidata every morning. See how many there are,
 * fetch more now, and hide any that look wrong (a hidden question is never shown or re-added).
 */
export default function QuestionBank() {
  const [d, setD] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(null)

  const load = useCallback(() => supabase.rpc('bank_stats').then(({ data, error }) => {
    if (error) setErr(/bank_stats/.test(error.message) ? 'Run supabase/update-2026-11-24-bank-live.sql first.' : error.message)
    else { setErr(null); setD(data) }
  }), [])
  useEffect(() => { load() }, [load])

  async function fetchNow() {
    setBusy(true); setNote('Asking Wikidata… this takes up to a minute.')
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const r = await fetch('/api/cron?job=questions', { method: 'POST', headers: { Authorization: `Bearer ${session?.access_token}` } })
      const j = await r.json().catch(() => ({}))
      setNote(r.ok ? `Found ${fmt(j.found)}, added ${fmt(j.added)} new.` : `Could not fetch: ${j.error || r.status}`)
      await load()
    } catch (e) { setNote(`Could not fetch: ${e.message}`) }
    setBusy(false)
  }
  async function toggle(q) {
    const hide = q.status !== 'hidden'
    const { error } = await supabase.rpc('bank_question_hide', { p_id: q.id, p_hidden: hide })
    if (!error) setD((x) => ({ ...x, recent: x.recent.map((r) => (r.id === q.id ? { ...r, status: hide ? 'hidden' : 'live' } : r)) }))
  }

  if (err) return <div className="ua"><div className="ua-setup">{err}</div></div>
  return (
    <div className="ua">
      <header className="ua-head">
        <div><h2>Question bank</h2><p>New questions arrive from Wikidata every morning. Players never see the same question twice.</p></div>
        <div className="ua-range"><button onClick={fetchNow} disabled={busy}>{busy ? 'Fetching…' : 'Fetch new questions'}</button></div>
      </header>
      {note && <p className="ua-note">{note}</p>}
      {d && (
        <>
          <div className="ua-kpis">
            <div className="ua-kpi"><small>Live questions</small><b>{fmt(d.live)}</b><span>in Trivia now</span></div>
            <div className="ua-kpi"><small>Added today</small><b>{fmt(d.today)}</b><span>from the morning run</span></div>
            <div className="ua-kpi"><small>Hidden</small><b>{fmt(d.hidden)}</b><span>taken out by you</span></div>
            {d.by_kind.map((k) => <div className="ua-kpi" key={k.kind}><small>{KINDS[k.kind] || k.kind}</small><b>{fmt(k.n)}</b><span>live</span></div>)}
          </div>
          <section className="ua-card ua-wide">
            <h3>Latest questions <span>hide any that look wrong</span></h3>
            <div className="qb-list">
              {d.recent.map((q) => (
                <div key={q.id} className={`qb-row ${q.status === 'hidden' ? 'off' : ''}`}>
                  <span><b>{q.question}</b><small>{q.correct} · {KINDS[q.kind] || q.kind}</small></span>
                  <button onClick={() => toggle(q)}>{q.status === 'hidden' ? 'Show' : 'Hide'}</button>
                </div>
              ))}
              {!d.recent.length && <p className="ua-empty">Nothing yet. Tap “Fetch new questions”.</p>}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
