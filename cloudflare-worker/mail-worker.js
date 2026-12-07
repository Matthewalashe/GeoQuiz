// Wanda Mail: Cloudflare Email Worker for hello@visitnaija.online.
// Every email to hello@ goes to Wanda's CMS Mail inbox, and (if FORWARD_TO is set) is also forwarded to that
// address as before. Paste this into the Worker in the Cloudflare dashboard (no packages needed), Deploy, then:
//   Settings > Variables and Secrets:  MAIL_SECRET (type Secret, the same value as MAIL_INBOUND_SECRET in Vercel)
//                                      FORWARD_TO  (type Text, optional: an address verified in Email Routing)
//   Email > Email Routing > Routing rules: hello@visitnaija.online > Send to a Worker > this Worker.
// Every step is logged: Workers & Pages > this Worker > Logs shows what happened to each email.

const WANDA = 'https://visitnaija.online/api/send-email'
const LIMIT = 3 * 1024 * 1024 // bigger emails send just the headers; the full copy is in FORWARD_TO

function base64(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

export default {
  async email(message, env) {
    console.log('mail from', message.from, 'to', message.to, 'size', message.rawSize)
    // a pasted secret can carry an invisible byte-order mark or spaces: strip them
    const secret = String(env.MAIL_SECRET || '').replace(/^\uFEFF/, '').trim()
    if (!secret) console.log('MAIL_SECRET is not set on this Worker: Wanda will refuse the email')

    // 1. read the email first: its contents can only be read once
    let bytes = null
    try { bytes = new Uint8Array(await new Response(message.raw).arrayBuffer()) } catch (e) { console.log('could not read the email:', e && e.message) }

    // 2. send Wanda its copy, and wait for the answer so it shows in the log
    const small = bytes && bytes.length <= LIMIT
    try {
      const r = await fetch(WANDA, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-wanda-mail-secret': secret },
        body: JSON.stringify({
          type: 'mail_inbound', from: message.from, to: message.to, size: bytes ? bytes.length : message.rawSize,
          raw: small ? base64(bytes) : null,
          subject: small ? undefined : message.headers.get('subject'),
          messageId: small ? undefined : message.headers.get('message-id'),
        }),
      })
      const text = await r.text()
      console.log('Wanda said', r.status, text.slice(0, 200))
    } catch (e) {
      console.log('Wanda unreachable:', e && e.message)
    }

    // 3. keep the old forwarding, if set
    if (env.FORWARD_TO) {
      try { await message.forward(env.FORWARD_TO); console.log('forwarded to', env.FORWARD_TO) } catch (e) { console.log('forward failed:', e && e.message) }
    }
  },
}
