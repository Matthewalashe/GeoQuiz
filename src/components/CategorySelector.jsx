import { useState, useEffect, useCallback } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import LevelSelect from './LevelSelect.jsx'
import { getGameCards } from '../lib/cms.js'
import { CATEGORIES, REGIONS, getQuestionsByRegion } from '../data/questions.js'
import {
  getWallet, getStreak, getGameProgress,
  getGames, loadGameConfig,
  processDailyLogin, getUserRank
} from '../lib/gameService.js'
import {
  MapRegular, CameraRegular, TextFontRegular,
  BrainCircuitRegular, BookRegular, LocationRegular, TrophyRegular,
  ImageRegular, BookOpenRegular,
  TimerRegular, QuestionCircleRegular,
  CalendarLtrRegular, FlashRegular,
  TargetRegular, PaintBrushRegular,
  GlobeRegular, VehicleBusRegular, EyeRegular
} from '@fluentui/react-icons'

const QUESTION_COUNTS = [10, 15, 20, 25, 30]
const DIFFICULTIES = [
  { id: 'all', label: 'All Levels', color: '#888' },
  { id: 'beginner', label: 'Beginner', color: '#22c55e' },
  { id: 'intermediate', label: 'Medium', color: '#f59e0b' },
  { id: 'expert', label: 'Expert', color: '#ef4444' },
]
const TIMER_OPTIONS = [
  { id: 0, label: 'Off' },
  { id: 30, label: '30s' },
  { id: 45, label: '45s' },
  { id: 60, label: '60s' },
  { id: 90, label: '90s' },
]

// ── GAME DEFINITIONS ──
const GAMES = [
  {
    id: 'world',
    name: 'Wanda World',
    tagline: 'Explore real Lagos in 3D',
    color: '#e0a526',
    icon: <GlobeRegular />,
    image: '/images/world-cover.jpg',
    status: 'live',
    difficulty: 'easy',
    steps: [
      { emoji: <VehicleBusRegular />, title: 'Roam the city', desc: 'Walk, drive a danfo or fly a drone through 3D Lagos.' },
      { emoji: <EyeRegular />, title: 'Play city games', desc: 'Street Detective, Pin Drop 3D, Building Hunter and Flyover.' },
      { emoji: <TrophyRegular />, title: 'Earn e-Naira', desc: 'Quiz stations, discoveries and street pickups pay out.' },
    ],
  },
  {
    id: 'quiz',
    name: 'Map Quiz',
    tagline: 'Pin the location on the map',
    color: '#00c853',
    icon: <MapRegular />,
    image: '/images/postcards/third-mainland-bridge.png',
    status: 'live',
    difficulty: 'medium',
    engineSlug: 'map_quiz',
    steps: [
      { emoji: <LocationRegular />, title: 'Read the clue', desc: 'Each question describes a real Nigerian location.' },
      { emoji: <MapRegular />, title: 'Drop your pin', desc: 'Tap the map where you think it is.' },
      { emoji: <TrophyRegular />, title: 'Score points', desc: 'Closer pin = higher score. 100 pts max!' },
    ],
    modes: ['daily', 'blitz', 'custom'],
  },
  {
    id: 'postcards',
    name: 'PostCards',
    tagline: 'Guess landmarks from photos',
    color: '#8b5cf6',
    icon: <CameraRegular />,
    image: '',
    status: 'live',
    difficulty: 'easy',
    engineSlug: 'postcards',
    steps: [
      { emoji: <ImageRegular />, title: 'See the postcard', desc: 'A photo of a Nigerian landmark appears.' },
      { emoji: <TextFontRegular />, title: 'Pick your answer', desc: 'Choose from 4 options — A, B, C or D.' },
      { emoji: <BookOpenRegular />, title: 'Learn a fact', desc: 'Get a fun fact after every answer!' },
    ],
  },
  {
    id: 'trivia',
    name: 'Trivia',
    tagline: 'Test your Nigerian knowledge',
    color: '#0ea5e9',
    icon: <BrainCircuitRegular />,
    image: '/images/postcards/egungun-festival.png',
    status: 'live',
    difficulty: 'medium',
    engineSlug: 'trivia',
    steps: [
      { emoji: <TimerRegular />, title: 'Beat the clock', desc: 'Answer questions before the timer runs out.' },
      { emoji: <QuestionCircleRegular />, title: 'Multiple choice', desc: 'Select the correct answer from 4 options.' },
      { emoji: <TrophyRegular />, title: 'Score high', desc: 'Earn points and climb the leaderboard!' },
    ],
  },
  {
    id: 'pinpoint',
    name: 'PinPoint',
    tagline: 'Drop a pin, score by distance',
    color: '#ef4444',
    icon: <TargetRegular />,
    image: '/images/postcards/zuma-rock.png',
    status: 'live',
    difficulty: 'hard',
    engineSlug: 'pinpoint',
    steps: [
      { emoji: <TargetRegular />, title: 'See the target', desc: 'A place name appears — no clues, just instinct.' },
      { emoji: <MapRegular />, title: 'Drop your pin', desc: 'Tap anywhere on the map. Closer = more points.' },
      { emoji: <TrophyRegular />, title: 'Share your card', desc: 'Get a shareable score card after each round.' },
    ],
  },
]




