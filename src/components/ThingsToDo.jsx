/**
 * Explore's "Things to do" tab, read like a magazine: the lead story, the rest as a list, then
 * experiences you can book. ?tab=experiences lands on the experiences; getaways live on their own page.
 */
import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { STORIES } from '../data/stories.js'
import { listExperiences } from '../lib/experiences.js'
import { ExperienceCard } from './Experiences.jsx'
import { StoryLead, StoryRow } from './Story.jsx'
import './experiences.css'
import './stories.css'

export default function ThingsToDo({ part = null }) {
  const [exps, setExps] = useState([])
  useEffect(() => {
    let live = true
    listExperiences().then((x) => { if (live) setExps((x || []).filter((e) => e.photos?.length).slice(0, 10)) }, () => {})
    return () => { live = false }
  }, [])
  useEffect(() => {
    if (part !== 'experiences' || !exps.length) return undefined
    const t = setTimeout(() => document.getElementById('todo-experiences')?.scrollIntoView({ block: 'start' }), 200)
    return () => clearTimeout(t)
  }, [part, exps.length])
  if (part === 'getaways') return <Navigate to="/getaways" replace />
  const [lead, ...rest] = STORIES
  return (
    <div className="st-index">
      <StoryLead s={lead} />
      <section className="st-list" aria-label="Stories">
        {rest.map((s) => <StoryRow key={s.slug} s={s} />)}
      </section>
      {exps.length > 0 && (
        <section id="todo-experiences" className="st-book" aria-label="Book an experience">
          <h2>Book an experience</h2>
          <div className="xq-rail">{exps.map((x) => <ExperienceCard key={x.id} x={x} />)}</div>
        </section>
      )}
    </div>
  )
}
