// Nigerian football: the NPFL season's clubs, fixtures (kick-off in Lagos time), results and table.
// See supabase/update-2026-11-20-sports.sql. Fixtures move often in the NPFL, so every page says
// to confirm with the club, and each fixture keeps when it was last checked.
import { supabase } from './supabase.js'

const LAGOS = 'Africa/Lagos'
export const kickoffDay = (d) => new Date(d).toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', timeZone: LAGOS })
export const kickoffTime = (d) => new Date(d).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: LAGOS })
export const kickoffLong = (d) => new Date(d).toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: LAGOS })

/** Directions to a ground. */
export const mapsFor = (venue) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue}, Nigeria`)}`

/** 1st, 2nd, 3rd, 4th, 11th, 21st… */
export const ordinal = (n) => { const v = n % 100; return `${n}${v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}` }

/** Two or three letters for a club, in place of a crest (crests are the clubs' trademarks). */
export const clubMark = (name, max = 3) => {
  const w = String(name || '').split(/\s+/).filter((x) => x && x !== 'FC')
  return (w.length === 1 ? w[0].slice(0, max) : w.slice(0, 2).map((x) => x[0]).join('')).toUpperCase()
}

export async function getLeague(slug = 'npfl') {
  if (!supabase) return null
  const { data } = await supabase.from('sport_leagues').select('*').eq('slug', slug).maybeSingle()
  return data || null
}

/** Clubs by slug. */
export async function listTeams(league = 'npfl') {
  if (!supabase) return {}
  const { data } = await supabase.from('sport_teams').select('*').eq('league', league).order('name')
  return Object.fromEntries((data || []).map((t) => [t.slug, t]))
}

export async function listFixtures(league = 'npfl', { team } = {}) {
  if (!supabase) return []
  let q = supabase.from('sport_fixtures').select('*').eq('league', league).order('kickoff').limit(500)
  if (team) q = q.or(`home.eq.${team},away.eq.${team}`)
  const { data } = await q
  return data || []
}

export async function getTable(league = 'npfl') {
  if (!supabase) return []
  const { data } = await supabase.from('sport_table').select('*').eq('league', league).order('pos')
  return data || []
}

export async function getFixture(id) {
  if (!supabase || !id) return null
  const { data } = await supabase.from('sport_fixtures').select('*').eq('id', id).maybeSingle()
  return data || null
}

/** Played, still to come, and which is which right now. */
export const isPlayed = (f) => f.status === 'ft' || f.home_score !== null
export const upcomingOf = (rows) => rows.filter((f) => !isPlayed(f) && f.status !== 'cancelled' && new Date(f.kickoff).getTime() > Date.now() - 3 * 3600e3)
export const resultsOf = (rows) => rows.filter(isPlayed).sort((a, b) => String(b.kickoff).localeCompare(String(a.kickoff)))

/** A calendar file for one match. */
export function matchIcs(f, teams) {
  const h = teams[f.home]?.name || f.home, a = teams[f.away]?.name || f.away
  const s = new Date(f.kickoff), e = new Date(s.getTime() + 2 * 3600e3)
  const z = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wanda//Sports//EN', 'BEGIN:VEVENT', `UID:${f.id}@visitnaija.online`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(s)}`, `DTEND:${z(e)}`,
    `SUMMARY:${h} v ${a} (NPFL)`, f.venue ? `LOCATION:${f.venue}` : '', `URL:https://visitnaija.online/sports/match/${f.id}`, 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n')
  const url = URL.createObjectURL(new Blob([body], { type: 'text/calendar' }))
  const link = document.createElement('a'); link.href = url; link.download = `${h} v ${a}.ics`; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
