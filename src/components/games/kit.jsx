// Shared pieces for the 2D games (GeoQuiz, PostCards, Pin Drop, Trivia): one look for the lobby,
// the HUD, answers, the quit dialog and the end of a round.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  DismissRegular, FireFilled, SettingsRegular, ArrowLeftRegular, ArrowClockwiseRegular, ArrowRightRegular,
  CheckmarkCircleFilled, DismissCircleFilled, StarFilled, 
} from '@fluentui/react-icons'
import { CoinIcon } from '../Coins.jsx'
import { img } from '../../lib/imageOptimizer.js'
import GameSettings from './GameSettings.jsx'
import Mascot from '../Mascot.jsx'
import './games.css'

/** Top bar while playing: exit, level, progress, timer, streak and score. */
export function GameHud({ onExit, title, level, index, total, score, streak = 0, timeLeft = null, timeMax = null, floating = false }) {
  const [settings, setSettings] = useState(false)
  // Dafe drives in with the level for a moment when a round starts
  const [intro, setIntro] = useState(true)
  useEffect(() => { const t = setTimeout(() => setIntro(false), 1750); return () => clearTimeout(t) }, [])
  const progress = total ? Math.min(1, index / total) : 0
  const low = timeLeft !== null && timeLeft <= 5
  return (
    <header className={`gk-hud ${floating ? 'gk-hud--float' : ''}`}>
      <button type="button" className="gk-icon" aria-label="Leave game" onClick={onExit}><DismissRegular /></button>
      <div className="gk-hud-mid">
        <div className="gk-hud-top">
          <b>{title}</b>
          {level ? <span className="gk-pill">Level {level}</span> : null}
          <span className="gk-count">{Math.min(index + 1, total)}/{total}</span>
        </div>
        <div className="gk-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
          <i style={{ width: `${progress * 100}%` }} />
        </div>
      </div>
      {timeLeft !== null && (
        <span className={`gk-timer ${low ? 'low' : ''}`} aria-label={`${timeLeft} seconds left`}
          style={timeMax ? { '--t': `${(timeLeft / timeMax) * 360}deg` } : undefined}>
          <span>{timeLeft}</span>
        </span>
      )}
      <button type="button" className="gk-icon gk-icon--small" aria-label="Game settings" onClick={() => setSettings(true)}><SettingsRegular /></button>
      <div className="gk-hud-score">
        {streak >= 2 && <span className="gk-streak" key={streak}><FireFilled /> {streak}</span>}
        <b key={score}>{score.toLocaleString('en-NG')}</b>
      </div>
      <GameSettings open={settings} onClose={() => setSettings(false)} />
      {intro && createPortal(
        <div className="mm-intro" aria-hidden="true">
          <div className="mm-intro-inner">
            <Mascot mood="wave" size={130} />
            <small>{title}</small>
            <b>{level ? `Level ${level}` : 'Let’s go!'}</b>
          </div>
        </div>,
        document.body,
      )}
    </header>
  )
}

/** "Leave this game?" */
export function QuitDialog({ open, summary, onStay, onQuit }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onStay()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onStay])
  if (!open) return null
  return (
    <div className="gk-dim" role="dialog" aria-modal="true" aria-label="Leave the game" onClick={onStay}>
      <div className="gk-dialog" onClick={(e) => e.stopPropagation()}>
        <h3>Leave this game?</h3>
        <p>{summary || 'This round won’t count.'}</p>
        <div className="gk-row">
          <button type="button" className="ui-btn ui-btn--primary" onClick={onStay}>Keep playing</button>
          <button type="button" className="ui-btn" onClick={onQuit}>Leave</button>
        </div>
      </div>
    </div>
  )
}

/** A, B, C, D answers. After answering, the right one turns green and a wrong pick red. */
export function AnswerOptions({ options, correct, picked, revealed, onPick }) {
  return (
    <div className="gk-answers">
      {options.map((opt, i) => {
        const state = !revealed ? '' : i === correct ? 'right' : i === picked ? 'wrong' : 'dim'
        return (
          <button key={i} type="button" className={`gk-answer ${state}`} disabled={revealed} onClick={() => onPick(i)}>
            <span className="gk-letter">{String.fromCharCode(65 + i)}</span>
            <span className="gk-answer-text">{opt}</span>
            {state === 'right' && <CheckmarkCircleFilled className="gk-mark" />}
            {state === 'wrong' && <DismissCircleFilled className="gk-mark" />}
          </button>
        )
      })}
    </div>
  )
}

/** Bottom bar after an answer: what happened, a fact, and Next. */
export function NextBar({ good, headline, fact, label, onNext }) {
  return (
    <div className={`gk-next ${good ? 'good' : 'bad'}`}>
      <Mascot key={good ? 'g' : 'b'} mood={good ? 'cheer' : 'sad'} size={54} className="mm-react" />
      <div className="gk-next-text">
        {headline && <b>{headline}</b>}
        {fact && <p>{fact}</p>}
      </div>
      <button type="button" className="ui-btn ui-btn--gold gk-next-btn" onClick={onNext} autoFocus>{label} <ArrowRightRegular /></button>
    </div>
  )
}

/** Before playing: cover, title, how it works and the choices. */
export function GameLobby({ title, subtitle, cover, accent = '#F5C518', level, onBack, children, footer }) {
  return (
    <section className="gk-lobby" style={{ '--accent': accent }}>
      <div className="gk-lobby-hero">
        {cover && <img src={img(cover, 960)} alt="" />}
        <button type="button" className="gk-icon gk-icon--glass" aria-label="Back to games" onClick={onBack}><ArrowLeftRegular /></button>
        <div className="gk-lobby-title">
          {level ? <span className="gk-pill gk-pill--light">Level {level}</span> : null}
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      <div className="gk-lobby-body">{children}</div>
      {footer && <div className="gk-lobby-foot">{footer}</div>}
    </section>
  )
}

