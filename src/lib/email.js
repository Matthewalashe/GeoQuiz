// Ask the server to send one of Wanda's emails, signed in (the server checks who may send what).
import { supabase } from './supabase.js'

export async function sendEmail(payload) {
  const token = supabase ? (await supabase.auth.getSession()).data?.session?.access_token : null
  return fetch('/api/send-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(payload),
  })
}
