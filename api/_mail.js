// Mail for hello@visitnaija.online inside the CMS (a helper file, not a function of its own: send-email.js routes here).
//   POST /api/send-email { type: 'mail_send', id }   a staff member sends one of their drafts (Authorization: Bearer <token>)
//   POST /api/send-email { type: 'mail_inbound', raw } from the Cloudflare Email Worker (header x-wanda-mail-secret)
// Mail staff are admin, super_admin and sales (business developers); the database checks the same (mail_is_staff).
import crypto from 'crypto'
import PostalMime from 'postal-mime'
import { userFromToken, serviceRest, serviceUpload, serviceSignedUrl, supabaseConfigured } from './_supabase.js'

const ADDRESS = 'hello@visitnaija.online'
const MAIL_ROLES = ['admin', 'super_admin', 'sales']
const EMAIL = /^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/
const MAX_RECIPIENTS = 50
const MAX_FILE = 20 * 1024 * 1024

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const plainText = (html) => String(html || '').replace(/<(br|\/p|\/div|\/li|\/h\d)[^>]*>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\n{3,}/g, '\n\n').trim()
const snippetOf = (text) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, 180)
const baseSubject = (s) => String(s || '').replace(/^\s*((re|fwd?|aw|sv)\s*:\s*)+/i, '').trim().toLowerCase()
const cleanList = (xs) => [...new Set((Array.isArray(xs) ? xs : []).map((e) => String(e || '').trim().toLowerCase()).filter((e) => EMAIL.test(e)))]
const safeName = (s) => String(s || 'file').replace(/[^\w.\- ]+/g, '_').slice(0, 120) || 'file'

async function mailStaff(req) {
  const who = await userFromToken(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''))
  if (!who) return null
  const [me] = await serviceRest(`profiles?id=eq.${who.id}&select=role,full_name,username`).catch(() => [])
  return me && MAIL_ROLES.includes(String(me.role || '').toLowerCase()) ? { ...who, profile: me } : null
}

/** The email as it goes out: the body, then the sender's signature, in a plain readable layout. */
function emailHtml(body, signature) {
  const clean = String(body || '').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/\son\w+="[^"]*"/gi, '')
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#ffffff"><div style="max-width:640px;padding:16px 18px;font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.6;color:#11161A">${clean}${signature ? `<div style="margin-top:22px;color:#4b5563;font-size:14px;white-space:pre-line">${esc(signature)}</div>` : ''}</div></body></html>`
}

