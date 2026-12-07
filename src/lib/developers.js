/**
 * Business developers: people who bring shops and events to Wanda and earn a share (5% unless set otherwise)
 * of what Wanda makes from them (supabase/update-2026-12-07-business-developers.sql).
 * A developer's link carries their code (?bd=CODE); it's kept on the device and fills in the shop and event forms.
 */
import { supabase } from './supabase.js'

const KEY = 'wanda_bd'
const DAYS = 30
const missing = (e) => /developer|schema cache|does not exist|PGRST20[25]/i.test(`${e?.message || ''} ${e?.code || ''}`)

/** Keep a developer's code from the link someone opened (?bd=CODE), for 30 days. */
export function rememberDeveloperCode(search = typeof window !== 'undefined' ? window.location.search : '') {
  const code = new URLSearchParams(search).get('bd')
  if (!code || !/^[A-Za-z0-9]{3,12}$/.test(code)) return
  try { localStorage.setItem(KEY, JSON.stringify({ code: code.toUpperCase(), at: Date.now() })) } catch { /* storage blocked */ }
}

/** The code from a developer's link opened on this device in the last 30 days, or ''. */
export function savedDeveloperCode() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    return v?.code && Date.now() - v.at < DAYS * 864e5 ? v.code : ''
  } catch { return '' }
}

export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)

/** { ok, name } for a code. */
export async function checkDeveloperCode(code) {
  const c = cleanCode(code)
  if (!supabase || c.length < 3) return { ok: false }
  const { data, error } = await supabase.rpc('check_developer_code', { p_code: c })
  if (error) return { ok: false }
  return data || { ok: false }
}

/** Link a new shop ('listing') or event ('event') to the developer who brought it. Never throws. */
export async function claimDeveloper(kind, id, code) {
  const c = cleanCode(code)
  if (!supabase || !id || c.length < 3) return null
  const { data, error } = await supabase.rpc('claim_developer', { p_kind: kind, p_id: id, p_code: c })
  if (error) return null
  return data
}

/** The signed-in person's developer earnings, or { developer: false }. */
export async function developerDashboard() {
  if (!supabase) return { developer: false }
  const { data, error } = await supabase.rpc('developer_dashboard')
  if (error) { if (missing(error)) return { developer: false }; throw error }
  return data || { developer: false }
}

let cached = null
/** Whether this account is a business developer (cached for the session). */
export async function isDeveloper(userId) {
  if (!supabase || !userId) return false
  if (cached?.userId === userId) return cached.value
  const { data, error } = await supabase.from('business_developers').select('user_id').eq('user_id', userId).maybeSingle()
  const value = !error && !!data
  cached = { userId, value }
  return value
}

/** Links a developer shares: the shop form and the event form, with their code. */
export const developerLinks = (code, origin = 'https://visitnaija.online') => ({
  shop: `${origin}/list-your-business?bd=${code}`,
  event: `${origin}/pass/create?bd=${code}`,
})

/* ─── Wanda's side ─── */
export async function adminDevelopers() {
  const { data, error } = await supabase.rpc('admin_developers')
  if (error) throw new Error(missing(error) ? 'Run update-2026-12-07-business-developers.sql first.' : error.message)
  return data || []
}
const result = ({ data, error }) => { if (error) throw new Error(error.message); if (data && data.success === false) throw new Error(data.reason || 'That didn’t work.'); return data }
export const adminAddDeveloper = (who, code, rate = 5, note = null) => supabase.rpc('admin_add_developer', { p_who: who, p_code: cleanCode(code), p_rate: Number(rate) || 5, p_note: note || null }).then(result)
export const adminSetDeveloper = (kind, ref, code) => supabase.rpc('admin_set_developer', { p_kind: kind, p_ref: ref, p_code: code ? cleanCode(code) : null }).then(result)
export const adminDeveloperPayout = (dev, amount, note) => supabase.rpc('admin_developer_payout', { p_dev: dev, p_amount: Number(amount), p_note: note || null }).then(result)
export const adminSetDeveloperActive = (dev, active) => supabase.rpc('admin_set_developer_active', { p_dev: dev, p_active: active }).then(({ error }) => { if (error) throw new Error(error.message) })
