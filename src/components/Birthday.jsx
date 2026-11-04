import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DismissRegular } from '@fluentui/react-icons'
import { getMyBirthday, saveMyBirthday, isBirthdayToday, MONTHS, daysIn } from '../lib/birthday.js'
import { toast } from '../lib/share.js'
import './birthday.css'

const ASK_KEY = 'wanda.bday.ask'
const read = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } }

/** Day and month pickers (and an optional year), shared by Home and Edit profile. */
export function BirthdayPicker({ value, onChange, withYear = false }) {
  const { month = '', day = '', year = '' } = value || {}
  const set = (k) => (e) => {
    const v = e.target.value ? Number(e.target.value) : ''
    const next = { month, day, year, [k]: v }
    if (next.month && next.day > daysIn(next.month)) next.day = ''
    onChange(next)
  }
  const thisYear = new Date().getFullYear()
  return (
    <div className={`bd-pick ${withYear ? 'with-year' : ''}`}>
      <select value={day} onChange={set('day')} aria-label="Day">
        <option value="">Day</option>
        {Array.from({ length: month ? daysIn(month) : 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
      </select>
      <select value={month} onChange={set('month')} aria-label="Month">
        <option value="">Month</option>
        {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </select>
      {withYear && (
        <select value={year} onChange={set('year')} aria-label="Year (optional)">
          <option value="">Year</option>
          {Array.from({ length: 100 }, (_, i) => thisYear - 13 - i).map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      )}
    </div>
  )
}

const CONFETTI = ['#F5C518', '#FF5A36', '#00B86B', '#2F5BFF', '#FF4FA3']

/** Home: a celebration on your birthday, or (once, until you answer or close it) a gentle ask. */
export default function BirthdayHome({ uid, name }) {
  const [b, setB] = useState(undefined)
  const [draft, setDraft] = useState({})
  const [saving, setSaving] = useState(false)
  const [hidden, setHidden] = useState(() => read(ASK_KEY) === 'closed')
  useEffect(() => { let live = true; getMyBirthday(uid).then((v) => { if (live) setB(v) }); return () => { live = false } }, [uid])
  if (!uid || b === undefined) return null

  if (isBirthdayToday(b)) {
    const key = `wanda.bday.seen.${new Date().getFullYear()}`
    if (read(key) === 'closed') return null
    return (
      <section className="bd-card" aria-label="Happy birthday">
        <div className="bd-confetti" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => <i key={i} style={{ '--x': `${(i * 37) % 100}%`, '--d': `${(i % 6) * 0.35}s`, '--c': CONFETTI[i % 5], '--r': `${(i * 47) % 360}deg` }} />)}
        </div>
        <button type="button" className="bd-x" aria-label="Close" onClick={() => { write(key, 'closed'); setB({ ...b, month: 0 }) }}><DismissRegular /></button>
        <span className="bd-cake" aria-hidden="true">🎂</span>
        <h2>Happy birthday{name ? `, ${name}` : ''}!</h2>
        <p>Today is all about you. Here’s to a beautiful year ahead.</p>
        <Link to="/explore" className="bd-cta">Find a place to celebrate</Link>
      </section>
    )
  }

  if (b || hidden) return null
  async function save() {
    if (!draft.month || !draft.day) return
    setSaving(true)
    try { await saveMyBirthday(uid, draft); setB(draft); toast('Birthday saved. We’ll celebrate you on the day!') }
    catch { toast('That didn’t save. Try again.') }
    setSaving(false)
  }
  return (
    <section className="bd-ask" aria-label="Your birthday">
      <button type="button" className="bd-x" aria-label="Not now" onClick={() => { write(ASK_KEY, 'closed'); setHidden(true) }}><DismissRegular /></button>
      <div className="bd-ask-text">
        <b>When’s your birthday?</b>
        <span>We’d love to celebrate you. Only you can see it.</span>
      </div>
      <div className="bd-ask-row">
        <BirthdayPicker value={draft} onChange={setDraft} />
        <button type="button" className="ui-btn ui-btn--primary" disabled={saving || !draft.month || !draft.day} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
      </div>
    </section>
  )
}
