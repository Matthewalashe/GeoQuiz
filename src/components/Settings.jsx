import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { CheckmarkRegular, ChevronRightRegular, EyeRegular, EyeOffRegular } from '@fluentui/react-icons'
import { supabase, signOut, resetPassword, updatePassword } from '../lib/supabase.js'
import { enablePush, pushState } from '../lib/push.js'
import { toast } from '../lib/share.js'
import ProfileEdit from './ProfileEdit.jsx'
import './settings.css'

const TABS = [['profile', 'Profile'], ['account', 'Account'], ['password', 'Password'], ['notifications', 'Alerts']]
const PW_RULES = [[/.{8,}/, '8 or more characters'], [/[A-Z]/, 'a capital letter'], [/[a-z]/, 'a small letter'], [/[0-9]/, 'a number'], [/[^A-Za-z0-9]/, 'a symbol, like ! or @']]

function Row({ title, sub, onClick, href, tone, children }) {
  const inner = <><span><b>{title}</b>{sub && <small>{sub}</small>}</span>{children || <ChevronRightRegular aria-hidden="true" />}</>
  if (href) return <a className={`st-row ${tone || ''}`} href={href}>{inner}</a>
  return <button type="button" className={`st-row ${tone || ''}`} onClick={onClick}>{inner}</button>
}

function Account({ session, profile }) {
  const navigate = useNavigate()
  const email = session?.user?.email || ''
  const [newEmail, setNewEmail] = useState(null) // null = closed
  const [busy, setBusy] = useState(false)
  async function changeEmail(e) {
    e.preventDefault()
    const next = newEmail.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(next) || next === email) { toast('Enter a new email address'); return }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ email: next })
    setBusy(false)
    if (error) { toast(error.message); return }
    toast('Check both inboxes and tap the links to confirm')
    setNewEmail(null)
  }
  async function out(scope) {
    if (scope === 'global' && !window.confirm('Sign out on every phone and computer?')) return
    try { if (scope === 'global') await supabase.auth.signOut({ scope: 'global' }); else await signOut() } catch { /* already out */ }
    navigate('/')
  }
  const since = profile?.created_at ? new Date(profile.created_at).toLocaleDateString('en-NG', { month: 'long', year: 'numeric' }) : null
  return (
    <div className="st-stack">
      <section>
        <h3>Your account</h3>
        <dl className="st-facts">
          <div><dt>Email</dt><dd>{email}</dd></div>
          {profile?.username && <div><dt>Username</dt><dd>@{profile.username}</dd></div>}
          {since && <div><dt>Joined</dt><dd>{since}</dd></div>}
        </dl>
        {newEmail === null
          ? <div className="st-rows"><Row title="Change email" onClick={() => setNewEmail('')} /></div>
          : (
            <form className="st-form" onSubmit={changeEmail}>
              <label><span>New email</span><input type="email" autoComplete="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} autoFocus /></label>
              <div className="st-btns"><button className="ui-btn ui-btn--primary" disabled={busy}>{busy ? 'Saving…' : 'Change email'}</button><button type="button" className="ui-btn" onClick={() => setNewEmail(null)}>Cancel</button></div>
            </form>
          )}
      </section>
      <section>
        <h3>Sign out</h3>
        <div className="st-rows">
          <Row title="Sign out" sub="On this device" onClick={() => out('local')} />
          <Row title="Sign out everywhere" sub="Every phone and computer" onClick={() => out('global')} />
        </div>
      </section>
      <section>
        <div className="st-rows">
          <Row tone="danger" title="Delete account" sub="We’ll remove your account and data"
            href={`mailto:hello@visitnaija.online?subject=${encodeURIComponent('Delete my Wanda account')}&body=${encodeURIComponent(`Please delete my Wanda account (${email}).`)}`} />
        </div>
        <p className="st-muted"><Link to="/privacy">Privacy policy</Link></p>
      </section>
    </div>
  )
}

function Password({ session }) {
  const [pw, setPw] = useState('')
  const [again, setAgain] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const ok = PW_RULES.every(([re]) => re.test(pw)) && pw === again
  async function save(e) {
    e.preventDefault()
    if (!ok) return
    setBusy(true)
    try { await updatePassword(pw); toast('Password changed'); setPw(''); setAgain('') } catch (err) { toast(err.message || 'That didn’t save. Try again.') }
    setBusy(false)
  }
  async function link() {
    try { await resetPassword(session.user.email); setSent(true) } catch (err) { toast(err.message) }
  }
  return (
    <div className="st-stack">
      <form className="st-form" onSubmit={save}>
        <label><span>New password</span>
          <span className="st-pw"><input type={show ? 'text' : 'password'} autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? <EyeOffRegular /> : <EyeRegular />}</button></span>
        </label>
        {pw && <ul className="st-rules">{PW_RULES.map(([re, label]) => <li key={label} className={re.test(pw) ? 'ok' : ''}><CheckmarkRegular aria-hidden="true" />{label}</li>)}</ul>}
        <label><span>Type it again</span><input type={show ? 'text' : 'password'} autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} /></label>
        {again && pw !== again && <p className="st-err">The two don’t match.</p>}
        <div className="st-btns"><button className="ui-btn ui-btn--primary" disabled={!ok || busy}>{busy ? 'Saving…' : 'Change password'}</button></div>
      </form>
      <section>
        <div className="st-rows">
          {sent ? <p className="st-muted">We’ve emailed a reset link to {session.user.email}.</p> : <Row title="Forgot your password?" sub="Get a reset link by email" onClick={link} />}
        </div>
      </section>
    </div>
  )
}

function Notifications() {
  const [state, setState] = useState(pushState)
  const [busy, setBusy] = useState(false)
  const label = { on: 'On', off: 'Off', denied: 'Blocked', install: 'Add Wanda to your Home Screen first', unsupported: 'Not available on this browser' }[state]
  async function turnOn() { setBusy(true); setState(await enablePush()); setBusy(false) }
  return (
    <div className="st-stack">
      <section>
        <div className="st-rows">
          <Row title="Phone notifications" sub={label} onClick={state === 'off' ? turnOn : undefined}>
            {state === 'off' || state === 'on'
              ? <i className={`st-switch ${state === 'on' ? 'on' : ''}`} aria-hidden="true" />
              : null}
          </Row>
        </div>
        {state === 'off' && !busy && <p className="st-muted">Messages, tickets, likes and replies, even when Wanda is closed.</p>}
        {state === 'on' && <p className="st-muted">To turn them off, use your phone’s settings for this site or app.</p>}
        {state === 'denied' && <p className="st-muted">Allow notifications for visitnaija.online in your browser’s site settings.</p>}
      </section>
    </div>
  )
}

/** Settings, in tabs: profile, account, password and notifications. */
export default function Settings({ session, profile }) {
  const [params, setParams] = useSearchParams()
  const asked = params.get('s')
  const tab = TABS.some(([k]) => k === asked) ? asked : 'profile'
  const go = (k) => { const p = new URLSearchParams(params); p.set('s', k); setParams(p, { replace: true }) }
  return (
    <div className="st">
      <nav className="st-tabs" role="tablist" aria-label="Settings">
        {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>{l}</button>)}
      </nav>
      <div className="st-body">
        {tab === 'profile' && <ProfileEdit embedded />}
        {tab === 'account' && <Account session={session} profile={profile} />}
        {tab === 'password' && <Password session={session} />}
        {tab === 'notifications' && <Notifications />}
      </div>
    </div>
  )
}
