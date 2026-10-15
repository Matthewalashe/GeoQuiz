import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeftRegular, FireFilled, GiftRegular, CheckmarkCircleFilled, LockClosedRegular, WeatherSnowflakeRegular,
  ImageMultipleRegular, EarthRegular, TrophyRegular, PlayRegular, FlashRegular, PaintBrushRegular, RibbonRegular,
} from '@fluentui/react-icons'
import { getXPData, getLevel, getLevelProgress, getCurrentLeague, DAILY_REWARDS, getRewardsData, claimDailyReward, canClaimToday } from '../engine/xp.js'
import { getExplorationPercent } from '../engine/exploration.js'
import { cardCount, POSTCARDS } from '../world/game/album.js'
import { goBack } from '../lib/nav.js'
import Mascot from './Mascot.jsx'
import './journey.css'

// The road from your first game to Grandmaster: a stop for each milestone level
const STOPS = [
  [1, 'Tafawa Balewa Square'], [2, 'Third Mainland Bridge'], [3, 'Lekki Toll Gate'], [4, 'National Theatre'], [5, 'Eko Atlantic'],
  [6, 'Badagry'], [7, 'Ikoyi'], [8, 'Computer Village'], [9, 'Makoko'], [10, 'Victoria Island'], [12, 'Apapa'], [14, 'Obalende'],
  [16, 'Ikeja'], [18, 'Ajah'], [20, 'Lagos Island'], [23, 'Banana Island'], [26, 'Elegushi Beach'], [30, 'Aso Rock'],
  [35, 'Zuma Rock'], [40, 'Cross River'], [45, 'Yankari'], [50, 'Grandmaster'],
].map(([level, name]) => ({ level, name }))
const REWARD_ICONS = { xp: <FlashRegular />, freeze: <WeatherSnowflakeRegular />, skin: <PaintBrushRegular />, badge: <RibbonRegular /> }

/** Game journey: streak and daily rewards, the road of levels, postcards and exploration. */
export default function GameJourney({ profile }) {
  const navigate = useNavigate()
  const [xp, setXp] = useState(getXPData)
  const total = profile?.total_xp ?? xp.totalXP ?? 0
  const level = getLevel(total)
  const pct = Math.round(getLevelProgress(total) * 100)
  const league = getCurrentLeague(total)
  const [rewards, setRewards] = useState(getRewardsData)
  const [canClaim, setCanClaim] = useState(canClaimToday)
  const [claimed, setClaimed] = useState(null)
  const hereRef = useRef(null)
  const current = STOPS.reduce((acc, s, i) => (level >= s.level ? i : acc), 0)

  useEffect(() => {
    const on = () => setXp(getXPData())
    window.addEventListener('wanda:xp-changed', on)
    hereRef.current?.scrollIntoView({ block: 'center' })
    return () => window.removeEventListener('wanda:xp-changed', on)
  }, [])

  function claim() {
    const r = claimDailyReward()
    if (r.alreadyClaimed) return
    setClaimed(r); setCanClaim(false); setRewards(getRewardsData()); setXp(getXPData())
  }

  return (
    <section className="jr">
      <header className="jr-top">
        <button className="cv-icon" aria-label="Back" onClick={() => goBack(navigate, '/play')}><ArrowLeftRegular /></button>
        <h1>Game journey</h1>
        <Link to="/play" className="ui-btn ui-btn--gold"><PlayRegular /> Play</Link>
      </header>

      <div className="jr-hero">
        <span>
          <small>{league?.name || 'Bronze'} league</small>
          <b>Level {level}</b>
          <span className="jr-bar"><i style={{ width: `${pct}%` }} /></span>
          <small>{total.toLocaleString('en-NG')} XP · {pct}% of the way to level {level + 1}</small>
        </span>
        <span className="jr-streak"><FireFilled /><b>{xp.streakDays || 0}</b><small>day streak</small>
          {xp.streakFreezes > 0 && <em><WeatherSnowflakeRegular /> {xp.streakFreezes}</em>}</span>
      </div>

      <div className="jr-card">
        <div className="jr-card-head"><GiftRegular /><b>Daily rewards</b><small>Come back every day. Day 7 pays a badge and 200 XP.</small></div>
        <div className="jr-days">
          {DAILY_REWARDS.map((r, i) => {
            const day = i + 1
            const done = rewards.claimedDays?.includes(day)
            const next = !done && day === (rewards.currentDay || 0) + 1
            return (
              <span key={day} className={`jr-day ${done ? 'done' : ''} ${next && canClaim ? 'today' : ''}`}>
                <small>Day {day}</small>
                <i>{done ? <CheckmarkCircleFilled /> : REWARD_ICONS[r.type] || <GiftRegular />}</i>
                <small>{r.label}</small>
              </span>
            )
          })}
        </div>
        {canClaim
          ? <button className="ui-btn ui-btn--gold jr-claim" onClick={claim}><GiftRegular /> Claim today’s reward</button>
          : <p className="jr-note">{claimed ? <><Mascot mood="cheer" size={40} /> {claimed.reward.label} claimed{claimed.xpAwarded ? ` · +${claimed.xpAwarded} XP` : ''}</> : 'Today’s reward is claimed. See you tomorrow.'}</p>}
      </div>

      <div className="jr-pair">
        <Link to="/world" className="jr-mini"><ImageMultipleRegular /><b>{cardCount()}/{POSTCARDS.length}</b><small>postcards collected</small></Link>
        <Link to="/explore" className="jr-mini"><EarthRegular /><b>{getExplorationPercent()}%</b><small>of Lagos explored</small></Link>
      </div>

      <h2 className="jr-h">The road to Grandmaster</h2>
      <ol className="jr-road">
        {STOPS.map((s, i) => {
          const state = i < current ? 'done' : i === current ? 'here' : 'locked'
          return (
            <li key={s.level} className={`jr-stop ${state}`} style={{ '--shift': `${Math.sin(i * 0.9) * 32}%` }} ref={state === 'here' ? hereRef : undefined}>
              <span className="jr-node">{state === 'done' ? <CheckmarkCircleFilled /> : state === 'here' ? <TrophyRegular /> : <LockClosedRegular />}</span>
              <span className="jr-label"><b>{s.name}</b><small>Level {s.level}</small></span>
              {state === 'here' && <Mascot mood="wave" size={58} className="jr-dafe" />}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
