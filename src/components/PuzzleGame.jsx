import { useState, useEffect, useRef } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { getPuzzleImages } from '../lib/cms.js'

function shuffleArr(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
import { playCorrect, playPinDrop, vibrate } from '../engine/audio.js'
import { addXP } from '../engine/xp.js'
import { calculateGameReward, addCoins } from '../engine/coinEconomy.js'
import { autoSubmitScore } from '../engine/leaderboard.js'
import ResultCard from './ResultCard.jsx'
import GameContinueModal from './GameContinueModal.jsx'
import { completeLevel } from '../lib/gameService.js'
import { supabase } from '../lib/supabase.js'
import { useGameMusic } from '../engine/useGameMusic.js'

// ── Level config ──
const LEVEL_KEY = 'wanda_puzzle_level'
function getStoredLevel() { return parseInt(localStorage.getItem(LEVEL_KEY) || '1', 10) }
function setStoredLevel(level) { localStorage.setItem(LEVEL_KEY, String(level)) }
function getGridForLevel(level) {
  if (level <= 5) return 3
  if (level <= 15) return 4
  return 5
}

const DEFAULT_GRID = 3

function createTiles(grid) {
  const g = grid || DEFAULT_GRID
  return Array.from({ length: g * g }, (_, i) => i)
}

function shuffleTiles(grid) {
  const a = createTiles(grid)
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  // Don't start solved
  if (a.every((t, i) => t === i)) [a[0], a[1]] = [a[1], a[0]]
  return a
}

function isSolved(tiles) {
  return tiles.every((t, i) => t === i)
}

export default function PuzzleGame() {
  const navigate = useNavigate()
  const location = useLocation()
  const [puzzles, setPuzzles] = useState([])
  const [cmsLoading, setCmsLoading] = useState(true)
  const [cmsError, setCmsError] = useState(null)

  // Level progression
  const [level, setLevel] = useState(() => getStoredLevel())
  const GRID = getGridForLevel(level)
  const [earnedXP, setEarnedXP] = useState(0)
  const [earnedCoins, setEarnedCoins] = useState(0)

  function loadPuzzles() {
    setCmsLoading(true); setCmsError(null)
    getPuzzleImages().then(({ data, error }) => {
      if (error) { setCmsError(error); setCmsLoading(false); return }
      setPuzzles(shuffleArr(data))
      setCmsLoading(false)
    })
  }
  useEffect(() => { loadPuzzles() }, [])
  const [puzzleIdx, setPuzzleIdx] = useState(0)
  const [tiles, setTiles] = useState(() => createTiles(GRID))
  const [selected, setSelected] = useState(null)
  const [moves, setMoves] = useState(0)
  const [phase, setPhase] = useState('preview') // preview | playing | solved | continue | allDone
  useGameMusic('puzzle', phase === 'playing')
  const [timer, setTimer] = useState(0)
  const [score, setScore] = useState(0)
  const [results, setResults] = useState([])
  const [menuOpen, setMenuOpen] = useState(false)
  const [showQuitModal, setShowQuitModal] = useState(false)
  const [pendingNav, setPendingNav] = useState(null)
  const [imgLoaded, setImgLoaded] = useState(false)
  const intervalRef = useRef(null)

  // Lock body scroll while game is mounted
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = '' }
  }, [])

  // Fallback puzzles if CMS is empty
  const FALLBACK_PUZZLES = [
    { id: 'fb-1', label: 'Third Mainland Bridge', image: '/images/postcards/third-mainland-bridge.png', difficulty: 2, description: 'At 11.8km, the Third Mainland Bridge is the longest bridge in Africa. It connects Lagos Island to the mainland across the Lagos Lagoon and was completed in 1990.' },
    { id: 'fb-2', label: 'National Theatre', image: '', difficulty: 2, description: 'The National Theatre in Iganmu, Lagos was built in 1976 for the Festival of Arts and Culture (FESTAC \'77). Its distinctive hat-shaped design was inspired by a military officer\'s cap.' },
    { id: 'fb-3', label: 'Lekki-Ikoyi Link Bridge', image: '/images/postcards/lekki-bridge.png', difficulty: 3, description: 'The Lekki-Ikoyi Link Bridge is a cable-stayed bridge in Lagos completed in 2013. Its beautiful LED lights make it one of the most photographed landmarks in Lagos at night.' },
  ]

  // Use fallback if CMS is empty
  const activePuzzles = puzzles.length > 0 ? puzzles : FALLBACK_PUZZLES

  const puzzle = activePuzzles[puzzleIdx % activePuzzles.length]
  const [showReveal, setShowReveal] = useState(false)

  // Timer
  useEffect(() => {
    if (phase !== 'playing') {
      clearInterval(intervalRef.current)
      return
    }
    intervalRef.current = setInterval(() => setTimer(t => t + 1), 1000)
    return () => clearInterval(intervalRef.current)
  }, [phase])

  // When image loads, show preview then scramble
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!imgLoaded) return
    setPhase('preview')
    const t = setTimeout(() => {
      setTiles(shuffleTiles(GRID))
      setPhase('playing')
    }, 2500)
    return () => clearTimeout(t)
  }, [imgLoaded])
  /* eslint-enable react-hooks/set-state-in-effect */

  function handleTileClick(idx) {
    if (phase !== 'playing') return
    if (selected === null) {
      setSelected(idx)
      playPinDrop()
    } else {
      const newTiles = [...tiles]
      ;[newTiles[selected], newTiles[idx]] = [newTiles[idx], newTiles[selected]]
      setTiles(newTiles)
      setSelected(null)
      setMoves(prev => prev + 1)
      if (isSolved(newTiles)) {
        clearInterval(intervalRef.current)
        playCorrect(); vibrate([100])
        const actualMoves = moves + 1
        const stars = actualMoves < 10 ? 3 : actualMoves < 20 ? 2 : 1
        const timeBonus = timer < 30 ? 50 : timer < 60 ? 25 : 0
        const pts = stars * 100 + timeBonus
        setScore(prev => prev + pts)
        addXP('PUZZLE_COMPLETE')
        try {
          const finalScore = score + pts
          const pct = Math.round((finalScore / (activePuzzles.length * 300)) * 100)
          const coins = calculateGameReward(pct)
          if (coins > 0) addCoins(coins, 'Puzzle game reward', { serverAwarded: true })
        } catch {}
        setResults(prev => [...prev, { puzzle, moves: actualMoves, time: timer, stars, timeBonus }])
        setPhase('solved')
        setShowReveal(false)
      }
    }
  }

  function nextPuzzle() {
    if (puzzleIdx + 1 >= activePuzzles.length) {
      setPhase('allDone')
      autoSubmitScore({ gameType: 'puzzle', score, maxScore: activePuzzles.length * 300, questionCount: activePuzzles.length })
      setPhase('continue')
      return
    }
    setPuzzleIdx(prev => prev + 1)
    setTiles(createTiles(GRID))
    setSelected(null)
    setMoves(0)
    setTimer(0)
    setImgLoaded(false)
  }

  function restart() {
    setPuzzleIdx(0); setResults([]); setMoves(0); setTimer(0)
    setTiles(createTiles(GRID)); setSelected(null); setImgLoaded(false)
  }

  const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

  // Loading / Error
  if (cmsLoading) return <div className="game-lobby"><div className="lb-empty">Loading puzzles...</div></div>
  if (cmsError) return (
    <div className="game-lobby">
      <button className="gh-back" onClick={() => navigate('/play')}>← Back</button>
      <div className="lb-empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
 <div style={{ fontSize: '2rem' }}></div>
        <p style={{ color: '#ef4444', fontSize: '0.9rem' }}>{cmsError}</p>
        <button onClick={loadPuzzles} style={{ padding: '0.5rem 1.2rem', background: '#0F1419', color: '#fff', border: 'none', borderRadius: '0.5rem', fontWeight: 600, cursor: 'pointer' }}>Try Again</button>
      </div>
    </div>
  )
  if (activePuzzles.length === 0) return (
    <div className="game-lobby">
      <button className="gh-back" onClick={() => navigate('/play')}>← Back</button>
      <div className="lb-empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
 <div style={{ fontSize: '2rem' }}></div>
        <p style={{ color: '#ef4444' }}>No puzzle images available. Add puzzles in the CMS.</p>
        <button onClick={loadPuzzles} style={{ padding: '0.5rem 1.2rem', background: '#0F1419', color: '#fff', border: 'none', borderRadius: '0.5rem', fontWeight: 600, cursor: 'pointer' }}>Try Again</button>
      </div>
    </div>
  )

  // ── Continue Modal ──
  if (phase === 'continue') {
    const totalStars = results.reduce((s, r) => s + r.stars, 0)
    const passed = totalStars >= results.length // at least 1 star per puzzle
    return (
      <GameContinueModal
        passed={passed}
        level={level}
        score={score}
        maxScore={activePuzzles.length * 300}
        correctCount={results.filter(r => r.stars >= 2).length}
        totalQuestions={activePuzzles.length * 3}
        passThreshold={activePuzzles.length}
        gameTitle="Puzzle"
 gameEmoji=""
        xpEarned={earnedXP}
        coinsEarned={earnedCoins}
        onContinue={() => {
          const nextLvl = level + 1
          setStoredLevel(nextLvl)
          setLevel(nextLvl)
          // Sync to DB
          try {
            (async () => {
              if (!supabase) return
              const { data: { session } } = await supabase.auth.getSession()
              if (!session?.user?.id) return
              await completeLevel(session.user.id, 'puzzle', level, totalStars, activePuzzles.length * 3, [])
            })();
          } catch {}
          setPuzzleIdx(0); setResults([]); setScore(0); setMoves(0); setTimer(0)
          setTiles(createTiles(GRID)); setSelected(null); setImgLoaded(false); setPhase('preview')
          setEarnedXP(0); setEarnedCoins(0)
        }}
        onReplay={() => {
          setPuzzleIdx(0); setResults([]); setScore(0); setMoves(0); setTimer(0)
          setTiles(createTiles(GRID)); setSelected(null); setImgLoaded(false); setPhase('preview')
          setEarnedXP(0); setEarnedCoins(0)
        }}
        onCancel={() => navigate('/play')}
      />
    )
  }

  if (phase === 'allDone') {
    const totalStars = results.reduce((s, r) => s + r.stars, 0)
    return (
      <section className="pz-results">
        <ResultCard
          score={totalStars * 100}
          maxScore={activePuzzles.length * 300}
          gameType="puzzle"
          totalQuestions={activePuzzles.length * 3}
          pointsEarned={totalStars * 100}
          gameTitle="Puzzle"
 gameEmoji=""
          onPlayAgain={() => {
            setPuzzleIdx(0); setResults([]); setScore(0); setMoves(0); setTimer(0)
            setTiles(createTiles(GRID)); setSelected(null); setImgLoaded(false); setPhase('preview')
          }}
        >
          <div className="pz-results-list">
            {results.map((r, i) => (
              <div key={i} className="pz-result-row">
                <span className="pz-rr-name">{r.puzzle.label || r.puzzle.title || 'Puzzle'}</span>
                <span className="pz-rr-moves">{r.moves} moves</span>
                <span className="pz-rr-time">{formatTime(r.time)}</span>
 <span className="pz-rr-stars">{''.repeat(r.stars)}</span>
              </div>
            ))}
          </div>
        </ResultCard>
      </section>
    )
  }

  function handleQuit(dest) {
    setPendingNav(dest)
    if (phase === 'playing') setShowQuitModal(true)
    else navigate(dest)
  }

  return (
    <section className="game-screen puzzle-game">
      {/* Quit modal */}
      {showQuitModal && (
        <div className="quit-overlay" onClick={() => setShowQuitModal(false)}>
          <div className="quit-modal" onClick={e => e.stopPropagation()}>
            <h3>Quit Game?</h3>
            <p>Your progress will be lost.</p>
            <div className="quit-actions">
              <button className="btn btn-primary" onClick={() => setShowQuitModal(false)}>Keep Playing</button>
              <button className="btn btn-outline quit-confirm" onClick={() => navigate(pendingNav || '/')}>Quit</button>
            </div>
          </div>
        </div>
      )}

      {/* Menu sidebar */}
      <div className={`legend-sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="legend-section sidebar-nav">
          <button className="sidebar-nav-btn" onClick={() => handleQuit('/')}>Home</button>
          <button className="sidebar-nav-btn" onClick={() => handleQuit('/play')}>New Game</button>
          <button className="sidebar-nav-btn" onClick={() => window.location.reload()}>Restart</button>
          <button className="sidebar-nav-btn sidebar-quit" onClick={() => handleQuit('/')}>Quit</button>
        </div>
      </div>
      <button className={`legend-toggle ${menuOpen ? 'shifted' : ''}`} onClick={() => setMenuOpen(!menuOpen)}>
 {menuOpen ? '' : ''}
      </button>

      {/* Floating HUD */}
      <div className="game-hud" style={{ borderImage: 'none', borderColor: 'var(--border)' }}>
        <div className="hud-left">
 <span className="hud-counter"> {puzzleIdx + 1}/{activePuzzles.length}</span>
        </div>
        <div className="hud-right">
          <span className="hud-score">{score} pts</span>
        </div>
      </div>

      <div className="pg-body" style={{ marginTop: '70px', padding: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <div className="pz-stats">
 <span className="pz-stat"> {formatTime(timer)}</span>
 <span className="pz-stat"> {moves} moves</span>
 {phase === 'preview' && <span className="pz-stat pz-stat-preview"> Memorize!</span>}
      </div>

      {/* Reference image */}
      <div className="pz-ref">
        <img src={puzzle.image} alt={puzzle.label || 'Reference'} />
        <span>{puzzle.label || 'Reference'}</span>
      </div>

      {/* Puzzle board */}
      <div className="pz-board" style={{ '--grid': GRID }}>
        {(phase === 'preview' ? createTiles(GRID) : tiles).map((tileIdx, pos) => {
          const row = Math.floor(tileIdx / GRID)
          const col = tileIdx % GRID
          return (
            <div
              key={pos}
              className={`pz-tile ${selected === pos ? 'selected' : ''} ${phase === 'preview' ? 'preview' : ''} ${phase === 'solved' ? 'solved' : ''}`}
              onClick={() => handleTileClick(pos)}
              style={{
                backgroundImage: `url(${puzzle.image})`,
                backgroundSize: `${GRID * 100}% ${GRID * 100}%`,
                backgroundPosition: `${(col / (GRID - 1)) * 100}% ${(row / (GRID - 1)) * 100}%`,
              }}
            />
          )
        })}
      </div>

      {phase === 'playing' && (
        <p className="pz-instruction">Tap a tile to select, then tap another to swap</p>
      )}

      {/* Solved overlay */}
      {phase === 'solved' && (
        <div className="pz-solved">
          <div className="pz-solved-card">
 <div className="pz-solved-icon"></div>
            <h3>Puzzle Solved!</h3>
            <p>{moves} moves · {formatTime(timer)}{results[results.length-1]?.timeBonus > 0 ? ` · +${results[results.length-1].timeBonus} speed bonus!` : ''}</p>
            <div className="pz-reveal">
              <img src={puzzle.image} alt={puzzle.label || 'Puzzle'} className="pz-reveal-img" />
 <p className="pz-reveal-title"> {puzzle.label}</p>
            </div>
            {puzzle.description && (
              <div className="pz-solved-story">
 <span className="pz-solved-story-label"> The Story</span>
                <p className="pz-solved-fact">{puzzle.description}</p>
              </div>
            )}
            <button className="pz-next-btn" onClick={nextPuzzle}>
              {puzzleIdx + 1 >= activePuzzles.length ? 'See Results' : 'Next Puzzle'} →
            </button>
          </div>
        </div>
      )}

      {/* Hidden image preloader */}
      <img src={puzzle.image} alt="" style={{ display: 'none' }} onLoad={() => setImgLoaded(true)} />
      </div>
    </section>
  )
}
