import { useState, useEffect, useCallback } from 'react'
import { img } from '../lib/imageOptimizer.js'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Coins, CoinIcon } from './Coins.jsx'
import { CATEGORIES, REGIONS, getQuestionsByRegion } from '../data/questions.js'
import { openTopUp } from '../lib/topup.js'
import { trackFeature } from '../lib/analytics.js'
import { getXPData } from '../engine/xp.js'
import { cardCount, POSTCARDS } from '../world/game/album.js'
import GameSettings from './games/GameSettings.jsx'
import './play.css'
import {
  getWallet, getStreak, getGameProgress, loadGameConfig, processDailyLogin, getUserRank,
} from '../lib/gameService.js'
import {
  MapRegular, CameraRegular, BrainCircuitRegular, TargetRegular, GlobeRegular, PlayRegular, SettingsRegular,
  CalendarLtrRegular, FlashRegular, TrophyRegular, ArrowLeftRegular, ArrowRightRegular, ImageMultipleRegular, FireRegular, StarRegular,
} from '@fluentui/react-icons'

const QUESTION_COUNTS = [10, 15, 20, 25, 30]
const DIFFICULTIES = [
  { id: 'all', label: 'All levels' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Medium' },
  { id: 'expert', label: 'Expert' },
]
const TIMER_OPTIONS = [
  { id: 0, label: 'Off' }, { id: 30, label: '30s' }, { id: 45, label: '45s' }, { id: 60, label: '60s' }, { id: 90, label: '90s' },
]

// The four 2D games, with real Lagos photos.
const GAMES = [
  { id: 'quiz', name: 'GeoQuiz', tagline: 'Read the clue, pin the place on the map', icon: <MapRegular />, image: '/images/world/postcards/tbs.jpg', engineSlug: 'map_quiz', route: null },
  { id: 'postcards', name: 'PostCards', tagline: 'Name the place in the photo', icon: <CameraRegular />, image: '/images/world/postcards/national-theatre.jpg', engineSlug: 'postcards', route: '/postcards' },
  { id: 'pinpoint', name: 'Pin Drop', tagline: 'Drop a pin on Lagos landmarks', icon: <TargetRegular />, image: '/images/world/postcards/link-bridge.jpg', engineSlug: 'pinpoint', route: '/pindrop' },
  { id: 'trivia', name: 'Trivia', tagline: 'Beat the clock on Naija knowledge', icon: <BrainCircuitRegular />, image: '/images/world/postcards/eyo.jpg', engineSlug: 'trivia', route: '/trivia' },
]

export default function CategorySelector({ session }) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preselected = searchParams.get('cat')
  const [view, setView] = useState(preselected ? 'quiz-setup' : 'hub')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [xpNow, setXpNow] = useState(() => getXPData())

  // GeoQuiz setup
  const [selectedCats, setSelectedCats] = useState(preselected ? [preselected] : [])
  const [difficulty, setDifficulty] = useState('all')
  const [questionCount, setQuestionCount] = useState(10)
  const [timer, setTimer] = useState(0)
  const [region, setRegion] = useState('lagos')

  const [wallet, setWallet] = useState(null)
  const [streak, setStreak] = useState(null)
  const [progress, setProgress] = useState([])
  const [dailyResult, setDailyResult] = useState(null)
  const [userRank, setUserRank] = useState(null)
  const userId = session?.user?.id
  const available = getQuestionsByRegion(region, selectedCats, difficulty)
  const album = { have: cardCount(), all: POSTCARDS.length }

  useEffect(() => {
    const onXp = () => setXpNow(getXPData())
    window.addEventListener('wanda:xp-changed', onXp)
    return () => window.removeEventListener('wanda:xp-changed', onXp)
  }, [])

  const refresh = useCallback(async () => {
    if (!userId) return
    try {
      const [w, p, s, rank] = await Promise.all([getWallet(userId), getGameProgress(userId), getStreak(userId), getUserRank(userId).catch(() => null)])
      if (w) setWallet(w)
      if (p) setProgress(p)
      if (s) setStreak(s)
      setUserRank(rank)
    } catch { /* keep what we have */ }
  }, [userId])

  useEffect(() => {
    let live = true
    if (userId) {
      loadGameConfig().then(() => processDailyLogin(userId)).then((dr) => { if (live) setDailyResult(dr) }).catch(() => {}).then(refresh)
    }
    return () => { live = false }
  }, [userId, refresh])

  // stats follow the wallet and XP as games pay out, and when the page comes back into view
  useEffect(() => {
    if (!userId) return
    const onVis = () => { if (!document.hidden) refresh() }
    window.addEventListener('wanda:wallet-changed', refresh)
    window.addEventListener('wanda:xp-changed', refresh)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('wanda:wallet-changed', refresh)
      window.removeEventListener('wanda:xp-changed', refresh)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [userId, refresh])

  function toggleCat(id) { setSelectedCats((p) => (p.includes(id) ? p.filter((c) => c !== id) : [...p, id])) }

  function open(game) {
    trackFeature(`games.open_${game.id}`)
    if (game.route) navigate(game.route)
    else setView('quiz-setup')
  }

  function startGame() {
    trackFeature('games.quiz')
    if (available.length < 5) { alert('Not enough questions.'); return }
    navigate('/game', { state: { categories: selectedCats, difficulty, count: Math.min(questionCount, available.length), timer, region } })
  }

  function startDaily() {
    trackFeature('games.daily')
    const today = new Date().toISOString().slice(0, 10)
    const seed = today.split('-').reduce((a, b) => a * 31 + parseInt(b), 0)
    navigate('/game', { state: { categories: [], difficulty: 'all', count: 10, timer: 45, daily: true, seed } })
  }

  function startBlitz() {
    const pool = getQuestionsByRegion(region, [], 'all')
    navigate('/game', { state: { categories: [], difficulty: 'all', count: Math.min(30, pool.length), timer: 10, region, mode: 'blitz', totalTimer: 300 } })
  }

  // ══════════════════════════════════════════
  // QUIZ SETUP (with Daily/Blitz/Custom)
  // ══════════════════════════════════════════
  if (view === 'quiz-setup') {
    const game = GAMES.find((g) => g.id === 'quiz')
    const todayStr = new Date().toLocaleDateString('en-NG', { weekday: 'short', month: 'short', day: 'numeric' })
    return (
      <section className="play-page">
        <button className="gh-back" onClick={() => setView('hub')}><ArrowLeftRegular /> All games</button>
        <div className="gi-hero" style={{ borderColor: game.color }}>
          <img src={img(game.image, 960)} alt={game.name} className="gi-hero-img" />
          <div className="gi-hero-overlay">
            <span className="gi-hero-icon">{game.icon}</span>
            <h2 className="gi-hero-title">{game.name}</h2>
            <p className="gi-hero-tag">{game.tagline}</p>
          </div>
        </div>

        <h3 className="gi-section-title">Quick Start</h3>
        <div className="gi-quick-modes">
          <button className="gi-qm" onClick={startDaily}>
            <span className="gi-qm-icon"><CalendarLtrRegular /></span>
            <div><strong>Daily Challenge</strong><br/><span>{todayStr} · 10Q · 45s</span></div>
          </button>
          <button className="gi-qm gi-qm-blitz" onClick={startBlitz}>
            <span className="gi-qm-icon"><FlashRegular /></span>
            <div><strong>Blitz Mode</strong><br/><span>30Q · 5 min race</span></div>
          </button>
        </div>

        <h3 className="gi-section-title">Custom Game</h3>
        <div className="play-builder">
          <div className="play-row">
            <span className="play-row-label">Region</span>
            <div className="play-chips">
              {REGIONS.map(r => (
                <button key={r.id} className={`play-chip ${region === r.id ? 'active' : ''}`} onClick={() => setRegion(r.id)}>
                  {r.icon} {r.label}
                </button>
              ))}
            </div>
          </div>
          <div className="play-row">
            <span className="play-row-label">Categories</span>
            <div className="play-chips play-chips-wrap">
              {CATEGORIES.map(cat => (
                <button key={cat.id} className={`play-chip play-chip-cat ${selectedCats.includes(cat.id) ? 'active' : ''}`} onClick={() => toggleCat(cat.id)}>
                  {cat.icon} {cat.label}
                </button>
              ))}
            </div>
            <span className="play-row-hint">
              {selectedCats.length === 0 ? 'All categories' : `${selectedCats.length} selected`} · {available.length} questions
            </span>
          </div>
          <div className="play-row">
            <span className="play-row-label">Difficulty</span>
            <div className="play-chips">
              {DIFFICULTIES.map(d => (
                <button key={d.id} className={`play-chip ${difficulty === d.id ? 'active' : ''}`} onClick={() => setDifficulty(d.id)}>
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <div className="play-row">
            <span className="play-row-label">Questions</span>
            <div className="play-chips">
              {QUESTION_COUNTS.map(n => (
                <button key={n} className={`play-chip ${questionCount === n ? 'active' : ''}`} onClick={() => setQuestionCount(n)}>{n}</button>
              ))}
            </div>
            {questionCount > available.length && <span className="play-row-warn">Only {available.length} available</span>}
          </div>
          <div className="play-row">
            <span className="play-row-label">Timer</span>
            <div className="play-chips">
              {TIMER_OPTIONS.map(t => (
                <button key={t.id} className={`play-chip ${timer === t.id ? 'active' : ''}`} onClick={() => setTimer(t.id)}>{t.label}</button>
              ))}
            </div>
          </div>
          <button className="play-start-btn" onClick={startGame}>
            <span>Start Quiz</span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          </button>
        </div>
      </section>
    )
  }

  // ══════════════════════════════════════════
  // GAME HUB
  // ══════════════════════════════════════════
  const today = new Date().toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <section className="play-page pz">
      <header className="pz-top">
        <div>
          <h1>Play</h1>
          <p>Games about real Lagos and Nigeria. Earn XP and Wanda Coins as you learn.</p>
        </div>
        <div className="pz-top-actions">
          <Link to="/leaderboard" className="gk-icon" aria-label="Leaderboard" title="Leaderboard"><TrophyRegular /></Link>
          <button type="button" className="gk-icon" aria-label="Game settings" title="Sound, music and vibration" onClick={() => setSettingsOpen(true)}><SettingsRegular /></button>
        </div>
      </header>
      <GameSettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {userId ? (
        <div className="pz-stats">
          <button type="button" className="pz-stat pz-stat--coins" onClick={() => openTopUp('coins')} title="Get coins"><CoinIcon /><b>{(wallet?.coins ?? 0).toLocaleString('en-NG')}</b><small>coins</small></button>
          <Link to="/journey" className="pz-stat"><FireRegular /><b>{streak?.current_streak ?? xpNow.streakDays ?? 0}</b><small>day streak</small></Link>
          <Link to="/journey" className="pz-stat"><StarRegular /><b>{(xpNow.totalXP || 0).toLocaleString('en-NG')}</b><small>XP</small></Link>
          <Link to="/leaderboard" className="pz-stat"><TrophyRegular /><b>{userRank?.rank ? `#${userRank.rank}` : '-'}</b><small>rank</small></Link>
        </div>
      ) : (
        <Link to="/auth?redirect=%2Fplay" className="pz-join"><span><b>Sign in to keep your coins</b><small>Your XP, levels and postcards follow you to every device.</small></span><ArrowRightRegular /></Link>
      )}
      {dailyResult && !dailyResult.already_logged_in && dailyResult.daily_coins?.awarded && (
        <p className="pz-bonus">Daily login bonus: <Coins n={dailyResult.daily_coins.amount} sign="+" /></p>
      )}

      <button type="button" className="pz-daily" onClick={startDaily}>
        <span className="pz-daily-icon"><CalendarLtrRegular /></span>
        <span className="pz-daily-text"><small>Daily challenge · {today}</small><b>10 places. Same for everyone.</b><span>GeoQuiz with a 45-second clock</span></span>
        <span className="pz-daily-go">Play <ArrowRightRegular /></span>
      </button>

      <h2 className="pz-h">Games</h2>
      <div className="pz-grid">
        {GAMES.map((g) => {
          const prog = progress.find((p) => p.game_type === g.engineSlug)
          return (
            <button key={g.id} type="button" className="pz-game" onClick={() => open(g)}>
              <img src={img(g.image, 480)} alt="" loading="lazy" />
              <span className="pz-game-icon">{g.icon}</span>
              {prog && <span className="pz-game-level">Level {prog.highest_level_reached}</span>}
              <span className="pz-game-text"><b>{g.name}</b><small>{g.tagline}</small></span>
            </button>
          )
        })}
      </div>

      <Link to="/world" className="pz-world">
        <img src="/images/world-cover.jpg" alt="" />
        <span className="pz-world-text">
          <small><GlobeRegular /> Wanda World · 3D Lagos</small>
          <b>Explore Lagos, hunt its landmarks</b>
          <span>Walk or drive real streets, play Building Hunter and fill your album.</span>
        </span>
        <span className="pz-world-go"><PlayRegular /></span>
      </Link>

      <Link to="/journey" className="pz-album pz-journey">
        <TrophyRegular />
        <span><b>Your game journey</b><small>Daily rewards, your streak and the road from Tafawa Balewa Square to Grandmaster.</small></span>
      </Link>

      <Link to="/world" className="pz-album">
        <ImageMultipleRegular />
        <span><b>Postcard album · {album.have} of {album.all}</b><small>Name or find a Lagos landmark in any game to collect its postcard. Every 8 pay a coin bonus.</small></span>
        <span className="pz-album-bar"><i style={{ width: `${Math.round((album.have / Math.max(1, album.all)) * 100)}%` }} /></span>
      </Link>

      <div className="pz-how">
        <div><CoinIcon /><b>Earn</b><span>Right answers, finished rounds and album milestones pay Wanda Coins.</span></div>
        <div><FlashRegular /><b>Spend</b><span>Photo hints in Pin Drop, rides and repairs in Wanda World.</span></div>
        <div><MapRegular /><b>Go for real</b><span>Every place is real. Find it on Explore and visit.</span></div>
      </div>
    </section>
  )
}