export async function sendMail(req, res, body) {
  if (!supabaseConfigured() || !process.env.RESEND_API_KEY) { res.status(500).json({ error: 'Mail is not set up on the server' }); return }
  const me = await mailStaff(req)
  if (!me) { res.status(403).json({ error: 'Mail is for Wanda staff only' }); return }
  const id = String(body.id || '')
  if (!/^[0-9a-f-]{36}$/i.test(id)) { res.status(400).json({ error: 'Bad message' }); return }
  // claim the draft so a double tap can't send it twice
  const stale = new Date(Date.now() - 5 * 60e3).toISOString() // a send that died halfway can be tried again
  const [m] = await serviceRest(`mail_messages?id=eq.${id}&folder=eq.draft&or=(status.in.(draft,failed),and(status.eq.sending,updated_at.lt.${stale}))`, { method: 'PATCH', body: { status: 'sending', error: null, updated_at: new Date().toISOString() } }).catch(() => [])
  if (!m) { res.status(409).json({ error: 'This message was already sent' }); return }
  const fail = async (msg, code = 400) => {
    await serviceRest(`mail_messages?id=eq.${id}`, { method: 'PATCH', body: { status: 'failed', error: msg } }).catch(() => {})
    res.status(code).json({ error: msg })
  }
  const to = cleanList(m.to_emails), cc = cleanList(m.cc_emails), bcc = cleanList(m.bcc_emails)
  if (!to.length) return fail('Add at least one recipient')
  if (m.send_mode === 'separate') return sendSeparately(req, res, me, m, fail)
  if (to.length + cc.length + bcc.length > MAX_RECIPIENTS) return fail(`Up to ${MAX_RECIPIENTS} people in one email. For more, turn on “Send to each person separately”.`)
  const [settings] = await serviceRest(`mail_settings?user_id=eq.${me.id}&select=display_name,signature`).catch(() => [])
  const name = String(settings?.display_name || me.profile.full_name || me.profile.username || '').trim().replace(/[<>"]/g, '')
  const fromName = name ? `${name} from Wanda` : 'Wanda'
  const messageId = `<${crypto.randomUUID()}@visitnaija.online>`
  const files = Array.isArray(m.attachments) ? m.attachments : []
  let attachments
  try {
    attachments = await Promise.all(files.filter((f) => f?.path).map(async (f) => ({ filename: safeName(f.name), path: await serviceSignedUrl('mail', f.path, 900) })))
  } catch { return fail('An attachment could not be read. Remove it and attach it again.') }
  const html = emailHtml(m.html, settings?.signature)
  const text = `${plainText(m.html)}${settings?.signature ? `\n\n${settings.signature}` : ''}`
  const headers = { 'Message-ID': messageId }
  if (m.in_reply_to) { headers['In-Reply-To'] = m.in_reply_to; headers.References = [m.refs, m.in_reply_to].filter(Boolean).join(' ').slice(0, 1900) }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: `${fromName} <${ADDRESS}>`, to, cc: cc.length ? cc : undefined, bcc: bcc.length ? bcc : undefined, reply_to: ADDRESS, subject: m.subject || '(no subject)', html, text, headers, attachments: attachments.length ? attachments : undefined }),
  }).catch((e) => ({ ok: false, json: async () => ({ message: e.message }) }))
  const j = await r.json().catch(() => ({}))
  if (!r.ok) return fail(j?.message ? `Not sent: ${j.message}` : 'Not sent. Try again.', 502)
  const now = new Date().toISOString()
  await serviceRest(`mail_messages?id=eq.${id}`, { method: 'PATCH', body: {
    folder: 'sent', status: 'sent', sent_at: now, updated_at: now, resend_id: j.id || null, message_id: messageId, from_email: ADDRESS, from_name: fromName,
    to_emails: to, cc_emails: cc, bcc_emails: bcc, snippet: snippetOf(plainText(m.html)), text, is_read: true, created_by: m.created_by || me.id,
  } })
  res.status(200).json({ ok: true })
}

const MAX_SEPARATE = 500
const unsubLink = (email) => `https://visitnaija.online/api/send-email?unsub=${encodeURIComponent(email)}&t=${crypto.createHmac('sha256', process.env.RESEND_API_KEY || '').update(email).digest('hex').slice(0, 32)}`
const personal = (s, first, html) => String(s || '').replace(/\{\s*(first_name|name)\s*\}/gi, first ? (html ? esc(first) : first) : 'there')

/** "Send to each person separately": everyone gets their own copy (no one sees the others), with their first name for
 *  {first_name} and an unsubscribe link. People who unsubscribed from Wanda emails are skipped. */
