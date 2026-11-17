import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftRegular, ShareRegular, CalendarAddRegular, DirectionsRegular, SportSoccerRegular, OpenRegular } from '@fluentui/react-icons'
import { getLeague, listTeams, listFixtures, getTable, getFixture, upcomingOf, resultsOf, kickoffDay, kickoffTime, kickoffLong, matchIcs, ordinal, mapsFor } from '../lib/sports.js'
import { shareLink } from '../lib/share.js'
import { goBack } from '../lib/nav.js'
import { EmptyState } from './ui/index.jsx'
import { ClubMark, MatchCard, LeagueTable } from './Sports.jsx'
import SourceNote from './SourceNote.jsx'
import SEO from './SEO.jsx'
import './movies.css'
import './sports.css'

/** W, D or L for a club in a played match. */
const outcome = (f, slug) => {
  const us = f.home === slug ? f.home_score : f.away_score, them = f.home === slug ? f.away_score : f.home_score
  return us > them ? 'W' : us < them ? 'L' : 'D'
}
function Form({ fixtures, slug }) {
  const last = resultsOf(fixtures.filter((f) => f.home === slug || f.away === slug)).slice(0, 5).reverse()
  if (!last.length) return null
  return <span className="sp-form" aria-label={`Last ${last.length}: ${last.map((f) => outcome(f, slug)).join(' ')}`}>{last.map((f) => { const o = outcome(f, slug); return <i key={f.id} className={o}>{o}</i> })}</span>
}

function useLeague() {
  const [d, setD] = useState(null)
  useEffect(() => {
    let live = true
    Promise.all([getLeague(), listTeams(), listFixtures(), getTable()]).then(([league, teams, fixtures, table]) => live && setD({ league, teams, fixtures, table }))
    return () => { live = false }
  }, [])
  return d
}

function Sources({ league }) {
  return (
    <SourceNote>
      {(league?.source_urls || []).length > 0 && <p>Fixtures, results and the table from {league.source_urls.map((u, i) => <span key={u}>{i > 0 && ', '}<a href={u} target="_blank" rel="noopener noreferrer">{u.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}</a></span>)}.</p>}
      <p>Club names are shown as initials: crests belong to the clubs.</p>
    </SourceNote>
  )
}

/** /sports/match/:id: one NPFL match. */
export function SportMatch() {
  const { id } = useParams()
  const navigate = useNavigate()
  const d = useLeague()
  const [f, setF] = useState(undefined)
  useEffect(() => { let live = true; getFixture(id).then((row) => live && setF(row)); return () => { live = false } }, [id])

  if (f === undefined || !d) return <div className="spm"><div className="spm-top sp-skel" /></div>
  if (!f) return <EmptyState icon={<SportSoccerRegular />} title="We couldn’t find this match" action={<Link to="/sports" className="ui-btn ui-btn--primary">See fixtures</Link>} />
  const { teams, fixtures, table, league } = d
  const h = teams[f.home], a = teams[f.away]
  const played = f.home_score !== null && f.home_score !== undefined
  const pos = Object.fromEntries(table.map((r) => [r.team, r]))
  const title = `${h?.name || f.home} v ${a?.name || f.away}`
  const share = () => shareLink({ title, text: `${title}, ${kickoffDay(f.kickoff)} ${kickoffTime(f.kickoff)}. On Wanda:`, url: `https://visitnaija.online/sports/match/${f.id}` })

  return (
    <article className="spm">
      <SEO title={`${title}: ${played ? 'result' : `${kickoffDay(f.kickoff)}, ${kickoffTime(f.kickoff)}`} (${league?.short || 'NPFL'})`} description={`${title} in the ${league?.name || 'NPFL'}${f.venue ? ` at ${f.venue}` : ''}. ${played ? `Full time: ${f.home_score}-${f.away_score}.` : `Kick-off ${kickoffLong(f.kickoff)}, ${kickoffTime(f.kickoff)} Lagos time.`}`} />
      <section className="spm-top">
        {league?.photo && <img className="spm-bg" src={league.photo} alt="" aria-hidden="true" />}
        <button className="mvd-round mvd-back" aria-label="Back" onClick={() => goBack(navigate, '/sports')}><ArrowLeftRegular /></button>
        <button className="mvd-round mvd-share" aria-label="Share" onClick={share}><ShareRegular /></button>
        <div className="spm-in">
          <span className="sp-eyebrow">{league?.short || 'NPFL'} {league?.season}</span>
          <div className="spm-vs">
            <Link to={`/sports/team/${f.home}`} className="sp-side"><ClubMark team={h} size="xl" /><b>{h?.name || f.home}</b>{pos[f.home] && <small>{ordinal(pos[f.home].pos)}</small>}</Link>
            <span className="sp-mid">
              {played ? <strong className="spm-score">{f.home_score} - {f.away_score}</strong> : <strong>{kickoffTime(f.kickoff)}</strong>}
              <small>{f.status === 'postponed' ? 'Postponed' : played ? 'Full time' : kickoffDay(f.kickoff)}</small>
            </span>
            <Link to={`/sports/team/${f.away}`} className="sp-side"><ClubMark team={a} size="xl" /><b>{a?.name || f.away}</b>{pos[f.away] && <small>{ordinal(pos[f.away].pos)}</small>}</Link>
          </div>
          <p className="spm-meta">{kickoffLong(f.kickoff)}{!played && ` · ${kickoffTime(f.kickoff)} Lagos time`}{f.venue ? ` · ${f.venue}` : ''}</p>
          {!played && f.status !== 'postponed' && (
            <div className="mvd-ctas">
              <button type="button" className="mvd-cta mvd-cta--gold" onClick={() => matchIcs(f, teams)}><CalendarAddRegular /> Add to calendar</button>
              {f.venue && <a className="mvd-cta" href={mapsFor(f.venue)} target="_blank" rel="noopener noreferrer"><DirectionsRegular /> Directions</a>}
            </div>
          )}
        </div>
      </section>

      <div className="spm-body">
        <section className="sp-sec">
          <h2>Form</h2>
          <div className="spm-form">
            <span><ClubMark team={h} size="sm" /><b>{h?.name}</b><Form fixtures={fixtures} slug={f.home} /></span>
            <span><ClubMark team={a} size="sm" /><b>{a?.name}</b><Form fixtures={fixtures} slug={f.away} /></span>
          </div>
        </section>
        {table.length > 0 && (
          <section className="sp-sec">
            <h2>The table</h2>
            <LeagueTable rows={table} teams={teams} highlight={[f.home, f.away]} />
          </section>
        )}
        {!played && <p className="sp-fine">NPFL fixtures move often. Check with the clubs before you go.</p>}
        <Sources league={league} />
      </div>
    </article>
  )
}

