/**
 * Save and continue later, on any device. A half-filled form (a new event, a business listing)
 * is saved to the person's account as they type, the moment they leave the app, and when they tap
 * "Save for later". The phone keeps its own copy too; whichever is newer wins when they come back.
 */
import { useEffect, useRef } from 'react'
import { supabase } from './supabase.js'

export async function saveAccountDraft(kind, ref, data, title) {
  if (!supabase) return false
  const { error } = await supabase.from('saved_drafts').upsert(
    { kind, ref: ref || '', data, title: title || null, updated_at: new Date().toISOString() },
    { onConflict: 'user_id,kind,ref' },
  )
  if (error) console.warn('draft not saved to account:', error.message)
  return !error
}

/** The account's copy, with `at` (ms) so it can be compared with the phone's. */
export async function loadAccountDraft(kind, ref) {
  if (!supabase) return null
  const { data, error } = await supabase.from('saved_drafts').select('data, updated_at').eq('kind', kind).eq('ref', ref || '').maybeSingle()
  if (error || !data?.data) return null
  return { ...data.data, at: new Date(data.updated_at).getTime() }
}

export async function clearAccountDraft(kind, ref) {
  if (!supabase) return
  await supabase.from('saved_drafts').delete().eq('kind', kind).eq('ref', ref || '')
}

/** Everything the signed-in person left unfinished, newest first. */
export async function myAccountDrafts() {
  if (!supabase) return []
  const { data, error } = await supabase.from('saved_drafts').select('kind, ref, title, updated_at').order('updated_at', { ascending: false }).limit(20)
  return error ? [] : data || []
}

/**
 * Keep the account copy fresh: a few seconds after the last change, and straight away when the
 * app goes to the background (switching apps or tabs). `value` is what to save, or null to skip.
 */
export function useAccountDraft(kind, ref, value, title) {
  const latest = useRef(null)
  const sent = useRef('')
  const json = value ? JSON.stringify(value) : ''
  useEffect(() => { latest.current = json ? { json, value: JSON.parse(json), title } : null }, [json, title])
  useEffect(() => {
    if (!json || json === sent.current) return undefined
    const t = setTimeout(() => { sent.current = json; saveAccountDraft(kind, ref, JSON.parse(json), title) }, 2500)
    return () => clearTimeout(t)
  }, [json, kind, ref, title])
  useEffect(() => {
    const flush = () => {
      const l = latest.current
      if (document.visibilityState !== 'hidden' || !l || l.json === sent.current) return
      sent.current = l.json
      saveAccountDraft(kind, ref, l.value, l.title)
    }
    document.addEventListener('visibilitychange', flush)
    window.addEventListener('pagehide', flush)
    return () => { document.removeEventListener('visibilitychange', flush); window.removeEventListener('pagehide', flush) }
  }, [kind, ref])
  /** "Save for later": now, and say whether it reached the account. */
  return async () => {
    const l = latest.current
    if (!l) return false
    sent.current = l.json
    return saveAccountDraft(kind, ref, l.value, l.title)
  }
}