async function sendSeparately(req, res, me, m, fail) {
  const people = cleanList([...(m.to_emails || []), ...(m.cc_emails || []), ...(m.bcc_emails || [])])
  if (people.length > MAX_SEPARATE) return fail(`Up to ${MAX_SEPARATE} people at a time. Send the rest in another message.`)
  const files = (Array.isArray(m.attachments) ? m.attachments : []).filter((f) => f?.path)
  if (files.length && people.length > 50) return fail('With attachments, send to up to 50 people at a time. For more, put a link to the file in the message.')
  const optouts = new Set(((await serviceRest('email_optouts?select=email').catch(() => [])) || []).map((o) => String(o.email || '').toLowerCase()))
  const send = people.filter((e) => !optouts.has(e))
  const skipped = people.length - send.length
  if (!send.length) return fail('Everyone on this list has unsubscribed from Wanda emails.')
  const names = await serviceRest('rpc/mail_names', { method: 'POST', body: { p_emails: send } }).catch(() => ({})) || {}
  const [settings] = await serviceRest(`mail_settings?user_id=eq.${me.id}&select=display_name,signature`).catch(() => [])
  const name = String(settings?.display_name || me.profile.full_name || me.profile.username || '').trim().replace(/[<>"]/g, '')
  const from = `${name ? `${name} from Wanda` : 'Wanda'} <${ADDRESS}>`
  let attachments = []
  try {
    attachments = await Promise.all(files.map(async (f) => ({ filename: safeName(f.name), path: await serviceSignedUrl('mail', f.path, 1800) })))
  } catch { return fail('An attachment could not be read. Remove it and attach it again.') }
  const one = (email) => {
    const first = String(names?.[email] || '').trim()
    const foot = `<p style="margin:26px 0 0;color:#9ca3af;font-size:12px">You’re getting this because you’re on Wanda’s email list. <a href="${unsubLink(email)}" style="color:#9ca3af">Unsubscribe</a></p>`
    return {
      from, to: [email], reply_to: ADDRESS, subject: personal(m.subject || '(no subject)', first, false),
      html: emailHtml(personal(m.html, first, true) + foot, settings?.signature),
      text: `${personal(plainText(m.html), first, false)}${settings?.signature ? `\n\n${settings.signature}` : ''}\n\nUnsubscribe: ${unsubLink(email)}`,
      headers: { 'List-Unsubscribe': `<${unsubLink(email)}>` },
      ...(attachments.length ? { attachments } : {}),
    }
  }
  const post = (url, payload) => fetch(url, { method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    .then(async (r) => ({ ok: r.ok, j: await r.json().catch(() => ({})) })).catch((e) => ({ ok: false, j: { message: e.message } }))
  let sent = 0, lastError = ''
  if (attachments.length) {
    // the batch endpoint can't carry attachments: one at a time
    for (const email of send) { const r = await post('https://api.resend.com/emails', one(email)); if (r.ok) sent++; else lastError = r.j?.message || lastError }
  } else {
    for (let i = 0; i < send.length; i += 100) {
      const part = send.slice(i, i + 100)
      const r = await post('https://api.resend.com/emails/batch', part.map(one))
      if (r.ok) sent += part.length; else lastError = r.j?.message || lastError
    }
  }
  if (!sent) return fail(lastError ? `Not sent: ${lastError}` : 'Not sent. Try again.', 502)
  const now = new Date().toISOString()
  const note = [sent < send.length ? `Sent to ${sent} of ${send.length}${lastError ? ` (${lastError})` : ''}` : '', skipped ? `${skipped} unsubscribed, skipped` : ''].filter(Boolean).join('. ')
  await serviceRest(`mail_messages?id=eq.${m.id}`, { method: 'PATCH', body: {
    folder: 'sent', status: 'sent', sent_at: now, updated_at: now, from_email: ADDRESS, from_name: from.replace(/ <.*$/, ''), sent_count: sent, error: note || null,
    to_emails: send, cc_emails: [], bcc_emails: [], snippet: snippetOf(plainText(m.html)), text: plainText(m.html), is_read: true, created_by: m.created_by || me.id,
  } })
  res.status(200).json({ ok: true, sent, skipped, failed: send.length - sent })
}

/** Which conversation an incoming email belongs to: the one it replies to, else the last one with this person on this subject. */
async function threadFor(mail, from) {
  const ids = [mail.inReplyTo, ...String(mail.references || '').split(/\s+/)].map((s) => String(s || '').trim()).filter((s) => /^<[^<>\s]+>$/.test(s)).slice(-20)
  if (ids.length) {
    const hit = await serviceRest(`mail_messages?select=thread_id&message_id=in.(${ids.map((s) => encodeURIComponent(`"${s.replace(/"/g, '')}"`)).join(',')})&limit=1`).catch(() => [])
    if (hit?.[0]) return hit[0].thread_id
  }
  const subj = baseSubject(mail.subject)
  if (!subj) return null
  const since = new Date(Date.now() - 90 * 864e5).toISOString()
  const [sent, got] = await Promise.all([
    serviceRest(`mail_messages?select=thread_id,subject&folder=eq.sent&to_emails=cs.{${encodeURIComponent(from)}}&sent_at=gt.${since}&order=sent_at.desc&limit=40`).catch(() => []),
    serviceRest(`mail_messages?select=thread_id,subject&folder=in.(inbox,trash)&from_email=eq.${encodeURIComponent(from)}&received_at=gt.${since}&order=received_at.desc&limit=40`).catch(() => []),
  ])
  return [...(sent || []), ...(got || [])].find((x) => baseSubject(x.subject) === subj)?.thread_id || null
}

export async function inboundMail(req, res, body) {
  // a pasted secret can carry an invisible byte-order mark (sent as UTF-8) or spaces: compare without them
  const clean = (s) => String(s || '').replace(/^(\uFEFF|\u00EF\u00BB\u00BF)/, '').trim()
  const secret = clean(process.env.MAIL_INBOUND_SECRET)
  const given = clean(req.headers['x-wanda-mail-secret'])
  if (!secret || given.length !== secret.length || !crypto.timingSafeEqual(Buffer.from(given), Buffer.from(secret))) { res.status(401).json({ error: 'not allowed' }); return }
  if (!supabaseConfigured()) { res.status(500).json({ error: 'not configured' }); return }
  let mail = null
  if (body.raw) {
    try { mail = await PostalMime.parse(Buffer.from(String(body.raw), 'base64')) } catch (e) { console.error('[mail] parse', e.message) }
  }
  // too big to pass along (over about 3 MB): keep the headers, and the full copy is in the forwarding inbox
  if (!mail) mail = { from: { address: body.from, name: '' }, to: [{ address: body.to }], subject: body.subject || '(a large email)', text: 'This email was too large to show here in full. The complete copy, with its attachments, is in the inbox it is forwarded to.', messageId: body.messageId }
  const from = String(mail.from?.address || body.from || '').toLowerCase()
  const messageId = mail.messageId || null
  if (messageId) {
    const dup = await serviceRest(`mail_messages?select=id&message_id=eq.${encodeURIComponent(messageId)}&limit=1`).catch(() => [])
    if (dup?.[0]) { res.status(200).json({ ok: true, duplicate: true }); return }
  }
  const id = crypto.randomUUID()
  const files = []
  for (const a of (mail.attachments || []).slice(0, 15)) {
    const buf = Buffer.from(a.content instanceof ArrayBuffer ? new Uint8Array(a.content) : a.content || [])
    if (!buf.length || buf.length > MAX_FILE) continue
    const path = `inbound/${id}/${safeName(a.filename || 'file')}`
    try {
      await serviceUpload('mail', path, buf, a.mimeType || 'application/octet-stream')
      files.push({ name: a.filename || 'file', size: buf.length, type: a.mimeType || '', path, cid: a.contentId ? String(a.contentId).replace(/[<>]/g, '') : undefined, inline: a.disposition === 'inline' || undefined })
    } catch (e) { console.error('[mail] attachment', e.message) }
  }
  const text = mail.text || plainText(mail.html)
  const addrs = (xs) => cleanList((xs || []).map((x) => x.address))
  const thread = await threadFor(mail, from)
  const now = new Date().toISOString()
  await serviceRest('mail_messages', { method: 'POST', body: {
    id, thread_id: thread || crypto.randomUUID(), folder: 'inbox', status: 'received', from_email: from, from_name: mail.from?.name || null,
    to_emails: addrs(mail.to).length ? addrs(mail.to) : [ADDRESS], cc_emails: addrs(mail.cc), subject: mail.subject || '(no subject)',
    html: mail.html || null, text, snippet: snippetOf(text), message_id: messageId, in_reply_to: mail.inReplyTo || null, refs: mail.references || null,
    attachments: files, is_read: false, received_at: mail.date && !Number.isNaN(Date.parse(mail.date)) && Date.parse(mail.date) < Date.now() + 864e5 ? new Date(mail.date).toISOString() : now, created_at: now, updated_at: now,
  } })
  // let mail staff know (a notification in the app, and a push on their phones)
  const staff = await serviceRest('profiles?select=id&role=in.(admin,super_admin,sales)').catch(() => [])
  if (staff?.length) {
    await serviceRest('notifications', { method: 'POST', body: staff.map((s) => ({ user_id: s.id, type: 'info', title: `New email from ${mail.from?.name || from}`.slice(0, 120), body: String(mail.subject || '').slice(0, 200), link: '/admin?tab=mail' })) }).catch(() => {})
  }
  res.status(200).json({ ok: true, id })
}
