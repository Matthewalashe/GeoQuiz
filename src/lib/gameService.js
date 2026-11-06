/**
 * Game Service: Client-side interface to the Wanda Game Engine
 * 
 * CRITICAL: This service NEVER writes directly to wallets, coin_transactions,
 * user_lives, or user_streaks. ALL writes go through Supabase RPC calls to
 * SECURITY DEFINER functions that run server-side.
 * 
 * ALL coin amounts, game config, store prices, and level config are fetched
 * from the database at runtime, ZERO hardcoded values.
 */

import { supabase } from './supabase.js'

// ═══════════════════════════════════════════════════════════
// GAME PROFILE: Wallet, Lives, Streaks
// ═══════════════════════════════════════════════════════════

/** Get current wallet state */
export async function getWallet(userId) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase
    .from('wallets')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) { console.warn('getWallet:', error.message); return null }
  return data
}

/** Get coin transaction history */
export async function getTransactions(userId, limit = 50) {
  if (!supabase || !userId) return []
  const { data } = await supabase
    .from('coin_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)
  return data || []
}


// ═══════════════════════════════════════════════════════════
// LIVES: Read state + server actions
// ═══════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════
// STREAKS & DAILY LOGIN
// ═══════════════════════════════════════════════════════════

/** Process daily login, updates streak + awards daily coins (server-side).
 *  Silently skips if the RPC function doesn't exist yet. */
export async function processDailyLogin(userId) {
  if (!supabase || !userId) return null
  try {
    const { data, error } = await supabase.rpc('process_daily_login', { p_user_id: userId })
    if (error) {
      if (error.message?.includes('not find the function') || error.code === 'PGRST202') return null
      console.warn('processDailyLogin:', error.message)
      return null
    }
    return data
  } catch { return null }
}

/** Get current streak data (read-only) */
export async function getStreak(userId) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase
    .from('user_streaks')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) { console.warn('getStreak:', error.message); return null }
  return data
}


// ═══════════════════════════════════════════════════════════
// LEVEL COMPLETION & GAME PROGRESS
// ═══════════════════════════════════════════════════════════

/**
 * Complete a level: THE main game action.
 * Server validates everything, awards coins, deducts lives if failed.
 * @param {string} userId
 * @param {string} gameType - 'map_quiz', 'trivia', etc.
 * @param {number} level - current level number
 * @param {number} correct - questions answered correctly
 * @param {number} total - total questions (usually 10)
 * @param {Array} answers - [{question_id, was_correct}]
 */
export async function completeLevel(userId, gameType, level, correct, total, answers = []) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase.rpc('complete_level', {
    p_user_id: userId,
    p_game_type: gameType,
    p_level: level,
    p_correct: correct,
    p_total: total,
    p_answers: answers.length > 0 ? answers : null,
  })
  if (error) { console.error('completeLevel:', error.message); return null }
  return data
}

/** Get game progress for all games (read-only) */
export async function getGameProgress(userId) {
  if (!supabase || !userId) return []
  const { data } = await supabase
    .from('user_game_progress')
    .select('*')
    .eq('user_id', userId)
  return data || []
}


// ═══════════════════════════════════════════════════════════
// QUESTIONS: Fetch from bank with 30-day dedup
// ═══════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════
// STORE: Purchase items
// ═══════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════
// COIN AWARDS (via server RPC: never direct writes)
// ═══════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════
// LEADERBOARDS (read-only)
// ═══════════════════════════════════════════════════════════

/** Get user's rank in all-time leaderboard */
export async function getUserRank(userId) {
  if (!supabase || !userId) return null
  // other people's wallets are private, so the server works out the rank
  const { data: ranked, error } = await supabase.rpc('my_coin_rank')
  if (!error) return ranked || null
  const { data: wallet } = await supabase
    .from('wallets')
    .select('lifetime_coins')
    .eq('user_id', userId)
    .maybeSingle()
  if (!wallet) return null
  const { count } = await supabase
    .from('wallets')
    .select('*', { count: 'exact', head: true })
    .gt('lifetime_coins', wallet.lifetime_coins)
  return { rank: (count || 0) + 1, lifetime_coins: wallet.lifetime_coins }
}


// ═══════════════════════════════════════════════════════════
// COMMUNITY QUESTIONS: Submit from app
// ═══════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════
// SEASONS
// ═══════════════════════════════════════════════════════════

