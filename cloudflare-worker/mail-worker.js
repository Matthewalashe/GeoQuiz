// Wanda Mail: Cloudflare Email Worker for hello@visitnaija.online.
// Every email to hello@ is forwarded to your current inbox (FORWARD_TO) as before, and a copy goes to Wanda's
// CMS Mail inbox. Paste this into a new Worker in the Cloudflare dashboard (no packages needed), then:
//   Settings > Variables:  MAIL_SECRET (Secret, same value as MAIL_INBOUND_SECRET in Vercel)
//                          FORWARD_TO  (Text, optional: the address hello@ forwards to today; it must be a
//                                       verified destination in Email Routing)
//   Email > Email Routing > Routing rules: hello@visitnaija.online > Send to a Worker > this Worker.

const WANDA = 'https://visitnaija.online/api/send-email'
const LIMIT = 3 * 1024 * 1024 // bigger emails send just the headers; the full copy is in FORWARD_TO

function base64(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

export default {
  async email(message, env, ctx) {
    // keep the old forwarding first, so no email is ever lost
    if (env.FORWARD_TO) {
      try { await message.forward(env.FORWARD_TO) } catch (e) { console.log('forward failed', e && e.message) }
    }
    const bytes = new Uint8Array(await new Response(message.raw).arrayBuffer())
    const small = bytes.length <= LIMIT
    const body = {
      type: 'mail_inbound',
      from: message.from,
      to: message.to,
      size: bytes.length,
      raw: small ? base64(bytes) : null,
      subject: small ? undefined : message.headers.get('subject'),
      messageId: small ? undefined : message.headers.get('message-id'),
    }
    ctx.waitUntil(fetch(WANDA, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-wanda-mail-secret': env.MAIL_SECRET || '' },
      body: JSON.stringify(body),
    }).then((r) => { if (!r.ok) console.log('Wanda said', r.status) }).catch((e) => console.log('Wanda unreachable', e && e.message)))
  },
}
