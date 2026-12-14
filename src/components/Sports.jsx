import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarAddRegular, DirectionsRegular, ChevronRightRegular, SportSoccerRegular } from '@fluentui/react-icons'
import { getLeague, listTeams, listFixtures, getTable, upcomingOf, resultsOf, kickoffDay, kickoffTime, clubMark, matchIcs, mapsFor } from '../lib/sports.js'
import { EmptyState } from './ui/index.jsx'
import SourceNote from './SourceNote.jsx'
import SEO from './SEO.jsx'
import JsonLd from './JsonLd.jsx'
import { matchLd } from '../lib/jsonld.js'
import './sports.css'

/** A club, in place of a crest: its initials in a ring. */
export function ClubMark({ team, size = 'md' }) {
  if (team?.logo) return <img className={`sp-mark sp-mark--${size} sp-mark--logo`} src={team.logo} alt="" loading="lazy" />
  return <span className={`sp-mark sp-mark--${size}`} aria-hidden="true">{clubMark(team?.name, size === 'xs' || size === 'sm' ? 2 : 3)}</span>
}

/** One match as a card: both clubs, then the time or the score. */
export function MatchCard({ f, teams }) {
  const h = teams[f.home], a = teams[f.away], played = f.home_score !== null && f.home_score !== undefined
  return (
    <Link to={`/sports/match/${f.id}`} className="sp-card">
      <span className="sp-card-when">{f.status === 'postponed' ? 'Postponed' : played ? 'Full time' : `${kickoffDay(f.kickoff)} · ${kickoffTime(f.kickoff)}`}</span>
      <span className="sp-card-row"><ClubMark team={h} size="sm" /><b>{h?.name || f.home}</b>{played && <em>{f.home_score}</em>}</span>
      <span className="sp-card-row"><ClubMark team={a} size="sm" /><b>{a?.name || f.away}</b>{played && <em>{f.away_score}</em>}</span>
      {f.venue && <small>{f.venue}</small>}
    </Link>
  )
}

