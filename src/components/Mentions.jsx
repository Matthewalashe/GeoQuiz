import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import './mentions.css'

// @handles: 3 to 20 letters, numbers, dots or underscores (the same rule as usernames)
const TOKEN = /(^|[\s(])@([A-Za-z0-9_.]{1,20})$/
const SPLIT = /(https?:\/\/[^\s]+|@[A-Za-z0-9_.]{3,20})/g

/** Text with web links and @mentions made tappable. */
export function RichText({ text }) {
  const parts = String(text || '').split(SPLIT)
  const out = []
  parts.forEach((p, i) => {
    if (i % 2 === 0) { if (p) out.push(p); return }
    if (p.startsWith('@')) {
      const prev = parts[i - 1] || ''
      // an email address (name@site.com) is not a mention
      if (/[A-Za-z0-9_.]$/.test(prev)) { out.push(p); return }
      const handle = p.slice(1).replace(/\.+$/, '')
      const tail = p.slice(1 + handle.length)
      if (handle.length < 3) { out.push(p); return }
      out.push(<Link key={i} className="mention" to={`/u/${handle}`} onClick={(e) => e.stopPropagation()}>@{handle}</Link>)
      if (tail) out.push(tail)
      return
    }
    out.push(<a key={i} href={p} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>{p.replace(/^https?:\/\//, '').slice(0, 48)}{p.length > 56 ? '…' : ''}</a>)
  })
  return out
}

/**
 * People to tag while you type "@na…" in a text box. Tap one and their @username goes in.
 * `place` puts the list under the box (composer) or above it (the comment bar at the bottom).
 */
export function MentionSuggest({ inputRef, onPick, place = 'below' }) {
  const [q, setQ] = useState('')
  const [res, setRes] = useState({ q: '', list: [] })
  // follow the caret: what's typed right before it, if it's an @handle in progress
  useEffect(() => {
    const el = inputRef.current
    if (!el) return undefined
    const read = () => {
      const m = document.activeElement === el ? el.value.slice(0, el.selectionStart ?? el.value.length).match(TOKEN) : null
      setQ(m ? m[2] : '')
    }
    const off = () => setTimeout(read, 150)
    const evs = ['input', 'keyup', 'click', 'focus']
    evs.forEach((e) => el.addEventListener(e, read)); el.addEventListener('blur', off)
    return () => { evs.forEach((e) => el.removeEventListener(e, read)); el.removeEventListener('blur', off) }
  }, [inputRef])
  useEffect(() => {
    if (!q || !supabase) return undefined
    let live = true
    const t = setTimeout(() => {
      supabase.from('profiles').select('id, username, full_name, avatar_url').ilike('username', `${q.replace(/[%_]/g, (c) => `\\${c}`)}%`).not('username', 'is', null).limit(6)
        .then(({ data }) => { if (live) setRes({ q, list: data || [] }) }, () => { if (live) setRes({ q, list: [] }) })
    }, 140)
    return () => { live = false; clearTimeout(t) }
  }, [q])
  const list = q && res.q === q ? res.list : []
  if (!list.length) return null
  const pick = (u) => {
    const el = inputRef.current; if (!el) return
    const value = el.value, caret = el.selectionStart ?? value.length
    const before = value.slice(0, caret).replace(/@[A-Za-z0-9_.]*$/, `@${u.username} `)
    const next = before + value.slice(caret).replace(/^[A-Za-z0-9_.]*\s?/, '')
    onPick(next)
    setQ('')
    requestAnimationFrame(() => { const t = inputRef.current; if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(before.length, before.length) } })
  }
  return (
    <ul className={`mn-list mn-${place}`} role="listbox" aria-label="People to tag">
      {list.map((u) => (
        <li key={u.id} role="option" aria-selected="false">
          <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(u)}>
            <span className="mn-av">{isImageUrl(u.avatar_url) ? <img src={img(u.avatar_url, 80)} alt="" /> : (u.full_name || u.username).charAt(0).toUpperCase()}</span>
            <span className="mn-who"><b>{u.full_name || u.username}</b><small>@{u.username}</small></span>
          </button>
        </li>
      ))}
    </ul>
  )
}

/** /u/:username opens that person's profile. */
export function UserByHandle() {
  const { username } = useParams()
  const navigate = useNavigate()
  const [missing, setMissing] = useState(!supabase)
  useEffect(() => {
    if (!supabase) return
    supabase.from('profiles').select('id').ilike('username', String(username || '').replace(/[%_]/g, (c) => `\\${c}`)).limit(1)
      .then(({ data }) => { if (data?.[0]) navigate(`/profile/${data[0].id}`, { replace: true }); else setMissing(true) }, () => setMissing(true))
  }, [username, navigate])
  return missing
    ? <div className="mn-missing"><h1>@{username}</h1><p>There’s no one on Wanda with that username.</p><Link to="/updates" className="ui-btn">Back to Updates</Link></div>
    : <div className="mn-missing" aria-busy="true" />
}
