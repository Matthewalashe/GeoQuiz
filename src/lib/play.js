// Play in the everyday app: the daily Login Drop on Home, Fast Facts in search and the weekly
// explorers board. Questions come from Wanda's checked trivia bank. See update-2026-11-23-play.sql.
import { supabase } from './supabase.js'
import { DEEP_TRIVIA } from '../data/questions-deep.js'
import { LAGOS_CULTURE_Q } from '../data/questions-lagos-culture.js'
import { LANDMARK_TRIVIA } from './lagosPlaces.js'
import { hasSeen } from './seen.js'

const NIGERIA = new Set(['history', 'heroes', 'folklore', 'culture', 'food', 'music', 'film', 'literature', 'arts', 'sport', 'places', 'politics', 'now', 'travel'])
// each question once (the culture bank repeats some)
const seen = new Set()
const POOL = [...DEEP_TRIVIA.filter((q) => NIGERIA.has(q.category)), ...LANDMARK_TRIVIA, ...LAGOS_CULTURE_Q.filter((q) => q.type === 'trivia' && q.options?.length)]
  .filter((q) => { const k = q.question.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true })

/** Today in Lagos, as YYYY-MM-DD. */
export const lagosDay = () => new Date(Date.now() + 3600e3).toISOString().slice(0, 10)
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
/** The options in a fixed shuffled order (the same for everyone, so a question can be shared). */
const shuffled = (q) => [...new Set(q.options)].map((o) => [hash(q.id + o), o]).sort((a, b) => a[0] - b[0]).map(([, o]) => o)

/** Today's question: the day's pick, or the next one along that this player has not seen yet. */
export function todaysQuestion(day = lagosDay()) {
  const start = hash('drop:' + day) % POOL.length
  let q = POOL[start]
  for (let k = 0; k < POOL.length; k++) { const c = POOL[(start + k) % POOL.length]; if (!hasSeen(c.id)) { q = c; break } }
  return { ...q, choices: shuffled(q) }
}

/** A question about what someone searched for, from the checked bank (or none). */
export function factFor(query) {
  const words = String(query || '').toLowerCase().trim()
  if (words.length < 4) return null
  const re = new RegExp(`\\b${words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i')
  const hits = POOL.filter((q) => re.test(`${q.question} ${q.correct}`))
  if (!hits.length) return null
  const fresh = hits.filter((h) => !hasSeen(h.id))
  const from = fresh.length ? fresh : hits
  const q = from[hash(words) % from.length]
  return { ...q, choices: shuffled(q) }
}

const seenKey = 'wanda.drop.day'
export const dropSeenToday = () => { try { return localStorage.getItem(seenKey) === lagosDay() } catch { return false } }
export const markDropSeen = () => { try { localStorage.setItem(seenKey, lagosDay()) } catch { /* private mode */ } }

export async function dropDone() {
  if (!supabase) return false
  const { data } = await supabase.rpc('daily_drop_done')
  return !!data
}
export async function answerDrop(q, correct) {
  const { data, error } = await supabase.rpc('daily_drop', { p_question: q.id, p_correct: correct })
  return error ? { ok: false, reason: 'unavailable' } : data
}
export async function answerFact(q, correct) {
  const { data, error } = await supabase.rpc('fast_fact_answer', { p_question: q.id, p_correct: correct })
  return error ? { ok: false, reason: 'unavailable' } : data
}
