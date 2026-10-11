import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getPostcards } from '../lib/cms.js'
import { playCorrect, playWrong, vibrate } from '../engine/audio.js'
import { autoSubmitScore } from '../engine/leaderboard.js'
import { addXP } from '../engine/xp.js'
import { calculateGameReward, addCoins } from '../engine/coinEconomy.js'
import { completeLevel } from '../lib/gameService.js'
import { supabase } from '../lib/supabase.js'
import GameContinueModal from './GameContinueModal.jsx'
import { useGameMusic } from '../engine/useGameMusic.js'

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ── Level config ──
const LEVEL_KEY = 'wanda_postcards_level'
const USED_KEY = 'wanda_postcards_used'
const QUESTIONS_PER_ROUND = 8

function getStoredLevel() {
  return parseInt(localStorage.getItem(LEVEL_KEY) || '1', 10)
}
function setStoredLevel(level) {
  localStorage.setItem(LEVEL_KEY, String(level))
}
function getUsedIds() {
  try { return JSON.parse(localStorage.getItem(USED_KEY) || '[]') } catch { return [] }
}
function addUsedIds(ids) {
  const merged = [...new Set([...getUsedIds(), ...ids])]
  localStorage.setItem(USED_KEY, JSON.stringify(merged))
}

function getLevelConfig(level) {
  if (level <= 5) return { passThreshold: 5, questionsPerRound: QUESTIONS_PER_ROUND }
  if (level <= 15) return { passThreshold: 6, questionsPerRound: QUESTIONS_PER_ROUND }
  return { passThreshold: 7, questionsPerRound: QUESTIONS_PER_ROUND }
}

