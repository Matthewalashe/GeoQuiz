import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { CheckmarkCircleRegular, StarRegular, TrophyRegular, FireRegular } from '@fluentui/react-icons'
import { getXPData, getLevel, getLevelTitle, getLevelProgress, getCurrentLeague, getNextLeague } from '../engine/xp.js'
import { supabase } from '../lib/supabase.js'
import { playCelebration, playXPGain, playLevelUp, playStepComplete, playPerfect, vibrate, vibrateLevelUp } from '../engine/audio.js'

/**
 * ResultCard: Duolingo-style multi-step gamified result flow.
 * 6 animated full-screens: Score → Stats → Tier → SignUp (if anon) → Share → Next
 * Each screen has: sound, vibration, confetti, motion design, and a big CTA.
 */

// "play something else" suggestions: games that are switched on
const ALTS = [
  { type: 'trivia', path: '/trivia', label: 'Trivia' },
  { type: 'postcards', path: '/postcards', label: 'PostCards' },
  { type: 'pinpoint', path: '/pinpoint', label: 'PinPoint' },
  { type: 'quiz', path: '/play', label: 'Map Quiz' },
  { type: 'world', path: '/world', label: 'Wanda World' },
]

// Confetti particle system
const CONFETTI_COLORS = ['#0F1419', '#E8C97A', '#22c55e', '#0ea5e9', '#f97316', '#ef4444', '#8b5cf6']
const makePieces = (n) => Array.from({ length: n }, () => ({
  left: Math.random() * 100, delay: Math.random() * 0.6, dur: 1.5 + Math.random() * 1.5, size: 4 + Math.random() * 6,
  color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)], rotation: Math.random() * 360,
}))

// Confetti particle system: pieces are placed once, so re-renders (the score count-up) don't make them jump
function Confetti({ count = 40, active }) {
  const [pieces] = useState(() => makePieces(count))
  if (!active) return null
  const particles = pieces.map(({ left, delay, dur, size, color, rotation }, i) => {
    return (
      <div
        key={i}
        className="rc-confetti-particle"
        style={{
          left: `${left}%`,
          animationDelay: `${delay}s`,
          animationDuration: `${dur}s`,
          width: `${size}px`,
          height: `${size * 0.6}px`,
          background: color,
          transform: `rotate(${rotation}deg)`,
        }}
      />
    )
  })
  return <div className="rc-confetti-container">{particles}</div>
}

