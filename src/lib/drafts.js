/**
 * "Save and finish later" for registration forms. Signed-in people's drafts are saved to their
 * account (form_drafts), so they can finish on any device from their dashboard; everyone's draft is
 * also kept on this device as they type. Passwords are never saved.
 */
import { supabase } from './supabase.js'

const KEY = (eventId) => `wanda_form_draft:${eventId}`
const filled = (d) => !!d && (Object.keys(d.answers || {}).length > 0 || !!(d.contact?.name || d.contact?.email || d.contact?.phone))

/** Keep the draft on this device (cheap; called as they type). */
export function saveLocalDraft(eventId, draft) {
  try {
    if (filled(draft)) localStorage.setItem(KEY(eventId), JSON.stringify({ ...draft, at: Date.now() }))
    else localStorage.removeItem(KEY(eventId))
  } catch { /* storage blocked */ }
}

function localDraft(eventId) {
  try { const d = JSON.parse(localStorage.getItem(KEY(eventId)) || 'null'); return filled(d) ? d : null } catch { return null }
}

/** Save to the account (signed in) and this device. Resolves where it went: 'account' | 'device'. */
export async function saveDraft(eventId, draft, signedIn) {
  saveLocalDraft(eventId, draft)
  if (!signedIn || !supabase) return 'device'
  const { error } = await supabase.from('form_drafts').upsert({
    event_id: eventId, answers: draft.answers || {}, contact: draft.contact || null, page: draft.page || 0, updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,event_id' })
  if (error) { console.warn('draft not saved to account:', error.message); return 'device' }
  return 'account'
}

/** The newest draft for this event: the account's or this device's. */
export async function loadDraft(eventId, signedIn) {
  const local = localDraft(eventId)
  if (!signedIn || !supabase) return local
  const { data } = await supabase.from('form_drafts').select('answers, contact, page, updated_at').eq('event_id', eventId).maybeSingle()
  const remote = data && filled(data) ? { ...data, at: new Date(data.updated_at).getTime() } : null
  if (!remote) return local
  if (!local) return remote
  return (local.at || 0) > remote.at ? local : remote
}

/** Done (submitted) or thrown away. */
export async function clearDraft(eventId, signedIn) {
  try { localStorage.removeItem(KEY(eventId)) } catch { /* storage blocked */ }
  if (signedIn && supabase) await supabase.from('form_drafts').delete().eq('event_id', eventId)
}

/** The signed-in person's unfinished forms, newest first, with their events. */
export async function myDrafts() {
  if (!supabase) return []
  const { data, error } = await supabase.from('form_drafts').select('event_id, page, updated_at, events(id, slug, title, image_url, start_date, start_time, status)')
    .order('updated_at', { ascending: false }).limit(20)
  if (error) return []
  return (data || []).filter((d) => d.events && d.events.status === 'published')
}

/** Is there an unfinished form for this event (account or device)? */
export async function hasDraft(eventId, signedIn) {
  if (localDraft(eventId)) return true
  if (!signedIn || !supabase) return false
  const { data } = await supabase.from('form_drafts').select('event_id').eq('event_id', eventId).maybeSingle()
  return !!data
}
