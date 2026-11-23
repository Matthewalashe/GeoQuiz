// The weekly explorers board (top XP earners in the last 7 days). See update-2026-11-23-play.sql.
import { supabase } from './supabase.js'

export async function weeklyExplorers(limit = 5) {
  if (!supabase) return []
  const { data } = await supabase.rpc('weekly_explorers', { p_limit: limit })
  return data || []
}
