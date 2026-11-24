// Never the same question twice: every question a player is shown is remembered (on the phone,
// and against their account when signed in; see update-2026-11-24-seen.sql). Games pick unseen
// questions first; only someone who has seen the whole bank gets the ones seen longest ago.
import { supabase } from './supabase.js'

const KEY = 'wanda.seen.q' // { id: last seen (ms) }
const OLD_KEY = 'wanda_trivia_used' // the old, capped list from Trivia
let seen = null
let synced = null

function load() {
  if (seen) return seen
  seen = new Map()
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}')
    for (const [k, t] of Object.entries(raw)) seen.set(k, Number(t) || 1)
    for (const k of JSON.parse(localStorage.getItem(OLD_KEY) || '[]')) if (!seen.has(k)) seen.set(String(k), 1)
  } catch { /* private mode or bad data: start fresh */ }
  return seen
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(load()))) } catch { /* storage full or blocked */ }
}

/** Merge the account's history in (once per session, when signed in). Resolves when done. */
export function syncSeen() {
  if (synced) return synced
  synced = (async () => {
    if (!supabase) return
    const { data: { session } = {} } = await supabase.auth.getSession()
    if (!session?.user) return
    const { data, error } = await supabase.rpc('my_seen_questions')
    if (error || !Array.isArray(data)) return
    const m = load()
    for (const r of data) { const t = new Date(r.seen_at).getTime() || 1; if ((m.get(r.qid) || 0) < t) m.set(r.qid, t) }
    save()
  })().catch(() => {})
  return synced
}

export const hasSeen = (id) => load().has(String(id))

/** Remember these question ids as seen, here and on the account. */
export function markSeen(ids) {
  const list = [...new Set((ids || []).filter(Boolean).map(String))]
  if (!list.length) return
  const m = load(), now = Date.now()
  for (const id of list) m.set(id, now)
  save()
  if (!supabase) return
  for (let i = 0; i < list.length; i += 50) supabase.rpc('mark_questions_seen', { p_ids: list.slice(i, i + 50) }).then(() => {}, () => {})
}

/**
 * Pick `n` questions: unseen ones first (in random order), then, only if the pool is exhausted,
 * those seen longest ago. `idOf` gives a question's stable id.
 */
export function pickFresh(pool, n, idOf = (q) => q.id) {
  const m = load()
  const fresh = [], old = []
  for (const q of pool) (m.has(String(idOf(q))) ? old : fresh).push(q)
  shuffleInPlace(fresh)
  if (fresh.length >= n) return fresh.slice(0, n)
  old.sort((a, b) => (m.get(String(idOf(a))) || 0) - (m.get(String(idOf(b))) || 0))
  return [...fresh, ...old.slice(0, n - fresh.length)]
}

/** How many questions in a pool this player has not seen yet. */
export const freshCount = (pool, idOf = (q) => q.id) => { const m = load(); return pool.filter((q) => !m.has(String(idOf(q)))).length }

function shuffleInPlace(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
