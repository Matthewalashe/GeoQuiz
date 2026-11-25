import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  PeopleTeamRegular, LocationRegular, CalendarLtrRegular, ShareRegular, SendRegular, TicketDiagonalRegular,
  EditRegular, DismissRegular, HandWaveRegular, ChevronRightRegular, GlobeRegular, LockClosedRegular,
  CheckmarkRegular, AddRegular, NoteRegular, SparkleRegular, ImageRegular,
} from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { img } from '../lib/imageOptimizer.js'
import { toast, shareLink, copyText } from '../lib/share.js'
import { WhatsAppIcon } from './PlaceParts.jsx'
import { EmptyState } from './ui/index.jsx'
import {
  createLinkup, getLinkup, joinLinkup, leaveLinkup, setMyLinkup, editLinkup, linkupChat, postLinkupChat,
  publicLinkups, myLinkups, linkupUrl, whenLabel, inviteText, linkupNote,
} from '../lib/linkups.js'
import { faceColour, faceInk } from '../lib/faceColour.js'
import './linkup.css'

const REASONS = { sign_in: 'Sign in to link up', too_many: 'You have 20 open link-ups. Close one first.', not_found: 'We couldn’t find that', closed: 'This link-up is closed', full: 'This link-up is full', slow_down: 'Slow down a little', not_allowed: 'Only the host can change this' }
const fail = (d) => toast(REASONS[d?.reason] || 'That didn’t work. Try again.')

function useMe() {
  const [me, setMe] = useState(supabase ? undefined : null)
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setMe(data?.session?.user?.id || null))
  }, [])
  return me
}

