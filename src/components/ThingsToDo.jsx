/**
 * Explore's "Things to do" tab: what you can book, what's coming to plan around, then a few pieces from the
 * Magazine (which has its own page). ?tab=experiences opens here too; ?tab=getaways goes to the getaways page.
 */
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { ChevronRightRegular } from '@fluentui/react-icons'
import { STORIES } from '../data/stories.js'
import { allGetaways, untilLabel } from '../lib/getaways.js'
import { listExperiences } from '../lib/experiences.js'
import { img } from '../lib/imageOptimizer.js'
import { ExperienceCard } from './Experiences.jsx'
import { StoryCard } from './Story.jsx'
import './experiences.css'
import './stories.css'

function Sec({ title, to, children }) {
  return (
    <section className="st-sec" aria-label={title}>
      <div className="st-sec-head"><h2>{title}</h2><Link to={to}>See all <ChevronRightRegular /></Link></div>
      {children}
    </section>
  )
}

export default function ThingsToDo({ part = null }) {
  const [exps, setExps] = useState(null)
  useEffect(() => {
    let live = true
    listExperiences().then((x) => { if (live) setExps((x || []).filter((e) => e.photos?.length).slice(0, 10)) }, () => { if (live) setExps([]) })
    return () => { live = false }
  }, [])
  const trips = useMemo(() => allGetaways().filter((g) => g.photo && g.next && (g.kind === 'festival' || g.kind === 'countdown'))
    .sort((a, b) => a.next.date - b.next.date).slice(0, 8), [])
  if (part === 'getaways') return <Navigate to="/getaways" replace />
  return (
    <div className="st-todo">
      {(exps === null || exps.length > 0) && (
        <Sec title="Book an experience" to="/experiences">
          <div className="xq-rail st-exps">{exps === null ? [0, 1, 2, 3].map((k) => <span key={k} className="st-skel" />) : exps.map((x) => <ExperienceCard key={x.id} x={x} />)}</div>
        </Sec>
      )}
      <Sec title="Getaways and festivals" to="/getaways">
        <div className="st-cards">
          {trips.map((g) => (
            <Link key={g.id} to={g.places[0] ? `/explore/${g.places[0]}` : '/getaways'} className="st-card">
              <span className="st-card-img"><img src={img(g.photo, 480)} alt="" loading="lazy" decoding="async" /></span>
              <small>{untilLabel(g.next)}</small>
              <b>{g.title}</b>
            </Link>
          ))}
        </div>
      </Sec>
      <Sec title="From the Magazine" to="/magazine">
        <div className="st-cards">{STORIES.slice(0, 6).map((s) => <StoryCard key={s.slug} s={s} />)}</div>
      </Sec>
    </div>
  )
}
