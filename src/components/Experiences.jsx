import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AddRegular, SparkleRegular } from '@fluentui/react-icons'
import { CATEGORIES, listExperiences, naira, durationLabel, dayLabel } from '../lib/experiences.js'
import { img } from '../lib/imageOptimizer.js'
import { EmptyState } from './ui/index.jsx'
import PlaceTile from './PlaceTile.jsx'

import './experiences.css'

const TILE = { boat: 'beach', beach: 'beach', tour: 'attraction', food: 'restaurant', class: 'culture', culture: 'culture', nightlife: 'nightlife', wellness: 'spa', adventure: 'park', other: 'attraction' }

/** One experience on a list: the photo, its name, where and how long, and the price per person. */
export function ExperienceCard({ x }) {
  return (
    <Link to={`/experiences/${x.slug}`} className="xq-card">
      <span className="xq-card-img">
        <PlaceTile category={TILE[x.category] || 'attraction'} />
        {x.photos?.[0] && <img src={img(x.photos[0], 640)} alt="" loading="lazy" decoding="async" />}
        {x.next_date && <em>{dayLabel(x.next_date)}</em>}
      </span>
      <b>{x.title}</b>
      <small>{[x.area, durationLabel(x.duration_min)].filter(Boolean).join(' · ')}</small>
      {x.price ? <span className="xq-card-price"><b>{naira(x.price)}</b> per person</span>
        : <span className="xq-card-price">{/^free/i.test(x.price_note || '') ? <b>Free entry</b> : 'Prices vary'}</span>}
    </Link>
  )
}

/** /experiences, and the Experiences tab on Events (`embedded`): things to do in Lagos, curated by
 *  Wanda and listed by hosts who take bookings here. */
export default function Experiences({ embedded = false }) {
  const [all, setAll] = useState(null)
  const [cat, setCat] = useState('all')

  useEffect(() => {
    let live = true
    listExperiences().then((rows) => { if (live) setAll(rows) })
    return () => { live = false }
  }, [])

  const used = CATEGORIES.filter(([k]) => (all || []).some((x) => x.category === k))
  const shown = (all || []).filter((x) => cat === 'all' || x.category === cat)

  return (
    <section className={`xq ${embedded ? 'xq--embedded' : ''}`}>
      {!embedded && (
        <header className="xq-head">
          <div>
            <h1>Experiences</h1>
            <p>Beach days, tours, art, live music and adventures in Lagos: what each costs, when it’s open and how to go.</p>
          </div>
        </header>
      )}

      {used.length > 1 && (
        <nav className="xq-tabs" role="tablist" aria-label="Kind of experience">
          <button role="tab" aria-selected={cat === 'all'} className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>All</button>
          {used.map(([k, label]) => <button key={k} role="tab" aria-selected={cat === k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{label}</button>)}
        </nav>
      )}

      {all === null ? (
        <div className="xq-grid" aria-busy="true">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="xq-card xq-skel"><span className="xq-card-img" /><i /><i /></div>)}</div>
      ) : shown.length === 0 ? (
        <EmptyState icon={<SparkleRegular />} title="Experiences are on their way"
          action={<Link className="ui-btn ui-btn--primary" to="/experiences/new">List yours</Link>}>
          Run a boat cruise, a tour, a class or a beach day? List it and take bookings on Wanda.
        </EmptyState>
      ) : (
        <div className="xq-grid">{shown.map((x) => <ExperienceCard key={x.id} x={x} />)}</div>
      )}

      {all !== null && shown.length > 0 && (
        <Link to="/experiences/new" className="xq-host">
          <span className="xq-host-ic" aria-hidden="true"><AddRegular /></span>
          <span><b>Run a tour, cruise or class?</b><small>List it free and take bookings. Guests pay on Wanda, and the money goes to your bank.</small></span>
        </Link>
      )}
    </section>
  )
}
