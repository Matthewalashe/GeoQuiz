import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckmarkCircleFilled, CircleRegular, ChevronDownRegular, ChevronRightRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { shopChecklist, userChecklist, score } from '../lib/completeness.js'
import './profileProgress.css'

/** A step: a link to where it's fixed (a page, or a section of this page). */
function Step({ item }) {
  const body = <>{item.done ? <CheckmarkCircleFilled className="pp2-ok" /> : <CircleRegular />}<span>{item.label}</span>{!item.done && <ChevronRightRegular className="pp2-go" />}</>
  if (item.done) return <li className="done">{body}</li>
  return <li>{item.to.startsWith('#') ? <a href={item.to}>{body}</a> : <Link to={item.to}>{body}</Link>}</li>
}

/**
 * "Your profile is 70% complete": a bar, the next thing to do, and the full checklist. Hidden at
 * 100%; it comes back by itself if something is removed later.
 */
export function ProgressCard({ items, title }) {
  const [open, setOpen] = useState(false)
  const s = score(items)
  if (s.percent >= 100) return null
  return (
    <section className="pp2" aria-label={title}>
      <div className="pp2-head">
        <b>{title} is {s.percent}% complete</b>
        <small>{s.done} of {s.total} done</small>
      </div>
      <div className="pp2-bar" role="progressbar" aria-label="Profile complete" aria-valuenow={s.percent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${s.percent}%` }} /></div>
      {s.next && (
        <p className="pp2-next">
          <span>Next: {s.next.label.charAt(0).toLowerCase() + s.next.label.slice(1)}</span>
          {s.next.to.startsWith('#') ? <a className="ui-btn ui-btn--soft" href={s.next.to}>Do it now</a> : <Link className="ui-btn ui-btn--soft" to={s.next.to}>Do it now</Link>}
        </p>
      )}
      <button type="button" className="pp2-toggle" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {open ? 'Hide checklist' : 'See the full checklist'} <ChevronDownRegular className={open ? 'up' : ''} />
      </button>
      {open && <ul className="pp2-list">{items.map((i) => <Step key={i.key} item={i} />)}</ul>}
    </section>
  )
}

/** A shop's, artisan's or brand's progress (the owner's view of their page). */
export function ShopProgress({ listing }) {
  return <ProgressCard items={shopChecklist(listing)} title={listing.name || 'Your shop'} />
}

/** The signed-in person's own profile progress (their phone number is private, so it's read with my_profile). */
export function UserProgress() {
  const [me, setMe] = useState(null)
  useEffect(() => {
    if (!supabase) return
    let live = true
    supabase.rpc('my_profile').then(({ data, error }) => {
      if (!live) return
      const row = Array.isArray(data) ? data[0] : data
      if (!error && row) { setMe(row); return }
      // older databases: the public profile (no phone)
      supabase.auth.getSession().then(({ data: s }) => {
        const id = s?.session?.user?.id
        if (id) supabase.from('profiles').select('*').eq('id', id).maybeSingle().then(({ data: p }) => live && p && setMe(p))
      })
    })
    return () => { live = false }
  }, [])
  if (!me) return null
  return <ProgressCard items={userChecklist(me)} title="Your profile" />
}
