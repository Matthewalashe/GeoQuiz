import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import WandaLogo from '../WandaLogo.jsx'
import './ui.css'

/** Page title row: title, optional subtitle, and actions on the right. */
export function PageHeader({ title, subtitle, actions, eyebrow }) {
  return (
    <header className="ui-page-head">
      <div>
        {eyebrow && <div className="ui-eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="ui-page-actions">{actions}</div>}
    </header>
  )
}

/** Friendly empty or zero state with an optional action. */
/** Keeps a page out of search results while it shows (a missing event or place is a real "not found", not a soft 404). */
export function NoIndex() {
  useEffect(() => {
    let el = document.querySelector('meta[name="robots"]')
    if (!el) { el = document.createElement('meta'); el.setAttribute('name', 'robots'); document.head.appendChild(el) }
    const had = el.getAttribute('content')
    el.setAttribute('content', 'noindex')
    return () => { if (had) el.setAttribute('content', had); else el.remove() }
  }, [])
  return null
}

export function EmptyState({ icon, title, children, action, mark = false, noIndex = false }) {
  return (
    <div className="ui-empty">
      {noIndex && <NoIndex />}
      {mark ? <WandaLogo size={56} wordmark={false} animate={false} label="" className="ui-empty-mark" /> : icon && <div className="ui-empty-icon">{icon}</div>}
      <h2>{title}</h2>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

/** Shown in place of a page that needs an account. */
export function SignInPrompt({ title = 'Sign in to continue', children, redirect }) {
  const to = `/auth${redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''}`
  return (
    <EmptyState mark title={title} action={<div className="ui-row"><Link className="ui-btn ui-btn--primary" to={to}>Sign in</Link><Link className="ui-btn" to={`${to}${redirect ? '&' : '?'}mode=signup`}>Create account</Link></div>}>
      {children}
    </EmptyState>
  )
}

/** Pill tabs, e.g. <Segmented value={tab} onChange={setTab} options={[['all', 'All'], ['mine', 'Mine']]} /> */
export function Segmented({ value, onChange, options, label }) {
  return (
    <div className="ui-seg" role="tablist" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={v} role="tab" aria-selected={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  )
}

/** Shows short messages sent with toast() from lib/share.js. Mounted once in App. */
export function Toaster() {
  const [msg, setMsg] = useState(null)
  useEffect(() => {
    let t
    const on = (e) => { setMsg(e.detail?.message); clearTimeout(t); t = setTimeout(() => setMsg(null), 2600) }
    window.addEventListener('wanda:toast', on)
    return () => { window.removeEventListener('wanda:toast', on); clearTimeout(t) }
  }, [])
  return msg ? <div className="ui-toast" role="status">{msg}</div> : null
}
