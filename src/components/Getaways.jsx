/**
 * /getaways (and the Getaways tab on Events): festivals, countdowns, seasons and weekly shows at
 * places across Nigeria, with when they next happen, so people can plan a trip around them.
 */
import { Link } from 'react-router-dom'
import { CalendarRegular } from '@fluentui/react-icons'
import { allGetaways, untilLabel, rangeLabel } from '../lib/getaways.js'
import { img } from '../lib/imageOptimizer.js'
import './place-extras.css'

const TAG = { festival: 'Festival', countdown: 'Countdown', season: 'Best time to go', weekly: 'Every week', occasional: 'From time to time' }

function Card({ g }) {
  const to = g.places[0] ? `/explore/${g.places[0]}` : null
  const body = (
    <>
      <div className={`gw-img ${g.photo ? '' : 'gw-img--blank'}`}>
        {g.photo ? <img src={img(g.photo, 640)} alt="" loading="lazy" decoding="async" /> : <CalendarRegular />}
        {g.next && g.kind !== 'occasional' && <span className="gw-when"><b>{untilLabel(g.next)}</b>{g.kind !== 'weekly' ? ` · ${rangeLabel(g, g.next)}` : ''}</span>}
      </div>
      <div className="gw-body">
        <small>{TAG[g.kind]}</small>
        <b>{g.title}</b>
        <span className="gw-where">{g.where}{g.kind === 'weekly' && g.time ? ` · ${g.time}` : ''}</span>
        <p>{g.note}</p>
      </div>
    </>
  )
  return to ? <Link to={to} className="gw-card">{body}</Link> : <div className="gw-card">{body}</div>
}

export default function Getaways({ embedded = false }) {
  const all = allGetaways()
  const dated = all.filter((g) => (g.kind === 'festival' || g.kind === 'countdown') && g.next).sort((a, b) => a.next.date - b.next.date)
  const seasons = all.filter((g) => g.kind === 'season' && g.next).sort((a, b) => a.next.date - b.next.date)
  const weekly = all.filter((g) => g.kind === 'weekly')
  const occasional = all.filter((g) => g.kind === 'occasional')
  const Wrap = embedded ? 'div' : 'section'
  return (
    <Wrap className={embedded ? '' : 'gw-page'}>
      <div className="gw-hero">
        {embedded ? <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800 }}>Getaways</h2> : <h1>Getaways</h1>}
        <p>Festivals, countdowns and the best seasons to visit places across Nigeria, with when each one happens next. Plan a trip around them.</p>
      </div>
      {dated.length > 0 && <div className="gw-sec"><h2>Coming up</h2><div className="gw-grid">{dated.map((g) => <Card key={g.id} g={g} />)}</div></div>}
      {seasons.length > 0 && <div className="gw-sec"><h2>Seasons to go</h2><div className="gw-grid">{seasons.map((g) => <Card key={g.id} g={g} />)}</div></div>}
      {weekly.length > 0 && <div className="gw-sec"><h2>Every week</h2><div className="gw-grid">{weekly.map((g) => <Card key={g.id} g={g} />)}</div></div>}
      {occasional.length > 0 && <div className="gw-sec"><h2>From time to time</h2><div className="gw-grid">{occasional.map((g) => <Card key={g.id} g={g} />)}</div></div>}
    </Wrap>
  )
}
