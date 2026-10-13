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
// CONFIG CACHE: loaded once per session, refreshed on demand
// ═══════════════════════════════════════════════════════════

let _coinConfig = null
let _levelConfig = null

/** Load all config tables once. Call on app boot.
 *  Gracefully handles missing tables (404): game engine SQL may not be applied yet. */
export async function loadGameConfig() {
  if (!supabase) return
  try {
    const [coins, games, levels] = await Promise.all([
      supabase.from('coin_config').select('*').then(r => r, () => ({ data: null })),
      supabase.from('game_config').select('*').order('sort_order').then(r => r, () => ({ data: null })),
      supabase.from('level_config').select('*').order('level_min').then(r => r, () => ({ data: null })),
    ])

    // Silently skip if tables don't exist (404 / PGRST error)
    if (coins.error?.code === '42P01' || games.error?.code === '42P01') {
      console.info('[GameService] Game engine tables not found, run game-engine-essential.sql in Supabase')
      return
    }

    _coinConfig = {}
    ;(coins.data || []).forEach(r => { _coinConfig[r.key] = r.value })

    _levelConfig = levels.data || []
  } catch (err) {
    // Network error or tables missing, don't crash the app
    console.info('[GameService] Config load skipped:', err.message || 'tables not available')
  }
}

/** Get a coin config value by key */
export function getCoinValue(key, fallback = 0) {
  return _coinConfig?.[key] ?? fallback
}

/** Get difficulty and time limit for a level number */
export function getLevelDifficulty(level) {
  const cfg = (_levelConfig || []).find(c => level >= c.level_min && level <= c.level_max)
  return cfg || { difficulty: 1, time_limit_secs: 30, description: 'Unknown' }
}


// ═══════════════════════════════════════════════════════════
// GAME PROFILE: Wallet, Lives, Streaks
// ═══════════════════════════════════════════════════════════

/** Ensure game profile exists (wallet + lives + streaks). Call on login.
 *  Silently skips if the RPC function doesn't exist yet. */
export async function ensureGameProfile(userId) {
  if (!supabase || !userId) return null
  try {
    const { data, error } = await supabase.rpc('ensure_game_profile', { p_user_id: userId })
    if (error) {
      if (error.message?.includes('not find the function') || error.code === 'PGRST202') return null
      console.warn('ensureGameProfile:', error.message)
      return null
    }
    return data
  } catch { return null }
}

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

/** Regenerate lives on app load (server-side calculation) */
export async function regenerateLives(userId) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase.rpc('regenerate_lives', { p_user_id: userId })
  if (error) { console.error('regenerateLives:', error.message); return null }
  return data // { lives, max_lives, seconds_until_next }
}

/** Use 1 life (called by server via complete_level, but also available directly) */
export async function useLife(userId) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase.rpc('use_life', { p_user_id: userId })
  if (error) { console.error('useLife:', error.message); return null }
  return data
}

/** Buy lives with coins */
export async function buyLives(userId) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase.rpc('buy_lives', { p_user_id: userId })
  if (error) { console.error('buyLives:', error.message); return null }
  return data
}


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

/** Get progress for a specific game (read-only) */
export async function getGameProgressForType(userId, gameType) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase
    .from('user_game_progress')
    .select('*')
    .eq('user_id', userId)
    .eq('game_type', gameType)
    .maybeSingle()
  if (error) { console.warn('getGameProgressForType:', error.message); return null }
  return data
}


// ═══════════════════════════════════════════════════════════
// QUESTIONS: Fetch from bank with 30-day dedup
// ═══════════════════════════════════════════════════════════


// ═══════════════════════════════════════════════════════════
// STORE: Purchase items
// ═══════════════════════════════════════════════════════════

/** Purchase a store item (server-side: validates balance, deducts, records) */
export async function purchaseStoreItem(userId, itemSlug) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase.rpc('purchase_store_item', {
    p_user_id: userId,
    p_item_slug: itemSlug,
  })
  if (error) { console.error('purchaseStoreItem:', error.message); return null }
  return data
}


// ═══════════════════════════════════════════════════════════
// COIN AWARDS (via server RPC: never direct writes)
// ═══════════════════════════════════════════════════════════

/** Award coins for sharing a result */
export async function awardShareResult(userId, gameType) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase.rpc('award_coins', {
    p_user_id: userId,
    p_source: 'share_result',
    p_game_type: gameType,
    p_desc: 'Shared game result',
  })
  if (error) { console.error('awardShareResult:', error.message); return null }
  return data
}

/** Award coins for community question approval */
export async function awardCommunityQuestion(userId) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase.rpc('award_coins', {
    p_user_id: userId,
    p_source: 'community_question',
    p_desc: 'Community question approved',
  })
  if (error) { console.error('awardCommunityQuestion:', error.message); return null }
  return data
}

/** Award daily challenge bonus */
export async function awardDailyChallenge(userId, gameType) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase.rpc('award_coins', {
    p_user_id: userId,
    p_source: 'daily_challenge',
    p_game_type: gameType,
    p_desc: 'Daily challenge completed',
  })
  if (error) { console.error('awardDailyChallenge:', error.message); return null }
  return data
}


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

/** Submit a community question (goes to questions table with is_active=false) */
export async function submitCommunityQuestion(userId, { gameType, category, difficulty, questionText, options, correctAnswer }) {
  if (!supabase || !userId) return null
  const { data, error } = await supabase.from('questions').insert({
    game_type: gameType,
    category: category || null,
    difficulty: difficulty || 1,
    question_text: questionText,
    options: options, // JSONB array
    correct_answer: correctAnswer,
    source: 'community',
    submitted_by: userId,
    is_active: false,
  }).select().single()
  if (error) { console.error('submitCommunityQuestion:', error.message); return null }
  return data
}


// ═══════════════════════════════════════════════════════════
// SEASONS
// ═══════════════════════════════════════════════════════════

