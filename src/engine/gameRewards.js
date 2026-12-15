// One way to finish any game: GeoQuiz, PostCards, Pin Drop, Trivia and Wanda World rounds all
// pay coins and post scores the same way, so they share one wallet and one leaderboard.
// (XP is added while playing with addXP; it syncs to the same account total.)
import { addCoins, calculateGameReward } from './coinEconomy.js'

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

/**
 * Finish a round: coins from the score (credited by the server, which keeps a daily cap) and the
 * score on the leaderboard. Returns the coins shown to the player.
 */
export function finishGame({ game, score, maxScore, correct = null, total = null, label, url }) {
  const coins = calculateGameReward(score, maxScore)
  if (coins > 0) addCoins(coins, `${label || game} reward`)
  recordScore({ game, score, maxScore, correct, total })
  // a good score: offer a picture and a starter post
  import('../lib/moments.js').then((m) => m.celebrateGame({ game, label: label || game, score, maxScore, correct, total, url })).catch(() => {})
  return { coins }
}
