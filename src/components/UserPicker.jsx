import { useEffect, useId, useRef, useState } from 'react'
import { SearchRegular } from '@fluentui/react-icons'
import { searchUsers, suggestedUsers } from '../lib/messaging.js'
import { img } from '../lib/imageOptimizer.js'
import './userPicker.css'

function Face({ user }) {
  const name = user.full_name || user.username || '?'
  return <span className="up-face">{/^(https?:)?\//.test(user.avatar_url || '') ? <img src={img(user.avatar_url, 80)} alt="" loading="lazy" /> : name.charAt(0).toUpperCase()}</span>
}

/**
 * Find anyone on Wanda, like X: people appear from the first letter, and before you type.
 * Results float under the box, or stay in the page with `inline` (for sheets).
 */
export default function UserPicker({ me = null, onPick, placeholder = 'Search by name or @username', exclude = [], needUsername = false, inline = false, autoFocus = false, label = 'Search people' }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState(null)
  const [open, setOpen] = useState(inline)
  const [active, setActive] = useState(0)
  const box = useRef(null)
  const listId = useId()

  const excluded = exclude.join(',')
  useEffect(() => {
    if (!open) return
    let live = true
    const skip = new Set(excluded ? excluded.split(',') : [])
    const clean = (rows) => rows.filter((u) => !skip.has(u.id) && (!needUsername || u.username))
    const t = setTimeout(() => {
      (q.trim().replace(/^@/, '') ? searchUsers(q, me) : suggestedUsers(me)).then((r) => { if (live) { setResults(clean(r)); setActive(0) } })
    }, q ? 160 : 0)
    return () => { live = false; clearTimeout(t) }
  }, [q, open, me, excluded, needUsername])

  useEffect(() => {
    if (inline || !open) return
    const away = (e) => { if (!box.current?.contains(e.target)) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [inline, open])

  function pick(u) {
    onPick?.(u)
    setQ('')
    if (!inline) setOpen(false)
  }

  function keys(e) {
    const n = results?.length || 0
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); if (n) setActive((a) => (a + 1) % n) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (n) setActive((a) => (a - 1 + n) % n) }
    else if (e.key === 'Enter') { e.preventDefault(); if (open && results?.[active]) pick(results[active]) }
    else if (e.key === 'Escape' && !inline) setOpen(false)
  }

  const typed = q.trim().replace(/^@/, '')
  return (
    <div className={`up ${inline ? 'up--inline' : ''}`} ref={box}>
      <label className="up-box">
        <SearchRegular aria-hidden="true" />
        <input type="text" role="combobox" aria-label={label} aria-expanded={open} aria-controls={listId} aria-autocomplete="list" autoComplete="off" autoCapitalize="none" spellCheck="false"
          autoFocus={autoFocus} placeholder={placeholder} value={q} maxLength={40}
          onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true) }} onKeyDown={keys} />
      </label>
      {open && (
        <div className="up-list" id={listId} role="listbox" aria-label="People">
          {!typed && results?.length > 0 && <p className="upk-head">Suggested</p>}
          {results?.map((u, i) => (
            <button key={u.id} type="button" role="option" aria-selected={i === active} className={i === active ? 'on' : ''} onMouseEnter={() => setActive(i)} onClick={() => pick(u)}>
              <Face user={u} />
              <span><b>{u.full_name || u.username}</b>{u.username && <small>@{u.username}</small>}</span>
            </button>
          ))}
          {results !== null && !results.length && <p className="up-none">{typed ? `No one found for “${typed}”.` : 'Type a name or username.'}</p>}
        </div>
      )}
    </div>
  )
}