/** The league table. */
export function LeagueTable({ rows, teams, highlight = [] }) {
  return (
    <div className="sp-table" role="table" aria-label="League table">
      <div className="sp-tr sp-th" role="row"><span>#</span><span>Club</span><span>P</span><span>GD</span><span>Pts</span></div>
      {rows.map((r) => {
        const t = teams[r.team]
        return (
          <Link key={r.team} to={`/sports/team/${r.team}`} role="row" className={`sp-tr ${highlight.includes(r.team) ? 'hl' : ''} ${r.pos <= 2 ? 'top' : r.pos >= rows.length - 3 ? 'drop' : ''}`}>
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

/** /sports, and the Sports tab on Events (`embedded`): the whole NPFL season, across Nigeria. */
export default function Sports({ embedded = false }) {
  const [data, setData] = useState(null)
  const [tab, setTab] = useState('fixtures')
  useEffect(() => {
    let live = true
    Promise.all([getLeague(), listTeams(), listFixtures(), getTable()]).then(([league, teams, fixtures, table]) => live && setData({ league, teams, fixtures, table }))
    return () => { live = false }
  }, [])

  const view = useMemo(() => {
    if (!data) return null
    const { teams, fixtures } = data
    const next = upcomingOf(fixtures)
    // the next few match days, everywhere in the league
    const days = [...new Set(next.map((f) => kickoffDay(f.kickoff)))].slice(0, 3)
    const round = next.filter((f) => days.includes(kickoffDay(f.kickoff)))
    const clubs = Object.values(teams).sort((a, b) => String(a.name).localeCompare(String(b.name)))
    return { star: next[0], round: round.slice(1), results: resultsOf(fixtures).slice(0, 12), clubs }
  }, [data])

  if (!data) return <section className={`sp ${embedded ? 'sp--embedded' : ''}`}><div className="sp-next sp-skel" aria-busy="true" /></section>
  const { league, teams, table } = data
  if (!league) return <section className={`sp ${embedded ? 'sp--embedded' : ''}`}><EmptyState icon={<SportSoccerRegular />} title="Football is on its way">Nigerian league fixtures, results and the table are coming soon.</EmptyState></section>
  const star = view.star

  return (
    <section className={`sp ${embedded ? 'sp--embedded' : ''}`}>
      {!embedded && <SEO fullTitle={`${league.name} ${league.season}: Fixtures, Results & Table | Wanda`} description={`${league.short} fixtures with kick-off times, results, the table and all ${view.clubs.length} clubs across Nigeria.`} />}

      {!embedded && <JsonLd data={[view.star, ...view.round].filter(Boolean).slice(0, 12).map((f) => matchLd(f, teams, league)).filter(Boolean)} />}

      <header className="sp-head">
        <span className="sp-head-tag"><SportSoccerRegular /> {league.short} {league.season}</span>
        {embedded ? <h2>Nigerian football</h2> : <h1>Nigerian football</h1>}
        <p>{view.clubs.length} clubs across Nigeria. Fixtures, results and the table, in Nigerian time.</p>
      </header>

      {star && (
        <div className="sp-next">
          {league.photo && <img className="sp-next-bg" src={league.photo} alt="" aria-hidden="true" />}
          <span className="sp-next-label">Next match</span>
          <Link to={`/sports/match/${star.id}`} className="sp-vs">
            <span className="sp-side"><ClubMark team={teams[star.home]} size="lg" /><b>{teams[star.home]?.name}</b></span>
            <span className="sp-mid"><small>{kickoffDay(star.kickoff)}</small><strong>{kickoffTime(star.kickoff)}</strong><small>Nigerian time</small></span>
            <span className="sp-side"><ClubMark team={teams[star.away]} size="lg" /><b>{teams[star.away]?.name}</b></span>
          </Link>
          <div className="sp-next-foot">
            <span>{star.venue || 'Venue to be announced'}</span>
            <span className="sp-next-acts">
              <button type="button" onClick={() => matchIcs(star, teams)} aria-label="Add to calendar"><CalendarAddRegular /></button>
              {star.venue && <a href={mapsFor(star.venue)} target="_blank" rel="noopener noreferrer" aria-label="Directions"><DirectionsRegular /></a>}
            </span>
          </div>
        </div>
      )}

      <div className="sp-tabs" role="tablist">
        {[['fixtures', 'Fixtures'], ['results', 'Results'], ['table', 'Table']].map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>
        ))}
      </div>

      {tab === 'fixtures' && (view.round.length > 0
        ? <div className="sp-grid">{view.round.map((f) => <MatchCard key={f.id} f={f} teams={teams} />)}</div>
        : <p className="sp-empty">The next fixtures are to be announced. Check back here soon.</p>)}
      {tab === 'results' && (view.results.length > 0
        ? <div className="sp-grid">{view.results.map((f) => <MatchCard key={f.id} f={f} teams={teams} />)}</div>
        : <p className="sp-empty">No results yet this season.</p>)}
      {tab === 'table' && (table.length > 0 ? <LeagueTable rows={table} teams={teams} /> : <p className="sp-empty">The table is to be announced. Check back here soon.</p>)}

      {view.clubs.length > 0 && (
        <section className="sp-sec">
          <h2>The clubs <small>{view.clubs.length}</small></h2>
          <div className="sp-clubs">
            {view.clubs.map((t) => (
              <Link key={t.slug} to={`/sports/team/${t.slug}`} className="sp-club">
                {t.logo && <img className="sp-club-bg" src={t.logo} alt="" aria-hidden="true" />}
                <ClubMark team={t} size="lg" />
                <b>{t.name}</b>
                <small>{t.city || (t.stadium ? t.stadium.replace(/\s*\(.*?\)/, '').split(',')[0] : '')}</small>
              </Link>
            ))}
          </div>
        </section>
      )}

      <p className="sp-fine">Kick-off times are Nigerian time (WAT). When a fixture moves, we update it here.</p>
      <SourceNote>
        {(league.source_urls || []).length > 0 && <p>Fixtures, results and the table from {league.source_urls.map((u, i) => <span key={u}>{i > 0 && ', '}<a href={u} target="_blank" rel="noopener noreferrer">{u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</a></span>)}{league.checked_on ? `, checked ${new Date(`${league.checked_on}T12:00:00`).toLocaleDateString('en-NG', { day: 'numeric', month: 'long' })}` : ''}.</p>}
        {league.photo_credit && <p>Photo: <a href={league.photo_source} target="_blank" rel="noopener noreferrer">{league.photo_credit}</a>.</p>}
      </SourceNote>
      {embedded && <Link to="/sports" className="sp-all">Open football <ChevronRightRegular /></Link>}
    </section>
  )
}
