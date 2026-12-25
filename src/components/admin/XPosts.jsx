// CMS → Social: write or approve posts, then send each to Instagram, Facebook and Threads (free, through Meta's APIs)
// and, by hand, to X. Admins only. Drafts live in public.x_posts; /api/send-email (social_post) sends one to the networks
// ticked on it, with its photos, and records what each network returned.
import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase.js'
import './xposts.css'

const NETS = [['instagram', 'Instagram'], ['facebook', 'Facebook'], ['threads', 'Threads']]
const EMPTY = { id: null, text: '', photos: '', note: '', targets: NETS.map(([k]) => k) }
const when = (d) => new Date(d).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const photosOf = (p) => (Array.isArray(p.image_urls) && p.image_urls.length ? p.image_urls : p.image_url ? [p.image_url] : [])
const linesOf = (s) => s.split(/\s+/).map((x) => x.trim()).filter((x) => /^https:\/\//.test(x)).slice(0, 10)
const targetsOf = (p) => (Array.isArray(p.targets) && p.targets.length ? p.targets : NETS.map(([k]) => k))

// back from Facebook, Threads or X: /admin?tab=x&meta=connected (or threads=…, x=…)
function returnMessage() {
  const q = new URLSearchParams(window.location.search)
  for (const [key, name] of [['meta', 'Facebook and Instagram'], ['threads', 'Threads'], ['x', 'X']]) {
    const v = q.get(key)
    if (!v) continue
    if (v === 'connected') return { t: `${name} connected` }
    return { t: v === 'cancelled' ? `Not connected: ${name} was cancelled.` : v === 'expired' ? 'That took too long. Tap Connect again.' : `${name} didn’t connect. Try again.`, bad: true }
  }
  return null
}

export default function XPosts({ session }) {
  const [posts, setPosts] = useState(null)
  const [st, setSt] = useState(null) // { meta: { configured, page, instagram }, threads: { configured, username } }
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState(returnMessage)

  const api = useCallback((body) => fetch('/api/send-email', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` }, body: JSON.stringify(body),
  }).then(async (r) => ({ ok: r.ok, ...(await r.json().catch(() => ({}))) })), [session])

  const load = useCallback(() => supabase.from('x_posts').select('*').order('created_at', { ascending: false }).limit(60)
    .then(({ data, error }) => {
      if (error) { setMsg({ t: 'Run supabase/update-2026-12-25-x-posts.sql, then update-2026-12-25-social-posts.sql.', bad: true }); setPosts([]); return }
      setPosts(data || [])
    }), [])

  useEffect(() => { load(); api({ type: 'social_status' }).then(setSt).catch(() => setSt({})) }, [load, api])

  const live = { instagram: !!st?.meta?.instagram, facebook: !!st?.meta?.page, threads: !!st?.threads?.username }

  async function connect(provider) {
    setBusy(`connect-${provider}`)
    const r = await api({ type: 'social_connect', provider }).catch(() => ({}))
    if (r.url) { window.location.href = r.url; return }
    setBusy(null)
    setMsg({ t: r.error || 'Couldn’t start. Try again.', bad: true })
  }

  const formPhotos = linesOf(form.photos)
  const problem = (text, photos, targets) => {
    if (!targets.length) return 'Tick at least one network.'
    if (!photos.length) return 'Add at least one photo.'
    if (targets.includes('threads') && text.length > 500) return 'Threads takes up to 500 characters.'
    if (text.length > 2200) return 'Up to 2,200 characters.'
    return null
  }

  async function save() {
    const text = form.text.trim()
    if (!text) return
    const why = problem(text, formPhotos, form.targets)
    if (why) { setMsg({ t: why, bad: true }); return }
    setBusy('save')
    const row = { text, image_urls: formPhotos, image_url: formPhotos[0] || null, targets: form.targets, note: form.note.trim() || null, updated_at: new Date().toISOString() }
    const { error } = form.id
      ? await supabase.from('x_posts').update(row).eq('id', form.id)
      : await supabase.from('x_posts').insert({ ...row, created_by: session?.user?.id })
    setBusy(null)
    setMsg(error ? { t: error.message, bad: true } : { t: form.id ? 'Draft saved' : 'Draft added' })
    if (!error) { setForm(EMPTY); load() }
  }

  async function post(p) {
    const targets = targetsOf(p)
    const why = problem(p.text, photosOf(p), targets)
    if (why) { setMsg({ t: `${why} Edit it first.`, bad: true }); return }
    const off = targets.filter((n) => !live[n] && !p.results?.[n]?.id)
    if (off.length) { setMsg({ t: `Connect ${off.join(', ')} first, or untick it.`, bad: true }); return }
    if (!window.confirm(`Post this to ${targets.join(', ')} now?\n\n${p.text}`)) return
    setBusy(p.id)
    const r = await api({ type: 'social_post', id: p.id }).catch(() => ({ ok: false, error: 'No connection' }))
    setBusy(null)
    setMsg(r.ok ? { t: 'Posted' } : { t: r.error || 'Not posted', bad: true })
    load()
  }

  // X, free: the photos save to this device and X opens with the text ready; add the photos there
  function toX(p) {
    for (const url of photosOf(p)) {
      const a = document.createElement('a')
      a.href = url; a.download = url.split('/').pop().split('?')[0] || 'wanda.jpg'
      document.body.appendChild(a); a.click(); a.remove()
    }
    window.open(`https://x.com/intent/post?text=${encodeURIComponent(p.text)}`, '_blank', 'noopener')
  }

  async function remove(p) {
    if (!window.confirm('Delete this draft?')) return
    const { error } = await supabase.from('x_posts').delete().eq('id', p.id)
    if (error) setMsg({ t: error.message, bad: true }); else load()
  }

  const edit = (p) => { setForm({ id: p.id, text: p.text, photos: photosOf(p).join('\n'), note: p.note || '', targets: targetsOf(p) }); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const toggle = (k) => setForm((f) => ({ ...f, targets: f.targets.includes(k) ? f.targets.filter((x) => x !== k) : [...f.targets, k] }))
  const open = (posts || []).filter((p) => p.status !== 'posted')
  const done = (posts || []).filter((p) => p.status === 'posted')
  const n = form.text.trim().length
  const limit = form.targets.includes('threads') ? 500 : 2200

  const Nets = ({ p }) => (
    <div className="xp-nets">
      {targetsOf(p).map((k) => {
        const r = p.results?.[k]
        const label = NETS.find((x) => x[0] === k)?.[1] || k
        return r?.id
          ? <a key={k} className="xp-net ok" href={r.url} target="_blank" rel="noopener noreferrer">{label} ✓</a>
          : <span key={k} className={`xp-net ${r?.error ? 'bad' : ''}`} title={r?.error || ''}>{label}</span>
      })}
    </div>
  )

  return (
    <div className="xp">
      <header className="xp-head"><h2>Social</h2></header>

      <section className="xp-accounts">
        <div className="xp-acct">
          <b>Facebook + Instagram</b>
          <small>{st?.meta?.page ? `${st.meta.page}${st.meta.instagram ? ` · @${st.meta.instagram}` : ' · Instagram not linked'}` : st?.meta?.configured ? 'Not connected' : 'Add META_APP_ID and META_APP_SECRET in Vercel'}</small>
          {st?.meta?.configured && <button type="button" className={`xp-btn ${st.meta.page ? '' : 'xp-btn--dark'}`} disabled={busy === 'connect-meta'} onClick={() => connect('meta')}>{st.meta.page ? 'Reconnect' : 'Connect'}</button>}
        </div>
        <div className="xp-acct">
          <b>Threads</b>
          <small>{st?.threads?.username ? `@${st.threads.username}` : st?.threads?.configured ? 'Not connected' : 'Add THREADS_APP_ID and THREADS_APP_SECRET in Vercel'}</small>
          {st?.threads?.configured && <button type="button" className={`xp-btn ${st.threads.username ? '' : 'xp-btn--dark'}`} disabled={busy === 'connect-threads'} onClick={() => connect('threads')}>{st.threads.username ? 'Reconnect' : 'Connect'}</button>}
        </div>
        <div className="xp-acct">
          <b>X</b>
          <small>By hand, free: Open in X on any draft</small>
        </div>
      </section>
      {msg && <p className={`xp-msg ${msg.bad ? 'bad' : ''}`} role="status">{msg.t}</p>}

      <section className="xp-card xp-compose">
        <textarea value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} rows={4} placeholder="What’s new on Wanda?" maxLength={2200} />
        <textarea className="xp-photos" value={form.photos} onChange={(e) => setForm({ ...form, photos: e.target.value })} rows={2} placeholder="Photo links, one per line (up to 10)" />
        {formPhotos.length > 0 && <div className="xp-strip">{formPhotos.map((u) => <img key={u} src={u} alt="" />)}</div>}
        <div className="xp-row">
          <div className="xp-ticks" role="group" aria-label="Post to">
            {NETS.map(([k, label]) => <button key={k} type="button" className={`xp-tick ${form.targets.includes(k) ? 'on' : ''}`} aria-pressed={form.targets.includes(k)} onClick={() => toggle(k)}>{label}</button>)}
          </div>
          <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Note to self (not posted)" />
        </div>
        <div className="xp-foot">
          <span className={`xp-count ${n > limit ? 'over' : ''}`}>{n} / {limit}</span>
          {form.id && <button type="button" className="xp-btn" onClick={() => setForm(EMPTY)}>Cancel</button>}
          <button type="button" className="xp-btn xp-btn--dark" disabled={!n || n > limit || busy === 'save'} onClick={save}>{form.id ? 'Save draft' : 'Add draft'}</button>
        </div>
      </section>

      <h3 className="xp-h">Drafts</h3>
      {posts === null ? <p className="xp-empty">Loading…</p> : open.length === 0 ? <p className="xp-empty">No drafts.</p> : open.map((p) => {
        const pics = photosOf(p)
        return (
          <article key={p.id} className="xp-card">
            {p.note && <small className="xp-note">{p.note}</small>}
            <p className="xp-text">{p.text}</p>
            {pics.length > 0 ? <div className="xp-strip">{pics.map((u) => <img key={u} src={u} alt="" loading="lazy" />)}</div> : <p className="xp-msg bad">Add a photo before posting.</p>}
            <Nets p={p} />
            {p.status === 'failed' && p.error && <p className="xp-msg bad">Didn’t post: {p.error}</p>}
            {p.status === 'sending' && <p className="xp-msg">Posting…</p>}
            <div className="xp-foot">
              <span className="xp-count">{p.text.length} characters · {pics.length} photo{pics.length === 1 ? '' : 's'}</span>
              {p.status !== 'sending' && <>
                <button type="button" className="xp-btn" onClick={() => remove(p)}>Delete</button>
                <button type="button" className="xp-btn" onClick={() => edit(p)}>Edit</button>
                <button type="button" className="xp-btn" onClick={() => toX(p)}>Open in X</button>
                <button type="button" className="xp-btn xp-btn--gold" disabled={busy === p.id} onClick={() => post(p)}>{busy === p.id ? 'Posting…' : p.status === 'failed' ? 'Try again' : 'Post'}</button>
              </>}
            </div>
          </article>
        )
      })}

      {done.length > 0 && <>
        <h3 className="xp-h">Posted</h3>
        {done.map((p) => (
          <article key={p.id} className="xp-card xp-card--done">
            <p className="xp-text">{p.text}</p>
            <Nets p={p} />
            <div className="xp-foot">
              <span className="xp-count">{p.posted_at ? when(p.posted_at) : ''}</span>
              <button type="button" className="xp-btn" onClick={() => toX(p)}>Open in X</button>
            </div>
          </article>
        ))}
      </>}
    </div>
  )
}
