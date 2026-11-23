import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { DismissRegular, CheckmarkCircleFilled, DismissCircleFilled, FireFilled } from '@fluentui/react-icons'
import { todaysQuestion, dropSeenToday, markDropSeen, dropDone, answerDrop } from '../lib/play.js'
import { trackFeature } from '../lib/analytics.js'
import './playday.css'

/** The Login Drop: one Lagos question, the first time Wanda opens each day. 3 seconds, a streak, XP. */
export default function LoginDrop({ signedIn }) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(null)
  const [reward, setReward] = useState(null)
  const [q] = useState(() => todaysQuestion())

  useEffect(() => {
    if (dropSeenToday()) return undefined
    let live = true
    const t = setTimeout(async () => {
      if (signedIn && (await dropDone())) { markDropSeen(); return }
      if (live) { setOpen(true); markDropSeen(); trackFeature('drop.show') }
    }, 1400)
    return () => { live = false; clearTimeout(t) }
  }, [signedIn])

  if (!open) return null
  const right = picked !== null && picked === q.correct
  async function pick(choice) {
    if (picked !== null) return
    setPicked(choice)
    trackFeature('drop.answer', { correct: choice === q.correct })
    if (signedIn) setReward(await answerDrop(q, choice === q.correct))
  }

  return (
    <div className="pl-back" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false) }}>
      <div className="pl-drop" role="dialog" aria-modal="true" aria-label="Today’s question">
        <div className="pl-drop-top">
          <img src="/images/sites/lekki-conservation_image_1.jpg" alt="" />
          <button type="button" className="pl-x" aria-label="Close" onClick={() => setOpen(false)}><DismissRegular /></button>
          <span className="pl-kick">TODAY’S QUESTION</span>
        </div>
        <div className="pl-drop-body">
          <p className="pl-q">{q.question}</p>
          <div className="pl-choices">
            {q.choices.map((c) => {
              const state = picked === null ? '' : c === q.correct ? 'right' : c === picked ? 'wrong' : 'dim'
              return (
                <button key={c} type="button" className={`pl-choice ${state}`} disabled={picked !== null} onClick={() => pick(c)}>
                  <span>{c}</span>
                  {state === 'right' && <CheckmarkCircleFilled aria-hidden="true" />}
                  {state === 'wrong' && <DismissCircleFilled aria-hidden="true" />}
                </button>
              )
            })}
          </div>
          {picked !== null && (
            <div className="pl-result">
              <p className="pl-verdict">{right ? 'You got it!' : 'Not quite.'}</p>
              {q.funFact && <p className="pl-fact">{q.funFact}</p>}
              {signedIn ? (
                <div className="pl-reward">
                  {reward?.ok ? <><b>+{reward.xp} XP</b><span><FireFilled aria-hidden="true" /> Day {reward.streak} streak</span></>
                    : reward?.reason === 'already_today' ? <span>Already counted today</span> : reward ? null : <span>Saving…</span>}
                </div>
              ) : (
                <Link to="/auth?redirect=%2F" className="ui-btn ui-btn--gold pl-cta" onClick={() => setOpen(false)}>Sign in to keep a streak and earn XP</Link>
              )}
              <button type="button" className="pl-done" onClick={() => setOpen(false)}>Done</button>
            </div>
          )}
          {picked === null && <p className="pl-note">A new question every day. Answer to keep your streak.</p>}
        </div>
      </div>
    </div>
  )
}