export default function PostCards() {
  const navigate = useNavigate()
  const [allQuestions, setAllQuestions] = useState([])
  const [contentPacks, setContentPacks] = useState([])
  const [cmsLoading, setCmsLoading] = useState(true)
  const [cmsError, setCmsError] = useState(null)

  // Level progression
  const [level, setLevel] = useState(() => getStoredLevel())
  const levelConfig = getLevelConfig(level)

  // Fallback postcards if CMS is empty
  const FALLBACK_POSTCARDS = [
    { id: 'fb-1', image: '/images/postcards/third-mainland-bridge.png', question: 'What is this famous Lagos landmark?', options: ['Third Mainland Bridge','Lekki Bridge','Carter Bridge','Eko Bridge'], correct: 0, category: 'landmarks', fact: 'Third Mainland Bridge is the longest bridge in Africa at 11.8km.', pack: 'lagos' },
    { id: 'fb-2', image: '', question: 'Which iconic building is this?', options: ['National Theatre','Aso Rock','Supreme Court','National Assembly'], correct: 0, category: 'landmarks', fact: 'The National Theatre was designed to resemble a military hat.', pack: 'lagos' },
    { id: 'fb-3', image: '/images/postcards/lekki-bridge.png', question: 'What bridge is shown here?', options: ['Carter Bridge','Lekki-Ikoyi Link Bridge','Third Mainland Bridge','Falomo Bridge'], correct: 1, category: 'landmarks', fact: 'The Lekki-Ikoyi Link Bridge is a cable-stayed bridge in Lagos.', pack: 'lagos' },
    { id: 'fb-4', image: '/images/postcards/badagry.png', question: 'Which historic area is this?', options: ['Badagry','Epe','Ikorodu','Lekki'], correct: 0, category: 'landmarks', fact: 'Badagry is known for its historical significance in the slave trade era.', pack: 'lagos' },
    { id: 'fb-5', image: '/images/postcards/nike-art-gallery.png', question: 'What is this cultural center?', options: ['Terra Kulture','Nike Art Gallery','MUSON Centre','Freedom Park'], correct: 1, category: 'landmarks', fact: 'Nike Art Gallery is the largest art gallery in West Africa.', pack: 'lagos' },
    { id: 'fb-6', image: '/images/postcards/independence.png', question: 'What monument is this?', options: ['National Monument','Freedom Statue','Independence Monument','Unity Fountain'], correct: 2, category: 'landmarks', fact: 'This monument commemorates Nigeria\'s independence on October 1, 1960.', pack: 'lagos' },
    { id: 'fb-7', image: '/images/postcards/olumo-rock.png', question: 'What natural landmark is this?', options: ['Zuma Rock','Olumo Rock','Aso Rock','Idanre Hills'], correct: 1, category: 'landmarks', fact: 'Olumo Rock served as a fortress for the Egba people during inter-tribal wars.', pack: 'nigeria' },
    { id: 'fb-8', image: '/images/postcards/tafawa-balewa-square.png', question: 'What is this Lagos venue?', options: ['Eko Atlantic','Tafawa Balewa Square','Bar Beach','Onikan Stadium'], correct: 1, category: 'landmarks', fact: 'Tafawa Balewa Square hosted Nigeria\'s Independence Day ceremony in 1960.', pack: 'lagos' },
  ]

  function fetchData() {
    getPostcards().then(({ data, error }) => {
      if (error) { setCmsError(error); setCmsLoading(false); return }
      // Filter out entries with invalid options
      const valid = (data || []).filter(q => Array.isArray(q.options) && q.options.length >= 2)
      const finalData = valid.length > 0 ? valid : FALLBACK_POSTCARDS
      setAllQuestions(finalData)
      // Build content packs from fetched data
      const cats = {}
      finalData.forEach(q => { cats[q.category] = (cats[q.category] || 0) + 1 })
      const packs = [{ id: 'all', label: 'All', count: finalData.length }]
 if (cats.visual) packs.push({ id: 'visual', label: ' Visual Guess', count: cats.visual })
 if (cats.cultural) packs.push({ id: 'cultural', label: ' Cultural', count: cats.cultural })
 if (cats.hyperlocal) packs.push({ id: 'hyperlocal', label: ' Hyperlocal', count: cats.hyperlocal })
 if (cats.landmarks) packs.push({ id: 'landmarks', label: ' Landmarks', count: cats.landmarks })
 if (cats.nature) packs.push({ id: 'nature', label: ' Nature', count: cats.nature })
 if (cats.architecture) packs.push({ id: 'architecture', label: ' Architecture', count: cats.architecture })
 if (cats.food) packs.push({ id: 'food', label: ' Food', count: cats.food })
 if (cats.festivals) packs.push({ id: 'festivals', label: ' Festivals', count: cats.festivals })
      setContentPacks(packs)
      setCmsLoading(false)
    })
  }
  function loadData() { setCmsLoading(true); setCmsError(null); fetchData() }
  useEffect(() => { fetchData() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const [pack, setPack] = useState('all')
  const [started, setStarted] = useState(false)
  useGameMusic('postcards', started)
  const [questions, setQuestions] = useState([])
  const [idx, setIdx] = useState(0)
  const [selected, setSelected] = useState(null)
  const [phase, setPhase] = useState('playing') // playing | answered | continue
  const [score, setScore] = useState(0)
  const [results, setResults] = useState([])
  const [imgLoaded, setImgLoaded] = useState(false)
  const [imgError, setImgError] = useState(false)
  const [streak, setStreak] = useState(0)
  const [earnedXP, setEarnedXP] = useState(0)
  const [earnedCoins, setEarnedCoins] = useState(0)

  // Preload next image
  useEffect(() => {
    if (questions.length > 0 && idx + 1 < questions.length) {
      const nextImg = new Image()
      nextImg.src = questions[idx + 1].image
    }
  }, [idx, questions])

  // Pick questions for a level, avoiding recently used ones
  function pickQuestionsForLevel(lvl, pool) {
    const config = getLevelConfig(lvl)
    const usedIds = getUsedIds()
    // Filter by pack if selected
    const filtered = pack === 'all' ? pool : pool.filter(q => q.category === pack)
    // Exclude recently used
    const fresh = filtered.filter(q => !usedIds.includes(q.id || q.question))
    // If not enough fresh, use all
    const source = fresh.length >= config.questionsPerRound ? fresh : filtered
    return shuffle(source).slice(0, config.questionsPerRound)
  }

  function startGame() {
    const picked = pickQuestionsForLevel(level, allQuestions)
    if (picked.length === 0) {
      setCmsError('No questions available for this level. Please try again.')
      return
    }
    setQuestions(picked)
    setStarted(true)
  }

  function resetForLevel(lvl) {
    const picked = pickQuestionsForLevel(lvl, allQuestions)
    setQuestions(picked)
    setIdx(0)
    setSelected(null)
    setPhase('playing')
    setScore(0)
    setResults([])
    setImgLoaded(false)
    setImgError(false)
    setStreak(0)
    setEarnedXP(0)
    setEarnedCoins(0)
  }

  // Loading / Error
  if (cmsLoading) return <div className="game-lobby"><div className="lb-empty">Loading postcards...</div></div>
  if (cmsError) return (
    <div className="game-lobby">
      <button className="gh-back" onClick={() => navigate('/play')}>← Back</button>
      <div className="lb-empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
 <div style={{ fontSize: '2rem' }}></div>
        <p style={{ color: '#ef4444', fontSize: '0.9rem' }}>{cmsError}</p>
        <button onClick={loadData} style={{ padding: '0.5rem 1.2rem', background: '#0F1419', color: '#fff', border: 'none', borderRadius: '0.5rem', fontWeight: 600, cursor: 'pointer' }}>Try Again</button>
      </div>
    </div>
  )

  // Pack selector (only shown before starting)
  if (!started) {
    return (
      <section className="pc-pack-select">
        <button className="gh-back" onClick={() => navigate('/play')}>← Back</button>
 <h2 className="pc-pack-title"> PostCards</h2>
        <p className="pc-pack-sub">Level {level} · Choose a content pack</p>
        <div className="pc-packs">
          {contentPacks.map(p => (
            <button
              key={p.id}
              className={`pc-pack-card ${pack === p.id ? 'active' : ''}`}
              onClick={() => setPack(p.id)}
            >
              <span className="pc-pack-label">{p.label}</span>
              <span className="pc-pack-count">{p.count} cards</span>
            </button>
          ))}
        </div>
        <button className="gi-play-btn" style={{ background: '#8b5cf6' }} onClick={startGame}>
          Start Level {level} →
        </button>
      </section>
    )
  }

  const q = questions[idx]

  function handleSelect(optIdx) {
    if (phase !== 'playing') return
    setSelected(optIdx)
    const isCorrect = optIdx === q.correct
    if (isCorrect) {
      playCorrect(); vibrate([50])
      setScore(p => p + 100)
      setStreak(p => p + 1)
      try {
        const xpResult = addXP('CORRECT_ANSWER')
        setEarnedXP(prev => prev + (xpResult?.xpAdded || 10))
      } catch {}
    } else {
      playWrong(); vibrate([30, 50, 30])
      setStreak(0)
    }
    setResults(prev => [...prev, { id: q.id || q.question, question: q, selected: optIdx, correct: isCorrect }])
    setPhase('answered')
  }

  function next() {
    if (idx + 1 >= questions.length) {
      // Round complete: show continue modal
      const finalScore = score
      const maxScore = questions.length * 100
      // Award completion XP
      try {
        const xpResult = addXP('POSTCARD_COMPLETE')
        setEarnedXP(prev => prev + (xpResult?.xpAdded || 70))
      } catch {}
      // Award coins
      try {
        const coins = calculateGameReward(finalScore, maxScore)
        if (coins > 0) {
          addCoins(coins, 'PostCards reward', { serverAwarded: true })
          setEarnedCoins(coins)
        }
      } catch {}
      autoSubmitScore({
        gameType: 'postcards',
        score: finalScore,
        maxScore,
        questionCount: questions.length,
      })
      // Track used question IDs
      addUsedIds(questions.map(q => q.id || q.question))
      setPhase('continue')
      return
    }
    setIdx(p => p + 1); setSelected(null); setPhase('playing'); setImgLoaded(false); setImgError(false)
  }

  // ── Continue modal handlers ──
  const correctCount = results.filter(r => r.correct).length
  const passed = correctCount >= levelConfig.passThreshold

  async function syncLevelToDb(lvl) {
    try {
      if (!supabase) return
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user?.id) return
      await completeLevel(
        session.user.id,
        'postcards',
        lvl,
        correctCount,
        questions.length,
        results.map(r => ({
          question_id: r.id || String(r.question?.question),
          was_correct: r.correct
        }))
      )
    } catch (e) {
      console.warn('Level sync failed (non-fatal):', e.message)
    }
  }

  function handleContinue() {
    const nextLevel = level + 1
    setStoredLevel(nextLevel)
    setLevel(nextLevel)
    syncLevelToDb(level)
    resetForLevel(nextLevel)
    setStarted(true)
  }

  function handleReplay() {
    syncLevelToDb(level)
    resetForLevel(level)
    setStarted(true)
  }

  function handleCancel() {
    navigate('/play')
  }

  // ── Continue Modal (pass/fail gateway) ──
  if (phase === 'continue') {
    return (
      <GameContinueModal
        passed={passed}
        level={level}
        score={score}
        maxScore={questions.length * 100}
        correctCount={correctCount}
        totalQuestions={questions.length}
        passThreshold={levelConfig.passThreshold}
        gameTitle="PostCards"
 gameEmoji=""
        xpEarned={earnedXP}
        coinsEarned={earnedCoins}
        onContinue={handleContinue}
        onReplay={handleReplay}
        onCancel={handleCancel}
      />
    )
  }

  return (
    <section className="postcard-game">
      <div className="pc-hud">
 <span className="pc-hud-q"> {idx + 1}/{questions.length}</span>
        <div>
          <span style={{ color: '#a78bfa', fontSize: '0.75rem', marginRight: '0.5rem' }}>Lv.{level}</span>
          <span className="pc-hud-score">{score} pts</span>
 {streak >= 3 && <span className="pc-hud-streak">{streak}</span>}
        </div>
      </div>

      <div className="pc-image-wrap">
        {!imgLoaded && !imgError && <div className="pc-image-skeleton"><div className="pc-skeleton-pulse" /></div>}
        {imgError ? (
          <div className="pc-image-fallback">
 <span className="pc-fallback-emoji"></span>
            <span className="pc-fallback-text">Image unavailable</span>
          </div>
        ) : (
          <img src={q.image} alt="Postcard" className={`pc-image ${imgLoaded ? 'loaded' : ''}`}
            onLoad={() => setImgLoaded(true)}
            onError={() => { setImgError(true); setImgLoaded(true) }}
            draggable={false} />
        )}
        <div className="pc-image-badge">{q.category === 'visual' ? 'VISUAL GUESS' : q.category === 'cultural' ? 'CULTURAL' : q.category === 'hyperlocal' ? 'HYPERLOCAL' : (q.category || 'POSTCARD').toUpperCase()}</div>
      </div>

      <div className="pc-question"><h3>{q.question}</h3></div>

      <div className="pc-options">
        {(Array.isArray(q.options) ? q.options : (() => { try { return JSON.parse(q.options) } catch { return [] } })()).map((opt, i) => {
          let cls = 'pc-option'
          if (phase === 'answered') {
            if (i === q.correct) cls += ' correct'
            else if (i === selected && i !== q.correct) cls += ' wrong'
            else cls += ' dim'
          }
          return (
            <button key={i} className={cls} onClick={() => handleSelect(i)} disabled={phase !== 'playing'}>
              <span className="pc-opt-letter">{String.fromCharCode(65 + i)}</span>
              <span className="pc-opt-text">{opt}</span>
 {phase === 'answered' && i === q.correct && <span className="pc-opt-check"></span>}
 {phase === 'answered' && i === selected && i !== q.correct && <span className="pc-opt-check"></span>}
            </button>
          )
        })}
      </div>

      {phase === 'answered' && (
        <div className="pc-fact-bar">
          <p className="pc-fact">{q.fact}</p>
          <button className="pc-next-btn" onClick={next}>
            {idx + 1 >= questions.length ? 'See Results →' : 'Next Card →'}
          </button>
        </div>
      )}
    </section>
  )
}
