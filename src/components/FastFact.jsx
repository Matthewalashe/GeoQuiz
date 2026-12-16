import { useEffect, useMemo, useState } from 'react'
import { LightbulbFilled, CheckmarkCircleFilled, DismissCircleFilled } from '@fluentui/react-icons'
import { factFor } from '../lib/play.js'
import { trackFeature } from '../lib/analytics.js'
import { markSeen } from '../lib/seen.js'
import './playday.css'

/** A Fast Fact in search: a question about what you searched for. */
export default function FastFact({ query }) {
  const q = useMemo(() => factFor(query), [query])
  const [state, setState] = useState({ id: null, picked: null })
  useEffect(() => { if (q?.id) markSeen([q.id]) }, [q?.id])
  if (!q) return null
  const picked = state.id === q.id ? state.picked : null
  function pick(choice) {
    if (picked !== null) return
    setState({ id: q.id, picked: choice })
    trackFeature('fact.answer', { correct: choice === q.correct })
  }
  return (
    <section className="pl-fact-card" aria-label="Fast Fact">
      <p className="pl-fact-kick"><LightbulbFilled aria-hidden="true" /> FAST FACT</p>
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
      {picked !== null && q.funFact && (
        <div className="pl-fact-after"><p className="pl-fact">{q.funFact}</p></div>
      )}
    </section>
  )
}