// ═══════════════════════════════════════════
// GAME JOURNEY — progress cards per game
// ═══════════════════════════════════════════
function GameJourney({ progress, games }) {
  if (!progress || progress.length === 0) return null

  return (
    <div className="gj-progress-grid">
      {progress.map(p => {
        const game = games.find(g => g.engineSlug === p.game_type) || GAMES.find(g => g.engineSlug === p.game_type)
        const pct = Math.min(100, Math.round((p.highest_level_reached / 50) * 100))
        return (
          <div key={p.game_type} className="gj-progress-card">
            <div className="gj-prog-icon" style={{ color: game?.color || '#888' }}>
              {game?.icon || ''}
            </div>
            <div className="gj-prog-info">
              <span className="gj-prog-name">{game?.name || p.game_type}</span>
              <div className="gj-prog-bar-track">
                <div className="gj-prog-bar-fill" style={{ width: `${pct}%`, background: game?.color || '#888' }} />
              </div>
              <span className="gj-prog-detail">
                Level {p.highest_level_reached} · {p.total_coins_earned_here} coins
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}


// ═══════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════
export default function CategorySelector({ session }) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preselected = searchParams.get('cat')

  // View state: 'hub' | 'quiz-setup' | 'postcards-info' | etc.
  const [view, setView] = useState('hub')

  // Quiz config
  const [selectedCats, setSelectedCats] = useState(preselected ? [preselected] : [])
  const [difficulty, setDifficulty] = useState('all')
  const [questionCount, setQuestionCount] = useState(10)
  const [timer, setTimer] = useState(0)
  const [region, setRegion] = useState('lagos')

  // Game engine state
  const [wallet, setWallet] = useState(null)
  const [streak, setStreak] = useState(null)
  const [progress, setProgress] = useState([])
  const [dailyResult, setDailyResult] = useState(null)
  const [userRank, setUserRank] = useState(null)
  const [cmsCards, setCmsCards] = useState([])

  const userId = session?.user?.id
  const available = getQuestionsByRegion(region, selectedCats, difficulty)

  // Load game data on mount
  const loadGameData = useCallback(async () => {
    try {
      // Always load CMS cards (even for unauthenticated users)
      const gc = await getGameCards()
      if (gc?.data) setCmsCards(gc.data)

      // User-specific data requires auth
      if (!userId) return
      await loadGameConfig()
      const [w, s, p, dr] = await Promise.all([
        getWallet(userId),
        getStreak(userId),
        getGameProgress(userId),
        processDailyLogin(userId),
      ])
      setWallet(w)
      setStreak(s)
      setProgress(p)
      setDailyResult(dr)
      // If daily login awarded coins, refresh wallet
      if (dr?.daily_coins?.awarded) {
        const refreshed = await getWallet(userId)
        setWallet(refreshed)
      }
      // Fetch leaderboard rank
      try {
        const rank = await getUserRank(userId)
        setUserRank(rank)
      } catch {}
    } catch (e) {
      console.error('loadGameData:', e)
    }
  }, [userId])

  useEffect(() => { loadGameData() }, [loadGameData])

  // Refresh ALL stats when returning from a game (tab/page regains focus)
  useEffect(() => {
    const handleFocus = async () => {
      if (!userId) return
      try {
        const [w, p, s] = await Promise.all([
          getWallet(userId),
          getGameProgress(userId),
          getStreak(userId),
        ])
        if (w) setWallet(w)
        if (p) setProgress(p)
        if (s) setStreak(s)
        try {
          const rank = await getUserRank(userId)
          setUserRank(rank)
        } catch {}
      } catch {}
    }
    const onVisChange = () => { if (!document.hidden) handleFocus() }
    window.addEventListener('focus', handleFocus)
    document.addEventListener('visibilitychange', onVisChange)
    return () => {
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', onVisChange)
    }
  }, [userId])

  // ── Live wallet/XP updates (no reload needed) ──
  useEffect(() => {
    if (!userId) return
    const onWalletChange = async () => {
      try {
        const w = await getWallet(userId)
        if (w) setWallet(w)
        // Trigger coin-pop animation on the coins value
        const el = document.querySelector('.stats-bar-coins')?.closest('.stats-bar-item')?.querySelector('.stats-bar-value')
        if (el) { el.classList.add('coin-pop'); setTimeout(() => el.classList.remove('coin-pop'), 500) }
      } catch {}
    }
    const onXPChange = async () => {
      try {
        const [w, p] = await Promise.all([getWallet(userId), getGameProgress(userId)])
        if (w) setWallet(w)
        if (p) setProgress(p)
      } catch {}
    }
    window.addEventListener('wanda:wallet-changed', onWalletChange)
    window.addEventListener('wanda:xp-changed', onXPChange)
    return () => {
      window.removeEventListener('wanda:wallet-changed', onWalletChange)
      window.removeEventListener('wanda:xp-changed', onXPChange)
    }
  }, [userId])

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (preselected && !selectedCats.includes(preselected)) setSelectedCats([preselected])
  }, [preselected, selectedCats])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Merge CMS card overrides into hardcoded GAMES
  const mergedGames = GAMES.map(g => {
    const cms = cmsCards.find(c => c.game_id === g.id)
    if (!cms) return g
    return {
      ...g,
      name: cms.name || g.name,
      tagline: cms.tagline || g.tagline,
      image: cms.image || g.image,
      color: cms.color || g.color,
      difficulty: cms.difficulty || g.difficulty,
      status: cms.status || g.status,
    }
  }).filter(g => g.status !== 'hidden')

  function toggleCat(id) { setSelectedCats(p => p.includes(id) ? p.filter(c => c !== id) : [...p, id]) }

  function handlePlayClick(gameId) {
    const game = GAMES.find(g => g.id === gameId)
    // Engine-enabled games go to level select
    if (game?.engineSlug && userId) {
      setView(`levels-${gameId}`)
    } else if (gameId === 'quiz') {
      setView('quiz-setup')
    } else {
      setView(`${gameId}-info`)
    }
  }

  function startGame() {
    if (available.length < 5) { alert('Not enough questions.'); return }
    navigate('/game', { state: { categories: selectedCats, difficulty, count: Math.min(questionCount, available.length), timer, region } })
  }

  function startDaily() {
    const today = new Date().toISOString().slice(0, 10)
    const seed = today.split('-').reduce((a, b) => a * 31 + parseInt(b), 0)
    navigate('/game', { state: { categories: [], difficulty: 'all', count: 10, timer: 45, daily: true, seed } })
  }

  function startBlitz() {
    const pool = getQuestionsByRegion(region, [], 'all')
    navigate('/game', { state: { categories: [], difficulty: 'all', count: Math.min(30, pool.length), timer: 10, region, mode: 'blitz', totalTimer: 300 } })
  }

  function navigateToGame(gameId) {
    // Map Quiz needs the setup flow (pick categories, difficulty, etc.)
    if (gameId === 'quiz') { setView('quiz-setup'); return }
    navigate(`/${gameId}`)
  }

  // ══════════════════════════════════════════
  // LEVEL SELECT (engine-enabled games)
  // ══════════════════════════════════════════
  if (view.startsWith('levels-')) {
    const gameId = view.replace('levels-', '')
    const game = GAMES.find(g => g.id === gameId)
    if (!game) { setView('hub'); return null }
    return (
      <LevelSelect
        session={session}
        gameSlug={game.engineSlug}
        gameName={game.name}
        gameColor={game.color}
        gameIcon={game.icon}
        onStartLevel={(config) => {
          // Navigate to the game with level config
          navigate(`/${gameId}`, { state: { levelConfig: config } })
        }}
      />
    )
  }

  // ══════════════════════════════════════════
  // INFO / INSTRUCTION SCREENS
  // ══════════════════════════════════════════
  if (view.endsWith('-info')) {
    const gameId = view.replace('-info', '')
    const game = GAMES.find(g => g.id === gameId)
    return (
      <section className="play-page">
        <button className="gh-back" onClick={() => setView('hub')}>← All Games</button>
        <div className="gi-hero" style={{ borderColor: game.color }}>
          <img src={game.image} alt={game.name} className="gi-hero-img" />
          <div className="gi-hero-overlay">
            <span className="gi-hero-icon">{game.icon}</span>
            <h2 className="gi-hero-title">{game.name}</h2>
            <p className="gi-hero-tag">{game.tagline}</p>
          </div>
        </div>

        <h3 className="gi-section-title">How to Play</h3>
        <div className="gi-steps">
          {game.steps.map((s, i) => (
            <div key={i} className="gi-step">
              <div className="gi-step-num" style={{ background: game.color }}>{i + 1}</div>
              <div className="gi-step-body">
                <div className="gi-step-title">{s.emoji} {s.title}</div>
                <p className="gi-step-desc">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <button className="gi-play-btn" style={{ background: game.color }} onClick={() => navigateToGame(gameId)}>
          Play {game.name} →
        </button>
      </section>
    )
  }

  // ══════════════════════════════════════════
  // QUIZ SETUP (with Daily/Blitz/Custom)
  // ══════════════════════════════════════════
  if (view === 'quiz-setup') {
    const game = GAMES[0]
    const todayStr = new Date().toLocaleDateString('en-NG', { weekday: 'short', month: 'short', day: 'numeric' })
    return (
      <section className="play-page">
        <button className="gh-back" onClick={() => setView('hub')}>← All Games</button>
        <div className="gi-hero" style={{ borderColor: game.color }}>
          <img src={game.image} alt={game.name} className="gi-hero-img" />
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
                <button key={d.id} className={`play-chip ${difficulty === d.id ? 'active' : ''}`} onClick={() => setDifficulty(d.id)}
                  style={difficulty === d.id ? { borderColor: d.color, background: d.color, color: '#fff' } : {}}>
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
  // GAME HUB (default)
  // ══════════════════════════════════════════
  return (
    <section className="play-page">
      {/* ── Game Journey Dashboard ── */}
      {userId && (
        <div className="gj-dashboard">
          {/* ── Unified Stats Bar (Glassmorphism) ── */}
          <div className="stats-bar glass">
            <div className="stats-bar-item" title="Coins earned">
              <span className="stats-bar-icon stats-bar-coins">C</span>
              <span className="stats-bar-value">{wallet?.coins ?? 0}</span>
              <span className="stats-bar-label">Coins</span>
            </div>
            <div className="stats-bar-divider" />
            <Link to="/dashboard" onClick={() => setTimeout(() => window.dispatchEvent(new CustomEvent('dashboard-tab', { detail: 'journey' })), 100)} className="stats-bar-item" title="Game Journey">
              <span className="stats-bar-icon stats-bar-streak">S</span>
              <span className="stats-bar-value">{streak?.current_streak ?? 0}</span>
              <span className="stats-bar-label">Streak</span>
            </Link>
            <div className="stats-bar-divider" />
            <div className="stats-bar-item" title="All-time XP">
              <span className="stats-bar-icon stats-bar-alltime">XP</span>
              <span className="stats-bar-value">{wallet?.lifetime_coins ?? 0}</span>
              <span className="stats-bar-label">All-time</span>
            </div>
            <div className="stats-bar-divider" />
            <Link to="/leaderboard" className="stats-bar-item" title="Leaderboard">
              <span className="stats-bar-icon stats-bar-rank">#</span>
              <span className="stats-bar-value">{userRank?.rank ? `#${userRank.rank}` : '—'}</span>
              <span className="stats-bar-label">Rank</span>
            </Link>
          </div>

          {/* Daily login celebration */}
          {dailyResult && !dailyResult.already_logged_in && dailyResult.daily_coins?.awarded && (
            <div className="gj-daily-toast">
              <span>Daily login! +{dailyResult.daily_coins.amount} coins</span>
              {dailyResult.milestone && (
                <span className="gj-daily-streak"> · {dailyResult.milestone === '7_day' ? '7-day' : dailyResult.milestone === '30_day' ? '30-day' : '100-day'} streak bonus!</span>
              )}
            </div>
          )}

          {/* Game progress */}
          {progress.length > 0 && (
            <>
              <h3 className="gj-section-label">Your Progress</h3>
              <GameJourney progress={progress} games={mergedGames} />
            </>
          )}
        </div>
      )}

      {/* ── Game Hub Header ── */}
      <div className="gh-header">
        <h1 className="gh-title">Choose Your Game</h1>
        <p className="gh-subtitle">{mergedGames.length} ways to explore Nigeria</p>
      </div>

      {/* ── Game Cards Grid ── */}
      <div className="gh-grid">
        {mergedGames.map(game => {
          const isComingSoon = game.status === 'coming_soon'
          const prog = progress.find(p => p.game_type === game.engineSlug)
          return (
            <button
              key={game.id}
              className={`gh-card ${isComingSoon ? 'game-card-coming-soon' : ''}`}
              onClick={() => !isComingSoon && handlePlayClick(game.id)}
              style={isComingSoon ? { cursor: 'default' } : {}}
            >
              {isComingSoon && (
                <div className="game-coming-soon-overlay">
                  <span className="cs-icon">{game.icon}</span>
                  <span>Coming Soon</span>
                </div>
              )}
              <div className="gh-card-img-wrap">
                <img src={game.image} alt={game.name} className="gh-card-img" loading="lazy" />
                <div className="gh-card-img-overlay" />
                <span className="gh-card-icon">{game.icon}</span>
                {game.difficulty && (
                  <span className={`gh-card-badge ${game.difficulty}`}>
                    {game.difficulty === 'easy' ? 'Beginner' : game.difficulty === 'medium' ? 'Intermediate' : 'Expert'}
                  </span>
                )}
              </div>
              <div className="gh-card-body">
                <h3 className="gh-card-name">{game.name}</h3>
                <p className="gh-card-tag">{game.tagline}</p>
                {/* Show level progress if user has played this game */}
                {prog ? (
                  <div className="gh-card-progress">
                    <div className="gh-card-prog-bar">
                      <div className="gh-card-prog-fill" style={{ width: `${Math.min(100, (prog.highest_level_reached / 50) * 100)}%`, background: game.color }} />
                    </div>
                    <span className="gh-card-prog-text">Lvl {prog.highest_level_reached} · {prog.total_coins_earned_here} coins</span>
                  </div>
                ) : (
                  <div className="gh-card-steps">
                    {game.steps.map((s, i) => (
                      <span key={i} className="gh-card-step">{s.emoji}</span>
                    ))}
                  </div>
                )}
              </div>
              <div className="gh-card-accent" style={{ background: game.color }} />
            </button>
          )
        })}
      </div>

    </section>
  )
}
