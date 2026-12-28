import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'

/**
 * CMS → Mail → Letters: the letter that goes to every member's email (api/_newsletter.js), shown exactly as
 * people get it, with a test to yourself and the send to everyone (queued, a batch each morning).
 */
export default function Letters({ toast, ask }) {
  const [info, setInfo] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [tested, setTested] = useState(false)

  async function call(mode) {
    const { data } = await supabase.auth.getSession()
    const r = await fetch('/api/send-email', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data?.session?.access_token || ''}` }, body: JSON.stringify({ type: 'newsletter', mode }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.error || 'That didn’t send')
    return j
  }
  useEffect(() => { call('status').then(setInfo, (e) => setErr(e.message)) }, [])

  const line = (j) => (j.done ? `Sent to all ${j.total}` : j.started ? `Sending: ${j.sent} of ${j.total}. 50 go out each morning at 7am.` : 'Not sent yet')
  async function send(mode) {
    if (mode === 'all' && !(await ask({ title: `Send the ${info?.label || 'letter'} to every member?`, body: 'It goes out 50 a day from tomorrow morning and can’t be undone.', ok: 'Send to everyone' }))) return
    setBusy(true)
    try {
      const j = await call(mode)
      if (mode === 'test') { setTested(true); toast(`Test sent to ${j.to}`) } else { setInfo((x) => ({ ...x, ...j })); toast(line(j)) }
    } catch (e) { toast(e.message) }
    setBusy(false)
  }

  if (err) return <div className="wm-empty">{err}</div>
  if (!info) return <div className="wm-empty">Loading…</div>
  return (
    <div className="wm-letters">
      <div className="wm-letter-head">
        <div>
          <small>{info.label}</small>
          <h2>{info.subject}</h2>
          <p>{line(info)}</p>
        </div>
        <div className="wm-letter-act">
          <button type="button" className="wm-pill" disabled={busy} onClick={() => send('test')}>{busy ? 'Sending…' : 'Send test to me'}</button>
          {!info.started && <button type="button" className="wm-send" disabled={busy || !tested} title={tested ? '' : 'Send yourself a test first'} onClick={() => send('all')}>Send to everyone</button>}
        </div>
      </div>
      {info.attachments?.length > 0 && (
        <div className="wm-letter-files">
          <b>{info.attachments.length} attached</b>
          <div>
            {info.attachments.map((p) => (
              <a key={p} href={p} target="_blank" rel="noopener noreferrer" title={p.split('/').pop()}><img src={p} alt="" loading="lazy" /><span>{p.split('/').pop().replace(/\.jpg$/i, '').replace(/-/g, ' ')}</span></a>
            ))}
          </div>
        </div>
      )}
      {info.html && <iframe className="wm-letter-frame" title={info.subject} srcDoc={info.html} sandbox="allow-same-origin" onLoad={(e) => { const d = e.currentTarget.contentDocument; if (d) e.currentTarget.style.height = `${d.documentElement.scrollHeight + 4}px` }} />}
    </div>
  )
}
