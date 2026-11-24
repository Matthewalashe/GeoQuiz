// Questions from the bank (bank_questions, filled daily from Wikidata by /api/cron?job=questions).
// The server leaves out what a signed-in player has seen; the game also filters by this phone.
import { supabase } from './supabase.js'
import { TRIVIA_CATEGORIES } from '../data/questions-deep.js'

/** Up to `n` live bank questions in these categories (all when null), in the Trivia row shape. */
export async function bankPick(n = 30, categories = null) {
  if (!supabase) return []
  const { data, error } = await supabase.rpc('bank_pick', { p_n: n, p_categories: categories })
  if (error || !Array.isArray(data)) return []
  return data.filter((r) => Array.isArray(r.options) && r.options.includes(r.correct)).map((r) => ({
    id: r.id, type: 'trivia', category: r.category, categoryLabel: TRIVIA_CATEGORIES[r.category] || 'Naija mix', difficulty: r.difficulty,
    question: r.question, correct: r.correct, options: r.options, funFact: r.fun_fact || '',
  }))
}
