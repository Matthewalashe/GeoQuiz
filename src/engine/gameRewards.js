// One way to finish any game: GeoQuiz, PostCards and Trivia rounds all post scores
// the same way, so they share one leaderboard.
// (XP is added while playing with addXP; it syncs to the same account total.)

/** Post a finished game to the shared score log (signed-in players only). */
export async function recordScore({ game, score, maxScore = null, correct = null, total = null }) {
  try {
    const { supabase } = await import('../lib/supabase.js')
    if (!supabase) return null
    const { data: { session } } = await supabase.auth.getSession()
    if (!session) return null
    const { data, error } = await supabase.rpc('record_score', {
      p_game: game, p_score: Math.max(0, Math.round(score || 0)), p_max: maxScore != null ? Math.round(maxScore) : null,
      p_correct: correct, p_total: total,
    })
    return error ? null : data
  } catch {
    return null
  }
}

/** Finish a round: the score on the leaderboard, and a picture to share after a good one. */
export function finishGame({ game, score, maxScore, correct = null, total = null, label, url }) {
  recordScore({ game, score, maxScore, correct, total })
  // a good score: offer a picture and a starter post
  import('../lib/moments.js').then((m) => m.celebrateGame({ game, label: label || game, score, maxScore, correct, total, url })).catch(() => {})
}