export default function ResultCard({
  score = 0,
  maxScore = 100,
  correctCount,
  totalQuestions,
  pointsEarned,
  gameTitle = 'Game',
 gameEmoji = '',
  gameType = 'quiz',
  onPlayAgain,
  children,
}) {
  const [step, setStep] = useState(0)
  const [shared, setShared] = useState(false)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [animKey, setAnimKey] = useState(0)
  const [showConfetti, setShowConfetti] = useState(true)
  const [countUp, setCountUp] = useState(0)
  const countRef = useRef(null)

  const pct = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0
  const grade = getGrade(pct)

  // XP & League data
  const xp = getXPData()
  const level = getLevel(xp.totalXP)
  const title = getLevelTitle(level)
  const progress = getLevelProgress(xp.totalXP)
  const league = getCurrentLeague(xp.totalXP)
  const nextLeague = getNextLeague(xp.totalXP)
  const xpToNext = nextLeague ? nextLeague.minXP - xp.totalXP : 0
  const streak = xp.streakDays || 0

  // Check auth
  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession()
      .then(({ data: { session } }) => setIsLoggedIn(!!session))
      .catch(() => setIsLoggedIn(false))
  }, [])

  // Play celebration sound + vibration on mount (score reveal)
  useEffect(() => {
    if (pct >= 80) { playPerfect(); vibrate([50, 30, 50, 30, 100]) }
    else { playCelebration(); vibrate([50, 30, 50]) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- once, when the card appears

  // Count-up animation for score percentage
  useEffect(() => {
    if (step !== 0) return
    const target = pct
    const duration = 1200
    const startTime = Date.now()
    countRef.current = setInterval(() => {
      const elapsed = Date.now() - startTime
      const progress = Math.min(elapsed / duration, 1)
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3)
      setCountUp(Math.round(eased * target))
      if (progress >= 1) clearInterval(countRef.current)
    }, 16)
    return () => clearInterval(countRef.current)
  }, [step, pct])

 const shareText = `I scored ${score}/${maxScore} on ${gameTitle} on Wanda: can you beat me? visitnaija.online`

  function handleShare(platform) {
    setShared(true)
    if (platform === 'whatsapp') {
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank')
    } else if (platform === 'x') {
      window.open(`https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}`, '_blank')
    } else {
      navigator.clipboard?.writeText(shareText).catch(() => {})
    }
    setTimeout(() => setShared(false), 2000)
  }

  const nextStep = useCallback(() => {
    setStep(s => {
      let next = s + 1
      // Skip sign-up step if logged in
      if (next === 3 && isLoggedIn) next = 4
      // Play sound per step
      if (next === 1) { playXPGain(); vibrate([30, 20, 30]) }
      if (next === 2) { playLevelUp(); vibrateLevelUp() }
      if (next === 3) playStepComplete()
      if (next === 4) playStepComplete()
      return next
    })
    setAnimKey(k => k + 1)
    setShowConfetti(false)
    setTimeout(() => setShowConfetti(true), 100)
  }, [isLoggedIn])

  // Pick alternative games
  const alt = ALTS.find(g => g.type !== gameType) || ALTS[0]
  const alt2 = ALTS.find(g => g.type !== gameType && g.type !== alt.type) || ALTS[1]

  // ── STEP 0: Score Reveal ──
  if (step === 0) {
    return (
      <div className="rc-flow" key={animKey}>
        <Confetti active={showConfetti && pct >= 50} count={pct >= 80 ? 60 : 30} />
        <div className="rc-step rc-step-score">
          <div className="rc-emoji-ring-lg">
            <span>{gameEmoji}</span>
          </div>
          <h2 className="rc-grade-text">{grade.label}</h2>
          <div className="rc-score-circle-lg">
            <svg viewBox="0 0 140 140" className="rc-ring-svg-lg">
              <circle cx="70" cy="70" r="60" className="rc-ring-bg" />
              <circle
                cx="70" cy="70" r="60"
                className="rc-ring-fill-animated"
                style={{
                  strokeDasharray: `${2 * Math.PI * 60}`,
                  strokeDashoffset: `${2 * Math.PI * 60 * (1 - pct / 100)}`,
                  stroke: grade.color,
                }}
              />
            </svg>
            <div className="rc-score-inner-lg">
              <span className="rc-pct-lg">{countUp}%</span>
              <span className="rc-score-detail-lg">{score}/{maxScore}</span>
            </div>
          </div>
          <p className="rc-game-label">{gameTitle}</p>
          <button className="rc-continue-btn" onClick={nextStep}>
            Continue →
          </button>
        </div>
      </div>
    )
  }

  // ── STEP 1: Stats ──
  if (step === 1) {
    return (
      <div className="rc-flow" key={animKey}>
        <div className="rc-step rc-step-stats">
 <h2 className="rc-step-heading"> Your Stats</h2>
          <div className="rc-stats-grid">
            {correctCount != null && totalQuestions != null && (
              <div className="rc-stat-card">
                <span className="rc-stat-icon"><CheckmarkCircleRegular /></span>
                <span className="rc-stat-big">{correctCount}/{totalQuestions}</span>
                <span className="rc-stat-sub">Correct Answers</span>
              </div>
            )}
            {pointsEarned != null && (
              <div className="rc-stat-card rc-stat-gold">
                <span className="rc-stat-icon"><StarRegular /></span>
                <span className="rc-stat-big">+{pointsEarned}</span>
                <span className="rc-stat-sub">XP Earned</span>
              </div>
            )}
            <div className="rc-stat-card">
              <span className="rc-stat-icon"><TrophyRegular /></span>
              <span className="rc-stat-big">{league.name}</span>
              <span className="rc-stat-sub">Current League</span>
            </div>
            {streak > 0 && (
              <div className="rc-stat-card rc-stat-fire">
                <span className="rc-stat-icon"><FireRegular /></span>
                <span className="rc-stat-big">{streak} day{streak > 1 ? 's' : ''}</span>
                <span className="rc-stat-sub">Streak</span>
              </div>
            )}
          </div>
          {/* Optional children (per-question breakdown) */}
          {children && <div className="rc-breakdown-section">{children}</div>}
          <button className="rc-continue-btn" onClick={nextStep}>Continue →</button>
        </div>
      </div>
    )
  }

  // ── STEP 2: Tier Progress ──
  if (step === 2) {
    return (
      <div className="rc-flow" key={animKey}>
        <Confetti active={showConfetti} count={20} />
        <div className="rc-step rc-step-tier">
 <h2 className="rc-step-heading"> Level Progress</h2>
          <div className="rc-tier-card">
            <div className="rc-tier-emoji">{title.emoji}</div>
            <h3 className="rc-tier-title">Level {level}: {title.title}</h3>
            <div className="rc-tier-bar-wrap">
              <div className="rc-tier-bar-track">
                <div className="rc-tier-bar-fill-animated" style={{ width: `${progress * 100}%` }} />
              </div>
              <span className="rc-tier-pct">{Math.round(progress * 100)}%</span>
            </div>
            {nextLeague && (
              <div className="rc-tier-next-info">
                <span>{xpToNext} XP to reach</span>
                <span className="rc-tier-next-badge">Next Level</span>
              </div>
            )}
          </div>
          <div className="rc-tier-milestone">
            <span className="rc-milestone-label">Total XP</span>
            <span className="rc-milestone-value">{xp.totalXP.toLocaleString()}</span>
          </div>
          <button className="rc-continue-btn" onClick={nextStep}>Continue →</button>
        </div>
      </div>
    )
  }

  // ── STEP 3: Sign Up CTA (only for anonymous users) ──
  if (step === 3 && !isLoggedIn) {
    return (
      <div className="rc-flow" key={animKey}>
        <div className="rc-step rc-step-signup">
 <div className="rc-signup-icon"></div>
          <h2 className="rc-step-heading">Save Your Progress</h2>
          <p className="rc-signup-text">
            Create a free account to save your scores, compete on the leaderboard, and track your streak!
          </p>
          <div className="rc-signup-perks">
 <div className="rc-perk"><span></span><span>Scores saved forever</span></div>
 <div className="rc-perk"><span></span><span>Global leaderboard</span></div>
 <div className="rc-perk"><span></span><span>Streak tracking</span></div>
 <div className="rc-perk"><span></span><span>Custom profile</span></div>
          </div>
          <Link to="/auth" className="rc-signup-btn">Create Free Account →</Link>
          <button className="rc-skip-btn" onClick={nextStep}>Skip for now</button>
        </div>
      </div>
    )
  }

  // ── STEP 4: Share ──
  if (step === 4 || (step === 3 && isLoggedIn)) {
    return (
      <div className="rc-flow" key={animKey}>
        <div className="rc-step rc-step-share">
 <h2 className="rc-step-heading"> Challenge Friends</h2>
          <div className="rc-share-card">
            <p className="rc-share-preview">
 "{`I scored ${pct}% on ${gameTitle}`}" 
            </p>
            <div className="rc-share-buttons-lg">
              <button className="rc-share-btn-lg rc-share-wa" onClick={() => handleShare('whatsapp')}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="#25D366" style={{verticalAlign:'middle',marginRight:'4px'}}><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg> WhatsApp
              </button>
              <button className="rc-share-btn-lg rc-share-x" onClick={() => handleShare('x')}>
                𝕏 Post
              </button>
              <button className="rc-share-btn-lg rc-share-copy" onClick={() => handleShare('copy')}>
 {shared ? ' Copied!' : ' Copy Link'}
              </button>
            </div>
          </div>
          <button className="rc-continue-btn" onClick={() => { setStep(5); setAnimKey(k => k + 1); playStepComplete(); vibrate([20]) }}>Continue →</button>
        </div>
      </div>
    )
  }

  // ── STEP 5: Next Action ──
  return (
    <div className="rc-flow" key={animKey}>
      <div className="rc-step rc-step-next">
 <h2 className="rc-step-heading"> What's Next?</h2>
        <div className="rc-next-options">
          {onPlayAgain && (
            <button className="rc-next-card rc-next-replay" onClick={onPlayAgain}>
 <span className="rc-next-emoji"></span>
              <div>
                <strong>Play Again</strong>
                <span>Try to beat your score</span>
              </div>
            </button>
          )}
          <Link to={alt.path} className="rc-next-card rc-next-alt">
            <span className="rc-next-emoji">{alt.emoji}</span>
            <div>
              <strong>Try {alt.label}</strong>
              <span>Something different</span>
            </div>
          </Link>
          <Link to={alt2.path} className="rc-next-card rc-next-alt2">
            <span className="rc-next-emoji">{alt2.emoji}</span>
            <div>
              <strong>Try {alt2.label}</strong>
              <span>Discover more</span>
            </div>
          </Link>
          <Link to="/leaderboard" className="rc-next-card rc-next-lb">
 <span className="rc-next-emoji"></span>
            <div>
              <strong>Leaderboard</strong>
              <span>See where you rank</span>
            </div>
          </Link>
        </div>
        <Link to="/" className="rc-home-link">← Back to Home</Link>
      </div>
    </div>
  )
}

function getGrade(pct) {
 if (pct >= 90) return { label: 'Outstanding! ', color: 'var(--primary)' }
 if (pct >= 70) return { label: 'Great Job! ', color: 'var(--green)' }
 if (pct >= 50) return { label: 'Well Done! ', color: 'var(--teal)' }
 if (pct >= 30) return { label: 'Keep Going! ', color: 'var(--secondary)' }
 return { label: 'Keep Exploring! ', color: 'var(--text-secondary)' }
}
