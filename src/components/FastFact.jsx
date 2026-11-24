import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { LightbulbFilled, CheckmarkCircleFilled, DismissCircleFilled } from '@fluentui/react-icons'
import { factFor, answerFact } from '../lib/play.js'
import { trackFeature } from '../lib/analytics.js'
import { markSeen } from '../lib/seen.js'
import './playday.css'

/** A Fast Fact in search: a question about what you searched for, 50 Wanda Coins for a right answer. */
export default function FastFact({ query, signedIn }) {
  const q = useMemo(() => factFor(query), [query])
  const [state, setState] = useState({ id: null, picked: null, reward: null })
  useEffect(() => { if (q?.id) markSeen([q.id]) }, [q?.id])
  if (!q) return null
  const picked = state.id === q.id ? state.picked : null
  const reward = state.id === q.id ? state.reward : null
  async function pick(choice) {
    if (picked !== null) return
    setState({ id: q.id, picked: choice, reward: null })
    trackFeature('fact.answer', { correct: choice === q.correct })
    if (signedIn) { const r = await answerFact(q, choice === q.correct); setState({ id: q.id, picked: choice, reward: r }) }
  }
  return (
    <section className="pl-fact-card" aria-label="Fast Fact">
      <p className="pl-fact-kick"><LightbulbFilled aria-hidden="true" /> FAST FACT · 50 WANDA COINS</p>
      <p className="pl-q pl-q--sm">{q.question}</p>
      <div className="pl-choices pl-choices--grid">
        {q.choices.map((c) => {
          const s = picked === null ? '' : c === q.correct ? 'right' : c === picked ? 'wrong' : 'dim'
          return (
            <button key={c} type="button" className={`pl-choice ${s}`} disabled={picked !== null} onClick={() => pick(c)}>
              <span>{c}</span>{s === 'right' && <CheckmarkCircleFilled aria-hidden="true" />}{s === 'wrong' && <DismissCircleFilled aria-hidden="true" />}
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <div className="pl-fact-after">
          {q.funFact && <p className="pl-fact">{q.funFact}</p>}
          {!signedIn ? <Link to={`/auth?redirect=${encodeURIComponent('/search')}`} className="pl-link">Sign in to earn coins for answers</Link>
            : reward?.coins > 0 ? <p className="pl-won">+{reward.coins} Wanda Coins</p>
            : reward?.reason === 'already_answered' ? <p className="pl-meh">You’ve answered this one before.</p>
            : reward?.daily_limit ? <p className="pl-meh">That’s today’s five. More coins tomorrow.</p>
            : reward && picked !== q.correct ? <p className="pl-meh">No coins this time. Try another search.</p> : null}
        </div>
      )}
    </section>
  )
}
