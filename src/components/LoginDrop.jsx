import { useEffect, useRef, useState } from 'react'
import { busyScreen, claimPrompt } from '../lib/prompts.js'
import { useWatching } from '../lib/watching.js'
import { Link } from 'react-router-dom'
import { DismissRegular, CheckmarkCircleFilled, DismissCircleFilled, FireFilled, ArrowRightRegular } from '@fluentui/react-icons'
import { todaysQuestion, dropSeenToday, markDropSeen, dropDone, answerDrop } from '../lib/play.js'
import { trackFeature } from '../lib/analytics.js'
import { syncSeen, markSeen } from '../lib/seen.js'
import './playday.css'

// Offer the question 10 seconds after Wanda opens, on whatever page someone is on.
const DELAY = 10000

/**
 * Today's question: a small card that floats over the app, never a screen-filling modal. It can
 * be closed at any time, shows once a day, waits while `paused` (games, sign-in, payments) and
 * after an answer offers a full game.
 */
export default function LoginDrop({ signedIn, paused: held = false }) {
  const watching = useWatching() // nothing pops up over a film
  const paused = held || watching
  const [due, setDue] = useState(false)
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(null)
  const [reward, setReward] = useState(null)
  const [q, setQ] = useState(null)
  const card = useRef(null)
  const shown = useRef(null)
  const signed = useRef(signedIn)
  useEffect(() => { signed.current = signedIn }, [signedIn])

  useEffect(() => {
    if (dropSeenToday()) return undefined
    const t = setTimeout(() => setDue(true), DELAY)
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!due || paused || open || dropSeenToday()) return undefined
    let live = true
    ;(async () => {
      if (signed.current && (await dropDone())) { markDropSeen(); return }
      await syncSeen() // pick a question this player has never seen, on any device
      if (!live || dropSeenToday()) return
      // one prompt a visit: if another card already asked something, today's question waits for the next visit
      // busy writing a post or in a sheet: ask again a little later
      if (busyScreen()) { setDue(false); setTimeout(() => setDue(true), 8000); return }
      if (!claimPrompt('drop')) return
      const pick = todaysQuestion()
      setQ(pick); setOpen(true); markDropSeen(); markSeen([pick.id]); trackFeature('drop.show')
    })()
    return () => { live = false }
  }, [due, paused, open])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // after an answer, bring the answer and what comes next into view inside the card
  useEffect(() => {
    if (picked === null || !card.current || !shown.current) return
    card.current.scrollTo({ top: Math.max(0, shown.current.offsetTop - 16), behavior: 'smooth' })
  }, [picked])

  if (!open || paused || !q) return null
  const right = picked !== null && picked === q.correct
  function close() { setOpen(false) }
  async function pick(choice) {
    if (picked !== null) return
    setPicked(choice)
    trackFeature('drop.answer', { correct: choice === q.correct })
    if (signedIn) setReward(await answerDrop(q, choice === q.correct))
  }

  return (
    <aside className="pl-drop" role="dialog" aria-label="Today’s question" ref={card}>
      <div className="pl-drop-head">
        <span className="pl-kick">TODAY’S QUESTION</span>
        <button type="button" className="pl-x" aria-label="Close" onClick={close}><DismissRegular /></button>
      </div>
      <p className="pl-q">{q.question}</p>
      <div className="pl-choices" ref={shown}>
        {q.choices.filter((c) => picked === null || c === q.correct || c === picked).map((c) => {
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
      {picked === null ? (
        <p className="pl-note">One question a day. Close it any time.</p>
      ) : (
        <div className="pl-result">
          <p className="pl-verdict">{right ? 'You got it!' : 'Not quite.'}</p>
          {q.funFact && <p className="pl-fact">{q.funFact}</p>}
          {signedIn ? (
            reward?.ok ? <p className="pl-reward"><b>+{reward.xp} XP</b><span><FireFilled aria-hidden="true" /> Day {reward.streak} streak</span></p>
              : reward?.reason === 'already_today' ? <p className="pl-note">Already counted today.</p> : null
          ) : (
            <p className="pl-note"><Link to="/auth?redirect=%2F" className="pl-link" onClick={close}>Sign in</Link> to keep a streak and earn XP.</p>
          )}
          <div className="pl-next">
            <Link to="/trivia?play=mixed" className="ui-btn ui-btn--gold pl-go" onClick={() => { trackFeature('drop.continue'); close() }}>Continue <ArrowRightRegular /></Link>
            <button type="button" className="pl-done" onClick={close}>Done for today</button>
          </div>
        </div>
      )}
    </aside>
  )
}