/** /sports/team/:slug: one club this season. */
export function SportTeam() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const d = useLeague()
  const mine = useMemo(() => (d ? d.fixtures.filter((f) => f.home === slug || f.away === slug) : []), [d, slug])
  if (!d) return <div className="spm"><div className="spm-top sp-skel" /></div>
  const { teams, table, league } = d
  const t = teams[slug]
  if (!t) return <EmptyState icon={<SportSoccerRegular />} title="We couldn’t find this club" action={<Link to="/sports" className="ui-btn ui-btn--primary">See the league</Link>} />
  const row = table.find((r) => r.team === slug)
  const next = upcomingOf(mine), done = resultsOf(mine)
  const share = () => shareLink({ title: t.name, text: `${t.name} fixtures and results on Wanda:`, url: `https://visitnaija.online/sports/team/${slug}` })

  return (
    <article className="spm">
      <SEO title={`${t.name}: fixtures, results and table (${league?.short || 'NPFL'} ${league?.season || ''})`} description={`${t.name}${t.city ? `, ${t.city}` : ''}. Next matches with kick-off times in Lagos, results and where they sit in the ${league?.short || 'NPFL'} table.`} />
      <section className="spm-top">
        {league?.photo && <img className="spm-bg" src={league.photo} alt="" aria-hidden="true" />}
        <button className="mvd-round mvd-back" aria-label="Back" onClick={() => goBack(navigate, '/sports')}><ArrowLeftRegular /></button>
        <button className="mvd-round mvd-share" aria-label="Share" onClick={share}><ShareRegular /></button>
        <div className="spm-in spm-in--club">
          <ClubMark team={t} size="xxl" />
          <h1>{t.name}</h1>
          <p className="spm-meta">{[t.city, t.stadium].filter(Boolean).join(' · ')}</p>
          {row && (
            <div className="spm-stats">
              <span><b>{ordinal(row.pos)}</b><small>Position</small></span>
              <span><b>{row.pts}</b><small>Points</small></span>
              <span><b>{row.won}-{row.drawn}-{row.lost}</b><small>W-D-L</small></span>
              <span><b>{row.gf}:{row.ga}</b><small>Goals</small></span>
            </div>
          )}
          <Form fixtures={mine} slug={slug} />
          {row?.note && <p className="spm-note">{row.note}</p>}
        </div>
      </section>

      <div className="spm-body">
        {next.length > 0 && (
          <section className="sp-sec">
            <h2>Next matches</h2>
            <div className="sp-row">{next.slice(0, 8).map((f) => <MatchCard key={f.id} f={f} teams={teams} />)}</div>
          </section>
        )}
        {done.length > 0 && (
          <section className="sp-sec">
            <h2>Results</h2>
            <div className="sp-row">{done.map((f) => <MatchCard key={f.id} f={f} teams={teams} />)}</div>
          </section>
        )}
        {table.length > 0 && (
          <section className="sp-sec">
            <h2>The table</h2>
            <LeagueTable rows={table} teams={teams} highlight={[slug]} />
          </section>
        )}
        {t.wiki_url && <a className="mvp-wiki" href={t.wiki_url} target="_blank" rel="noopener noreferrer">More about {t.name} on Wikipedia <OpenRegular /></a>}
        <Sources league={league} />
      </div>
    </article>
  )
}
