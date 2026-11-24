import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'

/** CMS → Prices: what verification, boosts, deals, premium events and social media boosts cost (paid from the Naira wallet). */
export default function Prices({ onToast }) {
  const [rows, setRows] = useState(null)
  const [busy, setBusy] = useState(null)

  useEffect(() => {
    supabase.from('wanda_prices').select('*').order('key').then(({ data, error }) => {
      if (error) { onToast?.('Run supabase/update-2026-11-24-pricing.sql to switch prices on.', 'error'); setRows([]); return }
      setRows(data || [])
    })
  }, [onToast])

  async function save(row) {
    const naira = Math.round(Number(row.naira))
    const days = Math.round(Number(row.period_days))
    if (!(naira >= 0) || !(days >= 1)) { onToast?.('Enter a price and a period of at least one day.', 'error'); return }
    setBusy(row.key)
    const { error } = await supabase.from('wanda_prices').update({ naira, period_days: days, label: row.label }).eq('key', row.key)
    setBusy(null)
    onToast?.(error ? error.message : `${row.label} saved`, error ? 'error' : 'success')
  }

  const edit = (key, field, value) => setRows((list) => list.map((r) => (r.key === key ? { ...r, [field]: value } : r)))

  if (!rows) return <p className="admin-empty">Loading…</p>
  return (
    <div className="pr">
      <p className="br-hint">New prices apply to the next purchase or renewal. Owners pay from their Naira wallet.</p>
      {rows.map((r) => (
        <div key={r.key} className="admin-card pr-row">
          <label><span>Name</span><input value={r.label || ''} onChange={(e) => edit(r.key, 'label', e.target.value)} /></label>
          <label><span>Price (₦)</span><input inputMode="numeric" value={r.naira} onChange={(e) => edit(r.key, 'naira', e.target.value.replace(/\D/g, ''))} /></label>
          <label><span>Lasts (days)</span><input inputMode="numeric" value={r.period_days} onChange={(e) => edit(r.key, 'period_days', e.target.value.replace(/\D/g, ''))} /></label>
          <button className="admin-btn admin-btn-primary" disabled={busy === r.key} onClick={() => save(r)}>{busy === r.key ? 'Saving…' : 'Save'}</button>
        </div>
      ))}
    </div>
  )
}
