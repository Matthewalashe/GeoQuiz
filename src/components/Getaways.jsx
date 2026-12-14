/**
 * /getaways (and the Getaways tab in Explore): plan a getaway, the festivals, countdowns, seasons and weekly shows
 * to plan it around, and Wanda Pass (one QR code for the places on your trip). One page for planning a trip.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarRegular } from '@fluentui/react-icons'
import { allGetaways, untilLabel, rangeLabel } from '../lib/getaways.js'
import { KINDS, kindOf, myTrips } from '../lib/trips.js'
import { supabase } from '../lib/supabase.js'
import { KIND_ICONS } from '../lib/tripIcons.jsx'
import './trips.css'
import { img } from '../lib/imageOptimizer.js'
import './place-extras.css'
import SEO from './SEO.jsx'
import WandaPass from './WandaPass.jsx'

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

/** Your own getaways (organised or joined), when signed in. */
function useMyGetaways() {
  const [list, setList] = useState([])
  useEffect(() => {
    let live = true
    supabase?.auth.getSession().then(({ data }) => { if (data?.session) myTrips().then((l) => { if (live) setList(Array.isArray(l) ? l : []) }).catch(() => {}) })
    return () => { live = false }
  }, [])
  return list
}

export default function Getaways({ embedded = false }) {
  const mine = useMyGetaways().filter((t) => t.status !== 'cancelled' && new Date(t.start_date) >= new Date(new Date().toDateString()))
  const all = allGetaways()
  const dated = all.filter((g) => (g.kind === 'festival' || g.kind === 'countdown') && g.next).sort((a, b) => a.next.date - b.next.date)
  const seasons = all.filter((g) => g.kind === 'season' && g.next).sort((a, b) => a.next.date - b.next.date)
  const weekly = all.filter((g) => g.kind === 'weekly')
  const occasional = all.filter((g) => g.kind === 'occasional')
  const Wrap = embedded ? 'div' : 'section'
  return (
    <Wrap className={embedded ? '' : 'gw-page'}>
      {/* on its own page, a list of the getaways for search engines (the tab in Explore keeps Explore's own tags) */}
      {!embedded && <SEO title="Getaways in Nigeria: festivals, seasons and trips" description="Plan a family trip, a getaway with friends or a private tour around Osun-Osogbo, Ojude Oba, Argungu, the Calabar Carnival and more. Wanda works out the cost and each person’s share."
        jsonLd={{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Getaways in Nigeria', itemListElement: [...dated, ...seasons].map((g, i) => ({ '@type': 'ListItem', position: i + 1, name: g.title, description: g.note, url: g.places[0] ? `https://visitnaija.online/explore/${g.places[0]}` : 'https://visitnaija.online/getaways' })) }} />}
      <div className="gw-hero">
        {embedded ? <h2 style={{ margin: 0, fontSize: '1.3rem', fontWeight: 800 }}>Getaways</h2> : <h1>Getaways</h1>}
        <p>Plan your own getaway, or pick a festival or season to plan it around. Wanda works out the cost and each person’s share, paid bit by bit.</p>
      </div>
      {mine.length > 0 && (
        <div className="gw-sec"><h2>Your getaways</h2>
          <div className="gw-mine">
            {mine.map((t) => (
              <Link key={t.code} to={`/getaway/${t.code}`} className="tr-kind">
                <span className="tr-kind-ico" aria-hidden="true">{KIND_ICONS[t.kind] || KIND_ICONS.friends}</span>
                <b>{t.title}</b>
                <small>{kindOf(t.kind).label} · {new Date(t.start_date).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })}{t.is_owner ? ' · You’re organising' : ''}</small>
              </Link>
            ))}
          </div>
        </div>
      )}
      <div className="gw-sec"><h2>Plan a getaway</h2>
        <div className="tr-kinds">
          {KINDS.map((k) => (
            <Link key={k.id} to={`/getaways/plan?kind=${k.id}`} className="tr-kind">
              <span className="tr-kind-ico" aria-hidden="true">{KIND_ICONS[k.id]}</span>
              <b>{k.label}</b>
              <small>{k.blurb}</small>
            </Link>
          ))}
        </div>
      </div>
      {dated.length > 0 && <div className="gw-sec"><h2>Festivals coming up</h2><div className="gw-grid">{dated.map((g) => <Card key={g.id} g={g} />)}</div></div>}
      {seasons.length > 0 && <div className="gw-sec"><h2>Seasons to go</h2><div className="gw-grid">{seasons.map((g) => <Card key={g.id} g={g} />)}</div></div>}
      {weekly.length > 0 && <div className="gw-sec"><h2>Every week</h2><div className="gw-grid">{weekly.map((g) => <Card key={g.id} g={g} />)}</div></div>}
      {occasional.length > 0 && <div className="gw-sec"><h2>From time to time</h2><div className="gw-grid">{occasional.map((g) => <Card key={g.id} g={g} />)}</div></div>}
      <div className="gw-sec" id="wanda-pass"><WandaPass /></div>
    </Wrap>
  )
}
