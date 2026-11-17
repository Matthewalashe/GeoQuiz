import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarAddRegular, DirectionsRegular, ChevronRightRegular, SportSoccerRegular } from '@fluentui/react-icons'
import { getLeague, listTeams, listFixtures, getTable, upcomingOf, resultsOf, kickoffDay, kickoffTime, clubMark, matchIcs, ordinal, mapsFor } from '../lib/sports.js'
import { EmptyState } from './ui/index.jsx'
import SourceNote from './SourceNote.jsx'
import SEO from './SEO.jsx'
import './sports.css'

/** A club, in place of a crest: its initials in a ring (Lagos clubs in gold). */
export function ClubMark({ team, size = 'md' }) {
  if (team?.logo) return <img className={`sp-mark sp-mark--${size} sp-mark--logo`} src={team.logo} alt="" loading="lazy" />
  return <span className={`sp-mark sp-mark--${size} ${team?.lagos ? 'lagos' : ''}`} aria-hidden="true">{clubMark(team?.name, size === 'xs' || size === 'sm' ? 2 : 3)}</span>
}

/** One match as a card: both clubs, then the time or the score. */
export function MatchCard({ f, teams }) {
  const h = teams[f.home], a = teams[f.away], played = f.home_score !== null && f.home_score !== undefined
  return (
    <Link to={`/sports/match/${f.id}`} className={`sp-card ${h?.lagos || a?.lagos ? 'sp-card--lagos' : ''}`}>
      <span className="sp-card-when">{f.status === 'postponed' ? 'Postponed' : played ? 'Full time' : `${kickoffDay(f.kickoff)} · ${kickoffTime(f.kickoff)}`}</span>
      <span className="sp-card-row"><ClubMark team={h} size="sm" /><b>{h?.name || f.home}</b>{played && <em>{f.home_score}</em>}</span>
      <span className="sp-card-row"><ClubMark team={a} size="sm" /><b>{a?.name || f.away}</b>{played && <em>{f.away_score}</em>}</span>
      {f.venue && <small>{f.venue}</small>}
    </Link>
  )
}

/** The league table, Lagos clubs picked out; `compact` shows the top and the Lagos rows. */
export function LeagueTable({ rows, teams, highlight = [] }) {
  return (
    <div className="sp-table" role="table" aria-label="League table">
      <div className="sp-tr sp-th" role="row"><span>#</span><span>Club</span><span>P</span><span>GD</span><span>Pts</span></div>
      {rows.map((r) => {
        const t = teams[r.team]
        return (
          <Link key={r.team} to={`/sports/team/${r.team}`} role="row" className={`sp-tr ${t?.lagos ? 'lagos' : ''} ${highlight.includes(r.team) ? 'hl' : ''} ${r.pos <= 2 ? 'top' : r.pos >= rows.length - 3 ? 'drop' : ''}`}>
            <span>{r.pos}</span>
            <span className="sp-tclub"><ClubMark team={t} size="xs" /><b>{t?.name || r.team}</b></span>
            <span>{r.played}</span>
            <span>{r.gf - r.ga > 0 ? `+${r.gf - r.ga}` : r.gf - r.ga}</span>
            <span><b>{r.pts}</b></span>
          </Link>
        )
      })}
    </div>
  )
}

