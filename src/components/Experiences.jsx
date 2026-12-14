import { useEffect, useState } from 'react'
import JsonLd from './JsonLd.jsx'
import { itemList } from '../lib/jsonld.js'
import { Link } from 'react-router-dom'
import { AddRegular, SparkleRegular, SearchRegular } from '@fluentui/react-icons'
import { CATEGORIES, listExperiences, naira, durationLabel, dayLabel, categoryLabel } from '../lib/experiences.js'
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
      <small className="xq-card-eyebrow">{categoryLabel(x.category)}</small>
      <b>{x.title}</b>
      <small>{[x.area, durationLabel(x.duration_min)].filter(Boolean).join(' · ')}</small>
      {x.price ? <span className="xq-card-price"><b>{naira(x.price)}</b> per person</span>
        : /^free/i.test(x.price_note || '') && <span className="xq-card-price"><b>Free entry</b></span>}
      <span className="xq-card-cta">{x.curated ? 'See the plan' : 'Book now'}</span>
    </Link>
  )
}

/** /experiences, and the Experiences tab on Events (`embedded`): things to do in Lagos, curated by
 *  Wanda and listed by hosts who take bookings here. */
export default function Experiences({ embedded = false }) {
  const [all, setAll] = useState(null)
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')

  useEffect(() => {
    let live = true
    listExperiences().then((rows) => { if (live) setAll(rows) })
    return () => { live = false }
  }, [])

  const used = CATEGORIES.filter(([k]) => (all || []).some((x) => x.category === k))
  const words = q.trim().toLowerCase()
  const shown = (all || []).filter((x) => (cat === 'all' || x.category === cat)
    && (!words || [x.title, x.area, x.summary, x.meeting_point].filter(Boolean).join(' ').toLowerCase().includes(words)))
  // the hero shows a real photo of a real listing, and says which one
  const cover = (all || []).find((x) => x.photos?.length)

  return (
    <section className={`xq ${embedded ? 'xq--embedded' : ''}`}>
      {!embedded && <JsonLd data={itemList('Experiences in Lagos', (all || []).map((x) => ({ url: `/experiences/${x.slug}`, name: x.title, image: x.photos?.[0] })), 60)} />}
      <header className="xq-hero">
        {cover && <img src={img(cover.photos[0], 1600)} alt="" fetchPriority="high" />}
        <span className="xq-hero-shade" aria-hidden="true" />
        <div className="xq-hero-text">
          <span className="xq-eyebrow">Experiences in Lagos</span>
          {embedded ? <h2>See more of Lagos</h2> : <h1>See more of Lagos</h1>}
          <p>Beach days, tours, art, live music and adventures: what each costs, when it’s open and how to go.</p>
        </div>
        {cover && <Link to={`/experiences/${cover.slug}`} className="xq-hero-credit">Pictured: {cover.title}</Link>}
      </header>
      <label className="xq-search">
        <SearchRegular aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search beaches, tours, art, places…" aria-label="Search experiences" enterKeyHint="search" />
      </label>

      {used.length > 1 && (
        <nav className="xq-tabs" role="tablist" aria-label="Kind of experience">
          <button role="tab" aria-selected={cat === 'all'} className={cat === 'all' ? 'on' : ''} onClick={() => setCat('all')}>All</button>
          {used.map(([k, label]) => <button key={k} role="tab" aria-selected={cat === k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{label}</button>)}
        </nav>
      )}

      {all === null ? (
        <div className="xq-grid" aria-busy="true">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="xq-card xq-skel"><span className="xq-card-img" /><i /><i /></div>)}</div>
      ) : shown.length === 0 && words ? (
        <EmptyState icon={<SearchRegular />} title={`Nothing for “${q.trim()}”`} action={<button type="button" className="ui-btn" onClick={() => setQ('')}>Clear search</button>}>
          Try a place, an area or a kind of day out.
        </EmptyState>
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
