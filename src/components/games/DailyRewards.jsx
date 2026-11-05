import { useState } from 'react'
import { FireFilled, CheckmarkRegular } from '@fluentui/react-icons'
import { getXPData, DAILY_REWARDS, getRewardsData, claimDailyReward, canClaimToday } from '../../engine/xp.js'
import './dailyRewards.css'

/**
 * Your streak and this week's daily rewards, in one compact row on the Games page:
 * the streak, today's reward and a Claim button, over a 7-step bar for the week.
 */
export default function DailyRewards({ streak }) {
  const [xp, setXp] = useState(getXPData)
  const [rewards, setRewards] = useState(getRewardsData)
  const [canClaim, setCanClaim] = useState(canClaimToday)
  const [justGot, setJustGot] = useState(null)
  const days = streak ?? xp.streakDays ?? 0
  const step = (rewards.currentDay || 0) % DAILY_REWARDS.length // the next reward's index
  const next = DAILY_REWARDS[step]

  function claim() {
    const r = claimDailyReward()
    if (r.alreadyClaimed) return
    setJustGot(r); setCanClaim(false); setRewards(getRewardsData()); setXp(getXPData())
  }

  return (
    <section className="dr" id="rewards" aria-label="Daily rewards">
      <span className="dr-fire" aria-hidden="true"><FireFilled /></span>
      <span className="dr-text">
        <b>{days}-day streak</b>
        <small>{justGot ? `${justGot.reward.label} added` : canClaim ? `Today: ${next?.label}` : `Tomorrow: ${next?.label}`}</small>
      </span>
      {canClaim
        ? <button type="button" className="dr-claim" onClick={claim}>Claim</button>
        : <span className="dr-done"><CheckmarkRegular /> Claimed</span>}
      <ol className="dr-week" aria-label={`Day ${canClaim ? step + 1 : step || 7} of 7`}>
        {DAILY_REWARDS.map((r, i) => {
          const done = rewards.claimedDays?.includes(i + 1)
          const today = canClaim && i === step
          return <li key={i} className={done ? 'done' : today ? 'today' : ''} title={`Day ${i + 1}: ${r.label}`} />
        })}
      </ol>
    </section>
  )
}
