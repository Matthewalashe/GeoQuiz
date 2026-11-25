// Link up: going to an event, a place or an experience with friends. See supabase/update-2026-11-25-linkups.sql.
import { supabase } from './supabase.js'

async function rpc(name, args) {
  if (!supabase) throw new Error('offline')
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw error
  return data
}

export const createLinkup = (p) => rpc('create_linkup', { p })
export const getLinkup = (code) => rpc('get_linkup', { p_code: code })
export const joinLinkup = (code) => rpc('join_linkup', { p_code: code })
export const leaveLinkup = (code) => rpc('leave_linkup', { p_code: code })
export const setMyLinkup = (code, { ticket = null, here = null } = {}) => rpc('set_my_linkup', { p_code: code, p_ticket: ticket, p_here: here })
export const editLinkup = (code, p) => rpc('edit_linkup', { p_code: code, p })
export const linkupChat = (code, after = 0) => rpc('linkup_chat', { p_code: code, p_after: after })
export const postLinkupChat = (code, body) => rpc('post_linkup_chat', { p_code: code, p_body: body })
export const publicLinkups = (kind, ref) => rpc('public_linkups', { p_kind: kind, p_ref: String(ref) })
export const myLinkups = (kind = null, ref = null) => rpc('my_linkups', { p_kind: kind, p_ref: ref == null ? null : String(ref) })

export const linkupUrl = (code) => `${window.location.origin}/linkup/${code}`

/** "Sat 20 Dec, 7pm" in Lagos time. */
export function whenLabel(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const day = d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' })
  const hasTime = !/T00:00:00(\.0+)?(Z|\+00:00)$/.test(iso)
  return hasTime ? `${day}, ${d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Africa/Lagos' }).replace(':00', '').replace(' ', '')}` : day
}

/** The invite message people send on WhatsApp. */
export function inviteText(l) {
  const when = whenLabel(l.meet_at || l.target?.when)
  return `Link up with me: ${l.title}${when ? ` (${when})` : ''}. Join on Wanda:`
}
export const linkupNote = (code, action, { body = null, id = null } = {}) => rpc('linkup_note', { p_code: code, p_action: action, p_body: body, p_id: id })