/** /sports, and the Sports tab on Events (`embedded`): the NPFL season, Lagos first. */
export default function Sports({ embedded = false }) {
  const [data, setData] = useState(null)
  useEffect(() => {
    let live = true
    Promise.all([getLeague(), listTeams(), listFixtures(), getTable()]).then(([league, teams, fixtures, table]) => live && setData({ league, teams, fixtures, table }))
    return () => { live = false }
  }, [])

  const view = useMemo(() => {
    if (!data) return null
    const { teams, fixtures } = data
    const next = upcomingOf(fixtures)
    const lagosNext = next.filter((f) => teams[f.home]?.lagos || teams[f.away]?.lagos)
    // the next round: everything on the next two match days
    const days = [...new Set(next.map((f) => kickoffDay(f.kickoff)))].slice(0, 2)
    const round = next.filter((f) => days.includes(kickoffDay(f.kickoff)))
    const lagosClubs = Object.values(teams).filter((t) => t.lagos)
    return { lagosNext, round, results: resultsOf(fixtures).slice(0, 10), lagosClubs }
  }, [data])

  if (!data) return <section className={`sp ${embedded ? 'sp--embedded' : ''}`}><div className="sp-hero sp-skel" aria-busy="true" /></section>
  const { league, teams, table } = data
  if (!league) return <section className={`sp ${embedded ? 'sp--embedded' : ''}`}><EmptyState icon={<SportSoccerRegular />} title="Football is on its way">Nigerian league fixtures, results and the table are coming soon.</EmptyState></section>
  const star = view.lagosNext[0]
  const pos = Object.fromEntries(table.map((r) => [r.team, r]))

  return (
    <section className={`sp ${embedded ? 'sp--embedded' : ''}`}>
      {!embedded && <SEO fullTitle={`${league.name} ${league.season}: Fixtures, Results & Table, Lagos Clubs | Wanda`} description={`${league.short} fixtures with kick-off times in Lagos, results and the table. Ikorodu City, Inter Lagos and Sporting Lagos at Onikan Stadium.`} />}

      <header className="sp-hero">
        {league.photo && <img src={league.photo} alt="" fetchPriority="high" />}
        <span className="sp-hero-shade" aria-hidden="true" />
        {league.photo && <small className="sp-hero-credit">Pictured: Akwa United, 2020/21 champions</small>}
        <div className="sp-hero-text">
          <span className="sp-eyebrow">{league.short} {league.season}</span>
          {embedded ? <h2>Nigerian football</h2> : <h1>Nigerian football</h1>}
          <p>Fixtures, results and the table. Three Lagos clubs this season.</p>
        </div>
      </header>

      {star && (
        <div className="sp-next">
          <span className="sp-next-label">Next in Lagos</span>
          <Link to={`/sports/match/${star.id}`} className="sp-vs">
            <span className="sp-side"><ClubMark team={teams[star.home]} size="lg" /><b>{teams[star.home]?.name}</b></span>
            <span className="sp-mid"><small>{kickoffDay(star.kickoff)}</small><strong>{kickoffTime(star.kickoff)}</strong><small>Lagos time</small></span>
            <span className="sp-side"><ClubMark team={teams[star.away]} size="lg" /><b>{teams[star.away]?.name}</b></span>
          </Link>
          <div className="sp-next-foot">
            <span>{star.venue || 'Venue to be confirmed'}</span>
            <span className="sp-next-acts">
              <button type="button" onClick={() => matchIcs(star, teams)} aria-label="Add to calendar"><CalendarAddRegular /></button>
              {star.venue && <a href={mapsFor(star.venue)} target="_blank" rel="noopener noreferrer" aria-label="Directions"><DirectionsRegular /></a>}
            </span>
          </div>
        </div>
      )}

      {view.round.length > 0 && (
        <section className="sp-sec">
          <h2>Coming up</h2>
          <div className="sp-row">{view.round.map((f) => <MatchCard key={f.id} f={f} teams={teams} />)}</div>
        </section>
      )}

      {view.lagosClubs.length > 0 && (
        <section className="sp-sec">
          <h2>The Lagos clubs</h2>
          <div className="sp-clubs">
            {view.lagosClubs.map((t) => (
              <Link key={t.slug} to={`/sports/team/${t.slug}`} className="sp-club">
                <ClubMark team={t} size="lg" />
                <b>{t.name}</b>
                <small>{pos[t.slug] ? `${ordinal(pos[t.slug].pos)} · ${pos[t.slug].pts} pts` : t.city}</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      {view.results.length > 0 && (
        <section className="sp-sec">
          <h2>Latest results</h2>
          <div className="sp-row">{view.results.map((f) => <MatchCard key={f.id} f={f} teams={teams} />)}</div>
        </section>
      )}

      {table.length > 0 && (
        <section className="sp-sec">
          <div className="sp-sec-head"><h2>The table</h2>{table[0]?.as_of && <small>After {new Date(`${table[0].as_of}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}</small>}</div>
          <LeagueTable rows={table} teams={teams} />
          <p className="sp-legend"><i className="top" /> CAF Champions League places <i className="drop" /> Relegation <i className="lagos" /> Lagos clubs</p>
        </section>
      )}

      <p className="sp-fine">Kick-off times are Lagos time. NPFL fixtures move often: check with the club before you go.</p>
      <SourceNote>
        {(league.source_urls || []).length > 0 && <p>Fixtures, results and the table from {league.source_urls.map((u, i) => <span key={u}>{i > 0 && ', '}<a href={u} target="_blank" rel="noopener noreferrer">{u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</a></span>)}{league.checked_on ? `, checked ${new Date(`${league.checked_on}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'long' })}` : ''}.</p>}
        {league.photo_credit && <p>Photo: <a href={league.photo_source} target="_blank" rel="noopener noreferrer">{league.photo_credit}</a>.</p>}
        <p>Club names are shown as initials: crests belong to the clubs.</p>
      </SourceNote>
      {embedded && <Link to="/sports" className="sp-all">Open football <ChevronRightRegular /></Link>}
    </section>
  )
}
