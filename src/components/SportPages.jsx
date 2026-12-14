import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeftRegular, ShareRegular, CalendarAddRegular, DirectionsRegular, SportSoccerRegular } from '@fluentui/react-icons'
import { getLeague, listTeams, listFixtures, getTable, getFixture, upcomingOf, kickoffDay, kickoffTime, kickoffLong, matchIcs, mapsFor } from '../lib/sports.js'
import { shareLink } from '../lib/share.js'
import { goBack } from '../lib/nav.js'
import { EmptyState } from './ui/index.jsx'
import { ClubMark, MatchCard } from './Sports.jsx'
import SourceNote from './SourceNote.jsx'
import SEO from './SEO.jsx'
import JsonLd from './JsonLd.jsx'
import { matchLd } from '../lib/jsonld.js'
import './movies.css'
import './sports.css'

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
  const { teams, fixtures, league } = d
  const h = teams[f.home], a = teams[f.away]
  const played = f.home_score !== null && f.home_score !== undefined
  const title = `${h?.name || f.home} v ${a?.name || f.away}`
  const share = () => shareLink({ title, text: `${title}, ${kickoffDay(f.kickoff)} ${kickoffTime(f.kickoff)}. On Wanda:`, url: `https://visitnaija.online/sports/match/${f.id}` })

  return (
    <article className="spm">
      <SEO title={`${title}: ${played ? 'result' : `${kickoffDay(f.kickoff)}, ${kickoffTime(f.kickoff)}`} (${league?.short || 'NPFL'})`} description={`${title} in the ${league?.name || 'NPFL'}${f.venue ? ` at ${f.venue}` : ''}. ${played ? `Full time: ${f.home_score}-${f.away_score}.` : `Kick-off ${kickoffLong(f.kickoff)}, ${kickoffTime(f.kickoff)} Nigerian time.`}`} />
      <JsonLd data={matchLd(f, teams, league)} />
      <section className="spm-top">
        {league?.photo && <img className="spm-bg" src={league.photo} alt="" aria-hidden="true" />}
        <button className="mvd-round mvd-back" aria-label="Back" onClick={() => goBack(navigate, '/sports')}><ArrowLeftRegular /></button>
        <button className="mvd-round mvd-share" aria-label="Share" onClick={share}><ShareRegular /></button>
        <div className="spm-in">
          <span className="sp-eyebrow">{league?.short || 'NPFL'} {league?.season}</span>
          <h1 className="sr-only">{title}</h1>
          <div className="spm-vs">
            <Link to={`/sports/team/${f.home}`} className="sp-side"><ClubMark team={h} size="xl" /><b>{h?.name || f.home}</b></Link>
            <span className="sp-mid">
              {played ? <strong className="spm-score">{f.home_score} - {f.away_score}</strong> : <strong>{kickoffTime(f.kickoff)}</strong>}
              <small>{f.status === 'postponed' ? 'Postponed' : played ? 'Full time' : kickoffDay(f.kickoff)}</small>
            </span>
            <Link to={`/sports/team/${f.away}`} className="sp-side"><ClubMark team={a} size="xl" /><b>{a?.name || f.away}</b></Link>
          </div>
          <p className="spm-meta">{kickoffLong(f.kickoff)}{!played && ` · ${kickoffTime(f.kickoff)} Nigerian time`}</p>
          <p className="spm-ground"><b>{f.venue ? f.venue.split(',')[0] : 'Ground to be confirmed'}</b><small>{f.venue?.includes(',') ? f.venue.split(',').slice(1).join(',').trim() : h?.city}{h?.name ? ` · ${h.name}'s home ground` : ''}</small></p>
          {!played && f.status !== 'postponed' && (
            <div className="mvd-ctas">
              <button type="button" className="mvd-cta mvd-cta--gold" onClick={() => matchIcs(f, teams)}><CalendarAddRegular /> Add to calendar</button>
              {f.venue && <a className="mvd-cta" href={mapsFor(f.venue)} target="_blank" rel="noopener noreferrer"><DirectionsRegular /> Directions</a>}
            </div>
          )}
        </div>
      </section>

      <div className="spm-body">
        {(() => { const more = upcomingOf(fixtures).filter((x) => x.id !== f.id && [x.home, x.away].some((t) => t === f.home || t === f.away)).slice(0, 8); return more.length > 0 && (
          <section className="sp-sec">
            <h2>Next for these clubs</h2>
            <div className="sp-row">{more.map((x) => <MatchCard key={x.id} f={x} teams={teams} />)}</div>
          </section>
        ) })()}
        {!played && <p className="sp-fine">NPFL fixtures sometimes move. We update this page as soon as they do.</p>}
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
  const { teams, league } = d
  const t = teams[slug]
  if (!t) return <EmptyState icon={<SportSoccerRegular />} title="We couldn’t find this club" action={<Link to="/sports" className="ui-btn ui-btn--primary">See the league</Link>} />
  const next = upcomingOf(mine)
  const share = () => shareLink({ title: t.name, text: `${t.name}: next matches on Wanda:`, url: `https://visitnaija.online/sports/team/${slug}` })

  return (
    <article className="spm">
      <SEO title={`${t.name}${t.nickname ? `, ${t.nickname}` : ''}: story, home ground and next matches`} description={(t.story || `${t.name}, ${t.city}. Next matches with kick-off times.`).slice(0, 160)} image={t.logo || undefined} />
      <JsonLd data={{
        '@context': 'https://schema.org', '@type': 'SportsTeam', name: t.name, sport: 'Football', url: `https://visitnaija.online/sports/team/${slug}`,
        ...(t.nickname ? { alternateName: t.nickname } : {}), ...(t.logo ? { logo: t.logo.startsWith('/') ? `https://visitnaija.online${t.logo}` : t.logo } : {}), ...(t.story ? { description: t.story.slice(0, 300) } : {}),
        ...(t.city ? { location: { '@type': 'Place', name: t.city, address: { '@type': 'PostalAddress', addressLocality: t.city, addressCountry: 'NG' } } } : {}),
        memberOf: { '@type': 'SportsOrganization', name: league?.name || 'Nigeria Premier Football League' },
      }} />
      <section className="spm-top">
        {t.logo ? <img className="spm-bg spm-bg--crest" src={t.logo} alt="" aria-hidden="true" /> : league?.photo && <img className="spm-bg" src={league.photo} alt="" aria-hidden="true" />}
        <button className="mvd-round mvd-back" aria-label="Back" onClick={() => goBack(navigate, '/sports')}><ArrowLeftRegular /></button>
        <button className="mvd-round mvd-share" aria-label="Share" onClick={share}><ShareRegular /></button>
        <div className="spm-in spm-in--club">
          <ClubMark team={t} size="xxl" />
          <h1>{t.name}</h1>
          {t.nickname && <p className="spm-nick">{t.nickname}</p>}
          <div className="spm-stats">
            {t.founded && <span><b>{t.founded}</b><small>Founded</small></span>}
            <span><b>{t.city}</b><small>{t.state ? `${t.state} State` : 'Home'}</small></span>
            <span><b>{(t.stadium || 'To be confirmed').split(/[,(]/)[0].trim()}</b><small>Home ground</small></span>
          </div>
        </div>
      </section>

      <div className="spm-body">
        {next.length > 0 && (
          <section className="sp-sec">
            <h2>Next matches</h2>
            <div className="sp-row">{next.slice(0, 8).map((f) => <MatchCard key={f.id} f={f} teams={teams} />)}</div>
          </section>
        )}
        {t.story && (
          <section className="sp-sec sp-story">
            <h2>The story</h2>
            <p>{t.story}</p>
          </section>
        )}
        <Sources league={league} />
      </div>
    </article>
  )
}
