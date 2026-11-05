import { useState } from 'react'
import { FireFilled, GiftRegular, CheckmarkCircleFilled, WeatherSnowflakeRegular, FlashRegular, PaintBrushRegular, RibbonRegular } from '@fluentui/react-icons'
import { getXPData, DAILY_REWARDS, getRewardsData, claimDailyReward, canClaimToday } from '../../engine/xp.js'
import Mascot from '../Mascot.jsx'
import './dailyRewards.css'

const REWARD_ICONS = { xp: <FlashRegular />, freeze: <WeatherSnowflakeRegular />, skin: <PaintBrushRegular />, badge: <RibbonRegular /> }

/** Your streak and the seven daily rewards, on the Games page. */
export default function DailyRewards({ streak }) {
  const [xp, setXp] = useState(getXPData)
  const [rewards, setRewards] = useState(getRewardsData)
  const [canClaim, setCanClaim] = useState(canClaimToday)
  const [claimed, setClaimed] = useState(null)
  const days = streak ?? xp.streakDays ?? 0
  const nextDay = (rewards.currentDay || 0) % DAILY_REWARDS.length
  const nextReward = DAILY_REWARDS[nextDay]

  function claim() {
    const r = claimDailyReward()
    if (r.alreadyClaimed) return
    setClaimed(r); setCanClaim(false); setRewards(getRewardsData()); setXp(getXPData())
  }

  return (
    <section className="dr" id="rewards" aria-labelledby="dr-title">
      <header className="dr-head">
        <span className="dr-fire" aria-hidden="true"><FireFilled /></span>
        <span className="dr-title">
          <b id="dr-title">{days} day streak{xp.streakFreezes > 0 && <em><WeatherSnowflakeRegular /> {xp.streakFreezes} freeze{xp.streakFreezes > 1 ? 's' : ''}</em>}</b>
          <small>Play every day for your daily reward. Day 7 pays a badge and 200 XP.</small>
        </span>
      </header>
      <ol className="dr-days">
        {DAILY_REWARDS.map((r, i) => {
          const day = i + 1
          const done = rewards.claimedDays?.includes(day)
          const today = !done && canClaim && day === (rewards.currentDay || 0) + 1
          return (
            <li key={day} title={r.label} className={`dr-day ${done ? 'done' : ''} ${today ? 'today' : ''}`} aria-label={`Day ${day}: ${r.label}${done ? ', claimed' : today ? ', ready today' : ''}`}>
              <small>Day {day}</small>
              <i aria-hidden="true">{done ? <CheckmarkCircleFilled /> : REWARD_ICONS[r.type] || <GiftRegular />}</i>
            </li>
          )
        })}
      </ol>
      {nextReward && <p className="dr-next">{canClaim ? 'Today' : 'Tomorrow'}: <b>Day {nextDay + 1}, {nextReward.label}</b></p>}
      {canClaim
        ? <button type="button" className="ui-btn ui-btn--gold dr-claim" onClick={claim}><GiftRegular /> Claim today’s reward</button>
        : <p className="dr-note" role="status">{claimed ? <><Mascot mood="cheer" size={36} /> {claimed.reward.label} claimed{claimed.xpAwarded ? ` · +${claimed.xpAwarded} XP` : ''}</> : 'Today’s reward is claimed. Come back tomorrow for the next one.'}</p>}
    </section>
  )
}