/** A choice in the lobby (a pack or category). */
export function ChoiceCard({ icon, label, desc, meta, active, onClick, disabled }) {
  const inner = (
    <>
      {icon && <span className="gk-choice-icon">{icon}</span>}
      <span className="gk-choice-text"><b>{label}</b>{desc && <small>{desc}</small>}</span>
      {meta && <span className="gk-choice-meta">{meta}</span>}
    </>
  )
  if (!onClick) return <div className="gk-choice gk-choice--info">{inner}</div>
  return (
    <button type="button" className={`gk-choice ${active ? 'on' : ''}`} onClick={onClick} disabled={disabled} aria-pressed={!!active}>{inner}</button>
  )
}

export function GameLoading({ text = 'Loading…' }) {
  return <div className="gk-center"><span className="gk-spinner" aria-hidden="true" /><p>{text}</p></div>
}

export function GameError({ message, onRetry, onBack }) {
  return (
    <div className="gk-center">
      <h2>That didn’t load</h2>
      <p>{message || 'Check your connection and try again.'}</p>
      <div className="gk-row">
        {onRetry && <button type="button" className="ui-btn ui-btn--primary" onClick={onRetry}><ArrowClockwiseRegular /> Try again</button>}
        {onBack && <button type="button" className="ui-btn" onClick={onBack}>Back to games</button>}
      </div>
    </div>
  )
}

/** End of a round: result, rewards, and what to do next. */
export function RoundEnd({ passed, level, score, maxScore, correct, total, passThreshold, xp = 0, coins = 0, title, extra = null, onContinue, onReplay, onExit }) {
  const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0
  const stars = pct >= 90 ? 3 : pct >= 70 ? 2 : pct >= 40 ? 1 : 0
  return (
    <section className={`gk-end ${passed ? 'pass' : 'fail'}`}>
      <div className="gk-end-card">
        {passed && <Confetti />}
        <Mascot mood={passed ? 'cheer' : 'sad'} size={128} className="gk-end-mascot" />
        <p className="gk-end-game">{title}{level ? ` · Level ${level}` : ''}</p>
        <h1>{passed ? (stars === 3 ? 'Perfect run!' : 'Level complete') : 'So close'}</h1>
        <div className="gk-stars" aria-label={`${stars} of 3 stars`}>
          {[0, 1, 2].map((i) => <StarFilled key={i} className={i < stars ? 'on' : ''} />)}
        </div>
        <div className="gk-end-stats">
          <div><b>{correct}/{total}</b><small>right</small></div>
          <div><b><CountUp to={score} /></b><small>points</small></div>
          <div><b>{pct}%</b><small>score</small></div>
        </div>
        {(xp > 0 || coins > 0) && (
          <div className="gk-end-rewards">
            {xp > 0 && <span className="gk-reward"><StarFilled /> +{xp} XP</span>}
            {coins > 0 && <span className="gk-reward gk-reward--coin"><CoinIcon /> +<CountUp to={coins} /></span>}
          </div>
        )}
        {extra && <p className="gk-end-extra">{extra}</p>}
        {passThreshold ? (
          <p className="gk-end-note">
            {passed ? `You needed ${passThreshold} right. Level ${level + 1} is open.` : `You need ${passThreshold} right to pass. ${Math.max(0, passThreshold - correct)} more next time.`}
          </p>
        ) : null}
        <div className="gk-end-actions">
          {passed && onContinue
            ? <button type="button" className="ui-btn ui-btn--gold" onClick={onContinue}>Level {level + 1} <ArrowRightRegular /></button>
            : <button type="button" className="ui-btn ui-btn--gold" onClick={onReplay}><ArrowClockwiseRegular /> Play again</button>}
          {passed && onContinue && <button type="button" className="ui-btn" onClick={onReplay}><ArrowClockwiseRegular /> Replay</button>}
          <button type="button" className="ui-btn ui-btn--ghost" onClick={onExit}>Back to games</button>
        </div>
        <p className="gk-end-foot">Points add to your XP on the Wanda leaderboard. Coins go to your wallet.</p>
      </div>
    </section>
  )
}

/** Numbers that count up, like a score being tallied. */
const calm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
function CountUp({ to, ms = 900 }) {
  const [n, setN] = useState(() => (calm() ? to : 0))
  useEffect(() => {
    if (calm()) return
    let raf, start
    const step = (now) => {
      start ??= now
      const k = Math.min(1, (now - start) / ms)
      setN(Math.round(to * (1 - (1 - k) ** 3)))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [to, ms])
  return n.toLocaleString('en-NG')
}

const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
  x: `${(i * 37) % 100}%`, c: ['#F5C518', '#0f1419', '#ff4b45', '#2d6cff', '#16a34a'][i % 5],
  t: `${2.2 + (i % 5) * 0.4}s`, d: `${(i % 9) * 0.12}s`, r: `${(i % 2 ? 1 : -1) * (240 + i * 20)}deg`,
}))
function Confetti() {
  return <div className="mm-confetti" aria-hidden="true">{CONFETTI.map((p, i) => <i key={i} style={{ '--x': p.x, '--c': p.c, '--t': p.t, '--d': p.d, '--r': p.r }} />)}</div>
}