function Face({ src, name, size = 40 }) {
  return (
    <span className="lu-face" style={{ width: size, height: size, fontSize: size * 0.4, ...(src ? {} : { background: faceColour(name), color: faceInk(name) }) }}>
      {src && /^(https?:)?\//.test(src) ? <img src={img(src, 96)} alt="" loading="lazy" /> : (name || '?').charAt(0).toUpperCase()}
    </span>
  )
}

const toLocalInput = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const z = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`
}

/** Make or edit a link-up: a name, where and when to meet, a note, and who can find it. */
function LinkUpSheet({ title, initial, onClose, onSave, saveLabel }) {
  const [f, setF] = useState(() => ({ title: initial?.title || '', meet_point: initial?.meet_point || '', meet_at: toLocalInput(initial?.meet_at), note: initial?.note || '', is_public: !!initial?.is_public }))
  const [busy, setBusy] = useState(false)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }))
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try { await onSave({ ...f, meet_at: f.meet_at ? new Date(f.meet_at).toISOString() : '' }) } finally { setBusy(false) }
  }
  return (
    <div className="lu-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <form className="lu-sheet-panel" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="lu-sheet-head"><h2>{title}</h2><button type="button" className="lu-x" aria-label="Close" onClick={onClose}><DismissRegular /></button></div>
        <label className="lu-field"><span>Name it</span><input maxLength={80} value={f.title} placeholder={initial?.placeholder || 'Our link-up'} onChange={(e) => set('title', e.target.value)} /></label>
        <label className="lu-field"><span>Where to meet</span><input maxLength={140} value={f.meet_point} placeholder="e.g. By the main gate, or at mine first" onChange={(e) => set('meet_point', e.target.value)} /></label>
        <label className="lu-field"><span>When to meet</span><input type="datetime-local" value={f.meet_at} onChange={(e) => set('meet_at', e.target.value)} /></label>
        <label className="lu-field"><span>Note for the group</span><textarea rows={3} maxLength={500} value={f.note} placeholder="Dress code, who’s driving, what to bring" onChange={(e) => set('note', e.target.value)} /></label>
        <div className="lu-who" role="radiogroup" aria-label="Who can find it">
          <button type="button" role="radio" aria-checked={!f.is_public} className={!f.is_public ? 'on' : ''} onClick={() => set('is_public', false)}><LockClosedRegular /><b>Invite only</b><small>People with the link</small></button>
          <button type="button" role="radio" aria-checked={f.is_public} className={f.is_public ? 'on' : ''} onClick={() => set('is_public', true)}><GlobeRegular /><b>Open crew</b><small>Anyone on Wanda can join</small></button>
        </div>
        <button className="lu-btn lu-btn--dark" disabled={busy}>{busy ? 'Saving…' : saveLabel}</button>
      </form>
    </div>
  )
}

function LinkUpCard({ l, onJoin }) {
  const n = l.members.length
  return (
    <Link to={`/linkup/${l.code}`} className="lu-card">
      <span className="lu-card-faces">{l.members.slice(0, 4).map((m) => <Face key={m.id} src={m.avatar} name={m.name} size={30} />)}</span>
      <span className="lu-card-text">
        <b>{l.title}</b>
        <small>{n} {n === 1 ? 'person' : 'people'}{l.meet_at ? ` · ${whenLabel(l.meet_at)}` : ''}{l.meet_point ? ` · ${l.meet_point}` : ''}</small>
      </span>
      {onJoin && !l.is_member ? <button type="button" className="lu-chip" onClick={(e) => { e.preventDefault(); onJoin(l) }}>Join</button> : <ChevronRightRegular className="lu-card-go" aria-hidden="true" />}
    </Link>
  )
}

/**
 * On an event, place or experience page: start a link-up, see yours, and join an open crew.
 * kind: 'event' | 'place' | 'experience'; target: the slug (events, experiences) or id (places).
 */
export function LinkUpPanel({ kind, target, name }) {
  const me = useMe()
  const navigate = useNavigate()
  const [mine, setMine] = useState([])
  const [open, setOpen] = useState([])
  const [making, setMaking] = useState(false)
  const load = useCallback(() => {
    publicLinkups(kind, target).then((r) => setOpen(r || [])).catch(() => setOpen([]))
    if (me) myLinkups(kind, target).then((r) => setMine(r || [])).catch(() => setMine([]))
  }, [kind, target, me])
  useEffect(() => { if (me !== undefined) load() }, [load, me])

  const here = `${window.location.pathname}${window.location.search}`
  function start() {
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(here)}`); return }
    setMaking(true)
  }
  async function save(f) {
    const r = await createLinkup({ kind, ref: String(target), ...f })
    if (!r?.success) { fail(r); return }
    navigate(`/linkup/${r.code}?new=1`)
  }
  async function join(l) {
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(`/linkup/${l.code}`)}`); return }
    const r = await joinLinkup(l.code)
    if (!r?.success) { fail(r); return }
    navigate(`/linkup/${l.code}`)
  }
  const crews = open.filter((l) => !mine.some((m) => m.code === l.code))
  const people = crews.reduce((n, l) => n + l.members.length, 0)
  return (
    <section className="lu-panel">
      <div className="lu-panel-hero">
        <span className="lu-bubbles" aria-hidden="true"><i>A</i><i>T</i><i>K</i><i><PeopleTeamRegular /></i></span>
        <small className="lu-panel-eyebrow"><SparkleRegular /> Link up</small>
        <h2>Don’t go alone.</h2>
        <p>Bring your people. Share one link, see who’s in and who has tickets, plan where to meet and keep the chat in one place.</p>
        <div className="lu-panel-cta">
          <button type="button" className="lu-btn lu-btn--gold" onClick={start}><PeopleTeamRegular /> Start a link-up</button>
          {people > 0 && <span className="lu-panel-count"><b>{people}</b> {people === 1 ? 'person is' : 'people are'} in open crews</span>}
        </div>
      </div>
      {mine.length > 0 && <div className="lu-list"><small className="lu-label">Your link-ups</small>{mine.map((l) => <LinkUpCard key={l.code} l={l} />)}</div>}
      {crews.length > 0 && (
        <div className="lu-list">
          <small className="lu-label">Open crews you can join</small>
          <div className="lu-crews">
            {crews.map((l) => (
              <Link key={l.code} to={`/linkup/${l.code}`} className="lu-crew">
                <span className="lu-card-faces">{l.members.slice(0, 4).map((m) => <Face key={m.id} src={m.avatar} name={m.name} size={32} />)}</span>
                <b>{l.title}</b>
                <small>{l.members.length} in{l.meet_at ? ` · ${whenLabel(l.meet_at)}` : ''}</small>
                <button type="button" className="lu-chip" onClick={(e) => { e.preventDefault(); join(l) }}>Join</button>
              </Link>
            ))}
          </div>
        </div>
      )}
      {making && <LinkUpSheet title="Start a link-up" initial={{ placeholder: `Going to ${name}` }} saveLabel="Create link-up" onClose={() => setMaking(false)} onSave={save} />}
    </section>
  )
}

/** Shared notes: a short checklist the group keeps together. */
function Notes({ code, notes, onChange }) {
  const [text, setText] = useState('')
  async function act(action, extra) {
    const r = await linkupNote(code, action, extra).catch(() => null)
    if (!r?.success) { fail(r); return false }
    onChange()
    return true
  }
  async function add(e) {
    e.preventDefault()
    const b = text.trim()
    if (!b) return
    setText('')
    if (!(await act('add', { body: b }))) setText(b)
  }
  return (
    <section className="lu-sec lu-notes">
      <h2><NoteRegular /> Notes <small>{notes.filter((n) => !n.done).length || ''}</small></h2>
      {notes.length === 0 && <p className="lu-empty-note">Who’s driving, what to wear, who’s bringing what. Add it here and tick it off together.</p>}
      <ul>
        {notes.map((n) => (
          <li key={n.id} className={n.done ? 'done' : ''}>
            <button type="button" className="lu-tick" aria-label={n.done ? 'Mark as not done' : 'Mark as done'} onClick={() => act('toggle', { id: n.id })}>{n.done && <CheckmarkRegular />}</button>
            <span><b>{n.body}</b><small>{n.name}</small></span>
            {n.mine && <button type="button" className="lu-note-x" aria-label="Remove note" onClick={() => act('delete', { id: n.id })}><DismissRegular /></button>}
          </li>
        ))}
      </ul>
      <form className="lu-send" onSubmit={add}>
        <input value={text} maxLength={200} placeholder="Add a note for the group" onChange={(e) => setText(e.target.value)} />
        <button aria-label="Add note" disabled={!text.trim()}><AddRegular /></button>
      </form>
    </section>
  )
}

const TICKETS = [['have', 'Got my ticket'], ['need', 'Need one'], ['none', 'Not yet']]
const TICKET_TAG = { have: 'Has a ticket', need: 'Needs a ticket' }

function Chat({ code, me }) {
  const [msgs, setMsgs] = useState([])
  const [text, setText] = useState('')
  const last = useRef(0)
  const box = useRef(null)
  const pull = useCallback(async () => {
    try {
      const r = await linkupChat(code, last.current)
      if (r?.length) {
        last.current = r[r.length - 1].id
        setMsgs((m) => [...m, ...r])
        requestAnimationFrame(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight })
      }
    } catch { /* offline: try again on the next tick */ }
  }, [code])
  useEffect(() => {
    pull()
    const t = setInterval(() => { if (document.visibilityState === 'visible') pull() }, 5000)
    return () => clearInterval(t)
  }, [pull])
  async function send(e) {
    e.preventDefault()
    const b = text.trim()
    if (!b) return
    setText('')
    const r = await postLinkupChat(code, b).catch(() => null)
    if (!r?.success) { fail(r); setText(b); return }
    pull()
  }
  return (
    <section className="lu-sec">
      <h2>Group chat</h2>
      <div className="lu-chat" ref={box}>
        {msgs.length === 0 && <p className="lu-empty">Say hello. Plan rides, outfits and where to meet.</p>}
        {msgs.map((m) => (
          <div key={m.id} className={`lu-msg ${m.user_id === me ? 'me' : ''}`}>
            {m.user_id !== me && <Face src={m.avatar} name={m.name} size={28} />}
            <span>{m.user_id !== me && <small>{m.name}</small>}<p>{m.body}</p></span>
          </div>
        ))}
      </div>
      <form className="lu-send" onSubmit={send}>
        <input value={text} maxLength={1000} placeholder="Message the group" onChange={(e) => setText(e.target.value)} />
        <button aria-label="Send" disabled={!text.trim()}><SendRegular /></button>
      </form>
    </section>
  )
}

/** /linkup/:code: the plan, who's in, tickets, "I'm here", the invite and the group chat. */
export default function LinkUpPage() {
  const { code } = useParams()
  const navigate = useNavigate()
  const me = useMe()
  const [l, setL] = useState(undefined)
  const [editing, setEditing] = useState(false)
  const [now] = useState(() => Date.now())
  const load = useCallback(() => getLinkup(code).then((r) => setL(r || null)).catch(() => setL(null)), [code])
  useEffect(() => { if (me !== undefined) load() }, [load, me])

  if (l === undefined) return <div className="lu-page"><div className="lu-hero lu-skel" /></div>
  if (!l || l.status === 'cancelled') {
    return <EmptyState icon={<PeopleTeamRegular />} title={l ? 'This link-up was called off' : 'This link-up isn’t here'} action={<Link className="ui-btn ui-btn--primary" to={l?.target?.path || '/pass'}>{l ? `Go to ${l.target.title}` : 'Find events'}</Link>}>{l ? 'The host called it off. You can still go, or start your own.' : 'The link may be wrong, or the host removed it.'}</EmptyState>
  }

  const url = linkupUrl(l.code)
  const mine = l.members.find((m) => m.id === me)
  const day = l.meet_at || l.target.when
  const onTheDay = !day || Math.abs(new Date(day) - now) < 18 * 3600e3
  const haveTickets = l.members.filter((m) => m.ticket === 'have').length

  async function join() {
    if (!me) { navigate(`/auth?redirect=${encodeURIComponent(`/linkup/${l.code}`)}`); return }
    const r = await joinLinkup(l.code)
    if (!r?.success) { fail(r); return }
    toast('You’re in')
    load()
  }
  async function mark(patch) {
    const r = await setMyLinkup(l.code, patch)
    if (!r?.success) { fail(r); return }
    load()
  }
  async function leave() {
    if (!window.confirm(l.is_host ? 'Call off this link-up for everyone?' : 'Leave this link-up?')) return
    const r = await leaveLinkup(l.code)
    if (!r?.success) { fail(r); return }
    navigate(l.target.path)
  }
  async function save(f) {
    const r = await editLinkup(l.code, f)
    if (!r?.success) { fail(r); return }
    setEditing(false)
    load()
  }
  const wa = `https://wa.me/?text=${encodeURIComponent(`${inviteText(l)} ${url}`)}`

  return (
    <div className="lu-page">
      <header className="lu-hero">
        {l.target.image ? <img src={img(l.target.image, 960)} alt="" /> : <span className="lu-hero-blank" />}
        <span className="lu-hero-text">
          <small>{l.is_public ? 'Open crew' : 'Link-up'} · hosted by {l.host?.name}</small>
          <h1>{l.title}</h1>
          <Link to={l.target.path} className="lu-target">{l.target.title}{l.target.when ? ` · ${whenLabel(l.target.when)}` : ''} <ChevronRightRegular /></Link>
        </span>
      </header>

      <div className="lu-body">
        {!l.is_member ? (
          <div className="lu-join">
            <span className="lu-stack">{l.members.slice(0, 5).map((m) => <Face key={m.id} src={m.avatar} name={m.name} size={34} />)}</span>
            <p><b>{l.host?.name}</b> {l.members.length > 1 ? `and ${l.members.length - 1} ${l.members.length === 2 ? 'other' : 'others'} are` : 'is'} linking up. Join them.</p>
            <button type="button" className="lu-btn lu-btn--gold" onClick={join} disabled={l.status !== 'open'}>{l.status === 'open' ? 'Join the link-up' : 'Closed'}</button>
          </div>
        ) : (
          <div className="lu-invite">
            <a className="lu-btn lu-btn--wa" href={wa} target="_blank" rel="noopener noreferrer"><WhatsAppIcon /> Invite on WhatsApp</a>
            <button type="button" className="lu-btn" onClick={() => shareLink({ title: l.title, text: inviteText(l), url })}><ShareRegular /> Share</button>
            <button type="button" className="lu-btn" onClick={() => copyText(url, 'Link copied')}>Copy link</button>
            <Link to={`/linkup/${l.code}/dp`} className="lu-dp"><ImageRegular /><span><b>Make your link-up picture</b><small>Everyone’s faces on one picture, for your status</small></span><ChevronRightRegular /></Link>
          </div>
        )}

        <section className="lu-sec">
          <div className="lu-sec-head"><h2>The plan</h2>{l.is_host && <button type="button" className="lu-link" onClick={() => setEditing(true)}><EditRegular /> Edit</button>}</div>
          <ul className="lu-plan">
            <li><LocationRegular /><span><small>Where to meet</small><b>{l.meet_point || 'To be announced'}</b></span></li>
            <li><CalendarLtrRegular /><span><small>When</small><b>{l.meet_at ? whenLabel(l.meet_at) : l.target.when ? whenLabel(l.target.when) : 'To be announced'}</b></span></li>
          </ul>
          {l.note && <p className="lu-note">{l.note}</p>}
        </section>

        {l.is_member && (
          <section className="lu-sec">
            <h2>You</h2>
            {l.target.kind === 'event' && (
              <div className="lu-seg" role="radiogroup" aria-label="Your ticket">
                {TICKETS.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={mine?.ticket === k} className={mine?.ticket === k ? 'on' : ''} onClick={() => mark({ ticket: k })}>{t}</button>)}
              </div>
            )}
            {l.target.kind === 'event' && mine?.ticket !== 'have' && <Link to={l.target.path} className="lu-btn"><TicketDiagonalRegular /> Get tickets</Link>}
            {onTheDay && (
              <button type="button" className={`lu-btn ${mine?.here ? 'lu-btn--here' : 'lu-btn--dark'}`} onClick={() => mark({ here: !mine?.here })}>
                <HandWaveRegular /> {mine?.here ? 'You’re here. Tap to undo' : 'I’m here'}
              </button>
            )}
          </section>
        )}

        <section className="lu-sec">
          <h2>Who’s in <small>{l.members.length}{l.target.kind === 'event' && haveTickets ? ` · ${haveTickets} with tickets` : ''}</small></h2>
          <ul className="lu-members">
            {l.members.map((m) => (
              <li key={m.id}>
                <Face src={m.avatar} name={m.name} size={42} />
                <span><b>{m.name}{m.id === me ? ' (you)' : ''}</b><small>{[m.host && 'Host', TICKET_TAG[m.ticket]].filter(Boolean).join(' · ') || 'In'}</small></span>
                {m.here && <em className="lu-here">Here</em>}
              </li>
            ))}
          </ul>
        </section>

        {l.is_member && <Notes code={l.code} notes={l.notes || []} onChange={load} />}

        {l.is_member && <Chat code={l.code} me={me} />}

        {l.is_member && <button type="button" className="lu-leave" onClick={leave}>{l.is_host ? 'Call off the link-up' : 'Leave the link-up'}</button>}
      </div>

      {editing && <LinkUpSheet title="Edit the plan" initial={l} saveLabel="Save" onClose={() => setEditing(false)} onSave={save} />}
    </div>
  )
}
