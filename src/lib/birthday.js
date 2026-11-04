// Birthdays are private: only you can read or change yours (see supabase/update-2026-11-04-birthdays.sql).
import { supabase } from './supabase.js'

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const daysIn = (m) => (m === 2 ? 29 : [4, 6, 9, 11].includes(m) ? 30 : 31)

export async function getMyBirthday(uid) {
  if (!supabase || !uid) return null
  const { data, error } = await supabase.from('birthdays').select('month, day, year').eq('user_id', uid).maybeSingle()
  if (error) return null
  return data
}

export async function saveMyBirthday(uid, { month, day, year }) {
  if (!month || !day) {
    const { error } = await supabase.from('birthdays').delete().eq('user_id', uid)
    if (error) throw error
    return
  }
  const { error } = await supabase.from('birthdays').upsert({ user_id: uid, month, day, year: year || null, updated_at: new Date().toISOString() })
  if (error) throw error
}

/** Today in Lagos, as month and day. 29 February birthdays count on 28 February in other years. */
export function isBirthdayToday(b, now = new Date()) {
  if (!b) return false
  const [m, d, y] = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Lagos', month: 'numeric', day: 'numeric', year: 'numeric' }).format(now).split('/').map(Number)
  if (b.month === m && b.day === d) return true
  const leap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
  return !leap && b.month === 2 && b.day === 29 && m === 2 && d === 28
}
