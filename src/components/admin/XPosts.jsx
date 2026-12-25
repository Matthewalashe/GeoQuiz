// CMS → X: write or approve posts for Wanda's X account, then send them. Admins only.
// Drafts live in public.x_posts; /api/send-email (x_post) sends one, with its photo, and records the result.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import './xposts.css'

// X counts every link as 23 characters, and most emoji as 2
const URL_RE = /https?:\/\/\S+/g
const xLength = (t) => {
  const links = (t.match(URL_RE) || []).length
  const rest = t.replace(URL_RE, '')
  return links * 23 + [...rest].reduce((n, ch) => n + (ch.codePointAt(0) > 0x2fff ? 2 : 1), 0)
}

const EMPTY = { id: null, text: '', image_url: '', note: '' }
const when = (d) => new Date(d).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export default function XPosts({ session }) {
  const [posts, setPosts] = useState(null)
  const [x, setX] = useState(null) // { configured, connected, username }
  const ready = !!x?.ready
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(null)
  // back from X's consent page: /admin?tab=x&x=connected (or cancelled, expired, failed)
  const [msg, setMsg] = useState(() => ({
    connected: { t: 'X connected' }, cancelled: { t: 'Not connected: X was cancelled.', bad: true },
    expired: { t: 'That took too long. Tap Connect X again.', bad: true }, failed: { t: 'X didn’t connect. Try again.', bad: true },
  })[new URLSearchParams(window.location.search).get('x')] || null)

  const api = useCallback((body) => fetch('/api/send-email', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify(body),
  }).then(async (r) => ({ ok: r.ok, ...(await r.json().catch(() => ({}))) })), [session])

  const load = useCallback(() => supabase.from('x_posts').select('*').order('created_at', { ascending: false }).limit(60)
    .then(({ data, error }) => {
      if (error) { setMsg({ t: 'Run supabase/update-2026-12-25-x-posts.sql to switch this on.', bad: true }); setPosts([]); return }
      setPosts(data || [])
    }), [])

  useEffect(() => { load(); api({ type: 'x_status' }).then(setX).catch(() => setX({})) }, [load, api])

  async function connect() {
    setBusy('connect')
    const r = await api({ type: 'x_connect' }).catch(() => ({}))
    if (r.url) { window.location.href = r.url; return }
    setBusy(null)
    setMsg({ t: r.error || 'Couldn’t start. Try again.', bad: true })
  }

  const n = xLength(form.text)
  async function save() {
    if (!form.text.trim()) return
    if (n > 280) { setMsg({ t: 'Too long for X. Cut it to 280.', bad: true }); return }
    setBusy('save')
    const row = { text: form.text.trim(), image_url: form.image_url.trim() || null, note: form.note.trim() || null, updated_at: new Date().toISOString() }
    const { error } = form.id
      ? await supabase.from('x_posts').update(row).eq('id', form.id)
      : await supabase.from('x_posts').insert({ ...row, created_by: session?.user?.id })
    setBusy(null)
    setMsg(error ? { t: error.message, bad: true } : { t: form.id ? 'Draft saved' : 'Draft added' })
    if (!error) { setForm(EMPTY); load() }
  }

  async function post(p) {
    if (xLength(p.text) > 280) { setMsg({ t: 'Too long for X. Edit it first.', bad: true }); return }
    if (!window.confirm(`Post this to Wanda’s X now?\n\n${p.text}`)) return
    setBusy(p.id)
    const r = await api({ type: 'x_post', id: p.id }).catch(() => ({ ok: false, error: 'No connection' }))
    setBusy(null)
    setMsg(r.ok ? { t: 'Posted to X' } : { t: r.error || 'Not posted', bad: true })
    load()
  }

  // free route: the photo saves to this device, the text opens in X ready to post; add the photo there
  function byHand(p) {
    if (p.image_url) {
      const a = document.createElement('a')
      a.href = p.image_url; a.download = p.image_url.split('/').pop().split('?')[0] || 'wanda.jpg'
      document.body.appendChild(a); a.click(); a.remove()
    }
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(p.text)}`, '_blank', 'noopener')
  }

  async function remove(p) {
    if (!window.confirm('Delete this draft?')) return
    const { error } = await supabase.from('x_posts').delete().eq('id', p.id)
    if (error) setMsg({ t: error.message, bad: true }); else load()
  }

  const open = (posts || []).filter((p) => p.status !== 'posted')
  const done = (posts || []).filter((p) => p.status === 'posted')

  return (
    <div className="xp">
      <header className="xp-head">
        <h2>X</h2>
        {x && !x.configured && <span className="xp-flag">Add the X keys in Vercel to post</span>}
        {x?.connected && <span className="xp-flag xp-flag--ok">Connected{x.username ? ` as @${x.username}` : ''}</span>}
        {x?.configured && (
          <button type="button" className={`xp-btn ${x.connected ? '' : 'xp-btn--dark'} xp-connect`} disabled={busy === 'connect'} onClick={connect}>
            {x.connected ? 'Reconnect' : 'Connect X'}
          </button>
        )}
      </header>
      {msg && <p className={`xp-msg ${msg.bad ? 'bad' : ''}`} role="status">{msg.t}</p>}

      <section className="xp-card xp-compose">
        <textarea value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} rows={4} placeholder="What’s new on Wanda?" maxLength={1000} />
        <div className="xp-row">
          <input value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="Photo link (optional)" />
          <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Note to self (not posted)" />
        </div>
        {form.image_url && /^https:\/\//.test(form.image_url) && <img className="xp-pic" src={form.image_url} alt="" />}
        <div className="xp-foot">
          <span className={`xp-count ${n > 280 ? 'over' : ''}`}>{n} / 280</span>
          {form.id && <button type="button" className="xp-btn" onClick={() => setForm(EMPTY)}>Cancel</button>}
          <button type="button" className="xp-btn xp-btn--dark" disabled={!form.text.trim() || n > 280 || busy === 'save'} onClick={save}>{form.id ? 'Save draft' : 'Add draft'}</button>
        </div>
      </section>

      <h3 className="xp-h">Drafts</h3>
      {posts === null ? <p className="xp-empty">Loading…</p> : open.length === 0 ? <p className="xp-empty">No drafts.</p> : open.map((p) => (
        <article key={p.id} className="xp-card">
          {p.note && <small className="xp-note">{p.note}</small>}
          <p className="xp-text">{p.text}</p>
          {p.image_url && <img className="xp-pic" src={p.image_url} alt="" loading="lazy" />}
          {p.status === 'failed' && <p className="xp-msg bad">Didn’t post: {p.error}</p>}
          {p.status === 'sending' && <p className="xp-msg">Posting…</p>}
          <div className="xp-foot">
            <span className={`xp-count ${xLength(p.text) > 280 ? 'over' : ''}`}>{xLength(p.text)} / 280</span>
            {p.status !== 'sending' && <>
              <button type="button" className="xp-btn" onClick={() => remove(p)}>Delete</button>
              <button type="button" className="xp-btn" onClick={() => { setForm({ id: p.id, text: p.text, image_url: p.image_url || '', note: p.note || '' }); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Edit</button>
              {ready
                ? <button type="button" className="xp-btn xp-btn--gold" disabled={busy === p.id} onClick={() => post(p)}>{busy === p.id ? 'Posting…' : p.status === 'failed' ? 'Try again' : 'Post to X'}</button>
                : <button type="button" className="xp-btn xp-btn--gold" onClick={() => byHand(p)}>Open in X</button>}
            </>}
          </div>
        </article>
      ))}

      {done.length > 0 && <>
        <h3 className="xp-h">Posted</h3>
        {done.map((p) => (
          <article key={p.id} className="xp-card xp-card--done">
            <p className="xp-text">{p.text}</p>
            <div className="xp-foot">
              <span className="xp-count">{when(p.posted_at)}</span>
              {p.tweet_id && <a className="xp-btn" href={`https://x.com/i/web/status/${p.tweet_id}`} target="_blank" rel="noopener noreferrer">View on X</a>}
            </div>
          </article>
        ))}
      </>}
    </div>
  )
}
