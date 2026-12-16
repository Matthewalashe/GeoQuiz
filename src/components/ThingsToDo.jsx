/**
 * Explore's "Things to do" tab: the guides (Detty December, this weekend, beaches…), experiences to
 * book and getaways to plan, one after the other. ?tab=experiences and ?tab=getaways land on their part.
 */
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRightRegular } from '@fluentui/react-icons'
import { GUIDES } from '../data/guides.js'
import Experiences from './Experiences.jsx'
import Getaways from './Getaways.jsx'
import './experiences.css'

export default function ThingsToDo({ part = null }) {
  useEffect(() => {
    if (!part) return undefined
    // the part may render after its data loads: wait a beat, then bring it into view
    const t = setTimeout(() => document.getElementById(`todo-${part}`)?.scrollIntoView({ block: 'start' }), 350)
    return () => clearTimeout(t)
  }, [part])
  return (
    <div className="ttd">
      <section id="todo-guides" className="ttd-sec" aria-label="Guides">
        <h2 className="ttd-h">Guides</h2>
        <div className="gd-list">
          {GUIDES.map((g) => (
            <Link key={g.slug} to={`/guide/${g.slug}`} className="gd-item"><span><b>{g.title}</b><small>{g.description}</small></span><ChevronRightRegular aria-hidden="true" /></Link>
          ))}
        </div>
      </section>
      <section id="todo-experiences" className="ttd-sec"><Experiences embedded /></section>
      <section id="todo-getaways" className="ttd-sec"><Getaways embedded /></section>
    </div>
  )
}
