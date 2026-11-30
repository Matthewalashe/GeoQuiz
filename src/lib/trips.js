// Getaways you plan (stored as trips): a planned visit to a place, with costs split across the group and paid little by little
// through Wanda's checkout. See supabase/update-2026-11-27-trips.sql and api/event-payments.js.
import { supabase } from './supabase.js'
import { openCheckout } from './flutterwave.js'

async function rpc(name, args) {
  if (!supabase) throw new Error('Wanda is offline right now.')
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw new Error(/sign_in|42501/.test(error.message + error.code) ? 'Sign in first.' : error.message)
  return data
}

export const getTrip = (code) => rpc('get_trip', { p_code: code })
export const createTrip = (p) => rpc('create_trip', { p })
export const updateTrip = (code, p) => rpc('update_trip', { p_code: code, p })
export const joinTrip = (code, seats, name) => rpc('join_trip', { p_code: code, p_seats: seats, p_name: name || null })
export const leaveTrip = (code) => rpc('leave_trip', { p_code: code })
export const myTrips = () => rpc('my_trips', {})
export const tripUrl = (code) => `${window.location.origin}/getaway/${code}`

// what kind of getaway it is, and the numbers it starts with
export const KINDS = [
  { id: 'family', label: 'Family trip', blurb: 'One of you can pay for everyone, bit by bit.', people: 4, mine: 4, title: (p) => `Family getaway${p ? ` to ${p}` : ''}` },
  { id: 'friends', label: 'With friends', blurb: 'Everyone pays their own share.', people: 6, mine: 1, title: (p) => `Getaway${p ? ` to ${p}` : ''} with the gang` },
  { id: 'couple', label: 'Couple', blurb: 'Plan it together and save towards it.', people: 2, mine: 2, title: (p) => `Our getaway${p ? ` to ${p}` : ''}` },
  { id: 'solo', label: 'Just me', blurb: 'Save towards your own trip, bit by bit.', people: 1, mine: 1, title: (p) => `My getaway${p ? ` to ${p}` : ''}` },
  { id: 'private_tour', label: 'Private tour', blurb: 'Your group with a guide of your own.', people: 4, mine: 1, guide: true, title: (p) => `Private tour${p ? ` of ${p}` : ''}` },
  { id: 'group_tour', label: 'Group tour', blurb: 'For guides and tour operators: anyone with the link can join.', people: 12, mine: 1, guide: true, title: (p) => `Group tour${p ? ` to ${p}` : ''}` },
]
export const kindOf = (id) => KINDS.find((k) => k.id === id) || KINDS[1]

// how each cost is charged
export const BASES = [
  ['person', 'per person'],
  ['group', 'for the group'],
  ['room_night', 'per room, per night'],
  ['person_day', 'per person, per day'],
]

/** Days and nights from the dates (a day trip is 1 day, 0 nights). */
export function tripLength(start, end) {
  if (!start) return { days: 1, nights: 0 }
  const a = new Date(start), b = end ? new Date(end) : a
  const days = Math.max(1, Math.round((b - a) / 864e5) + 1)
  return { days, nights: days - 1 }
}

/** What one cost line comes to for the group. Rooms are shared two to a room. */
export function lineTotal(item, people, { days, nights }) {
  const a = Math.max(0, Math.round(Number(item.amount) || 0))
  const rooms = Math.ceil(people / 2)
  switch (item.basis) {
    case 'group': return a
    case 'room_night': return a * rooms * nights
    case 'person_day': return a * people * days
    default: return a * people
  }
}

export function totals(items, people, len) {
  const total = items.reduce((s, it) => s + lineTotal(it, people, len), 0)
  return { total, perPerson: people ? Math.ceil(total / people) : 0 }
}

/** The starting cost lines for a trip to a place. */
export function defaultItems(place, nights) {
  const items = [
    { label: 'Entry and tickets', basis: 'person', amount: place?.price_min > 0 ? Number(place.price_min) : 0 },
    { label: 'Transport there and back', basis: 'person', amount: 0 },
    { label: 'Tour guide', basis: 'group', amount: 0 },
    { label: 'Food and drinks', basis: 'person_day', amount: 0 },
  ]
  if (nights > 0) items.splice(2, 0, { label: 'Hotel or guest house', basis: 'room_night', amount: 0 })
  return items
}

/** What to bring, from the place's tags and its "Before you go" note. */
export function defaultNeeds(place) {
  const tags = (place?.tags || []).join(' ').toLowerCase()
  const needs = ['A valid ID', 'Cash for small sellers and tips', 'Water and snacks', 'A charged phone and power bank']
  if (/hiking|mountain|rock|waterfall|views/.test(tags)) needs.push('Shoes with good grip')
  if (/cool weather|mountain/.test(tags)) needs.push('Warm clothes for the evenings')
  if (/beach|swim|pool|lake/.test(tags)) needs.push('Swimwear, a towel and sunscreen')
  if (/festival/.test(tags)) needs.push('Comfortable clothes for long crowds')
  const before = String(place?.description || '').split('\n\n').find((b) => b.startsWith('Before you go'))
  if (before) needs.push(before.replace(/^Before you go\n/, '').replace(/\.\s[\s\S]*$/, '.'))
  return needs
}

const PAY_API = '/api/event-payments'
async function payCall(action, body) {
  const { data } = (await supabase?.auth.getSession()) || { data: {} }
  const t = data?.session?.access_token
  const r = await fetch(`${PAY_API}?action=${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Something went wrong')
  return j
}

/** Pay an amount towards your share: opens the checkout, then has the server verify and record it. */
export async function payTowardsTrip(code, amount) {
  const { checkout, reference } = await payCall('trip_checkout', { code, amount })
  await openCheckout(checkout)
  // the server checks with the payment provider before anything counts; retry briefly while a transfer lands
  for (let i = 0; i < 4; i++) {
    try { return await payCall('trip_confirm', { reference }) } catch (e) {
      if (!/not found yet/i.test(e.message) || i === 3) throw e
      await new Promise((r) => setTimeout(r, 2500))
    }
  }
  return null
}

export const naira = (n) => `₦${Math.round(Number(n) || 0).toLocaleString('en-NG')}`
