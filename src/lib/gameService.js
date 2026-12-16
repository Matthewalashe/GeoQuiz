/**
 * Game Service: Client-side interface to the Wanda Game Engine
 * 
 * CRITICAL: This service NEVER writes directly to user_lives or user_streaks. ALL writes go through Supabase RPC calls to
 * SECURITY DEFINER functions that run server-side.
 * 
 * Game config and level config are fetched
 * from the database at runtime, ZERO hardcoded values.
 */

import { supabase } from './supabase.js'

// ═══════════════════════════════════════════════════════════
// GAME PROFILE: Lives, Streaks
// ═══════════════════════════════════════════════════════════



// ═══════════════════════════════════════════════════════════
// LIVES: Read state + server actions
// ═══════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════
// STREAKS & DAILY LOGIN
// ═══════════════════════════════════════════════════════════

/** Process daily login, updates the streak (server-side).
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
 * Server validates everything and deducts lives if failed.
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
// LEADERBOARDS (read-only)
// ═══════════════════════════════════════════════════════════

/** The signed-in player's place on the all-time leaderboard (by XP). */
export async function getUserRank(userId) {
  if (!supabase || !userId) return null
  // other people's totals stay private, so the server works out the rank
  const { data, error } = await supabase.rpc('my_xp_rank')
  return error ? null : data || null
}


// ═══════════════════════════════════════════════════════════
// COMMUNITY QUESTIONS: Submit from app
// ═══════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════
// SEASONS
// ═══════════════════════════════════════════════════════════

