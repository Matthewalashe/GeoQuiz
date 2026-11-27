import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ImageMultipleRegular, BuildingRegular, LeafOneRegular, FoodRegular, PeopleRegular, EyeRegular, LocationRegular, SparkleRegular, CityRegular } from '@fluentui/react-icons'
import { getPostcards } from '../lib/cms.js'
import { playCorrect, playWrong, vibrate } from '../engine/audio.js'
import { addXP } from '../engine/xp.js'
import { finishGame } from '../engine/gameRewards.js'
import { completeLevel } from '../lib/gameService.js'
import { supabase } from '../lib/supabase.js'
import { img } from '../lib/imageOptimizer.js'
import { useGameMusic } from '../engine/useGameMusic.js'
import { GameHud, QuitDialog, AnswerOptions, NextBar, GameLobby, ChoiceCard, GameLoading, GameError, RoundEnd } from './games/kit.jsx'
import { LAGOS_PLACES } from '../lib/lagosPlaces.js'
import { orderRound } from '../lib/rounds.js'
import { unlockCards } from '../world/game/album.js'
import { toast } from '../lib/share.js'

function shuffle(arr) {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// ── Levels ──
const LEVEL_KEY = 'wanda_postcards_level'
const USED_KEY = 'wanda_postcards_used'
const PER_ROUND = 8
const POINTS = 100
const getStoredLevel = () => parseInt(localStorage.getItem(LEVEL_KEY) || '1', 10)
const setStoredLevel = (level) => localStorage.setItem(LEVEL_KEY, String(level))
function getUsedIds() {
  try { return JSON.parse(localStorage.getItem(USED_KEY) || '[]') } catch { return [] }
}
function addUsedIds(ids) {
  localStorage.setItem(USED_KEY, JSON.stringify([...new Set([...getUsedIds(), ...ids])].slice(-400)))
}
const passThreshold = (level) => (level <= 5 ? 5 : level <= 15 ? 6 : 7)

// used if the CMS has no postcards yet
const FALLBACK = [
  { id: 'fb-1', image: '/images/postcards/third-mainland-bridge.png', question: 'What is this famous Lagos landmark?', options: ['Third Mainland Bridge', 'Lekki Bridge', 'Carter Bridge', 'Eko Bridge'], correct: 0, category: 'landmarks', fact: 'Third Mainland Bridge is one of the longest bridges in Africa at 11.8 km.' },
  { id: 'fb-3', image: '/images/postcards/lekki-bridge.png', question: 'What bridge is shown here?', options: ['Carter Bridge', 'Lekki-Ikoyi Link Bridge', 'Third Mainland Bridge', 'Falomo Bridge'], correct: 1, category: 'landmarks', fact: 'The Lekki-Ikoyi Link Bridge is a cable-stayed bridge in Lagos.' },
  { id: 'fb-4', image: '/images/postcards/badagry.png', question: 'Which historic town is this?', options: ['Badagry', 'Epe', 'Ikorodu', 'Lekki'], correct: 0, category: 'landmarks', fact: 'Badagry holds some of Nigeria’s most important slave trade history sites.' },
  { id: 'fb-5', image: '/images/postcards/nike-art-gallery.png', question: 'What is this cultural centre?', options: ['Terra Kulture', 'Nike Art Gallery', 'MUSON Centre', 'Freedom Park'], correct: 1, category: 'landmarks', fact: 'Nike Art Gallery is one of the largest art galleries in West Africa.' },
  { id: 'fb-6', image: '/images/postcards/independence.png', question: 'What monument is this?', options: ['National Monument', 'Freedom Statue', 'Independence Monument', 'Unity Fountain'], correct: 2, category: 'landmarks', fact: 'It marks Nigeria’s independence on 1 October 1960.' },
  { id: 'fb-7', image: '/images/postcards/olumo-rock.png', question: 'What natural landmark is this?', options: ['Zuma Rock', 'Olumo Rock', 'Aso Rock', 'Idanre Hills'], correct: 1, category: 'nature', fact: 'Olumo Rock sheltered the Egba people during 19th-century wars.' },
  { id: 'fb-8', image: '/images/postcards/tafawa-balewa-square.png', question: 'What is this Lagos venue?', options: ['Eko Atlantic', 'Tafawa Balewa Square', 'Bar Beach', 'Onikan Stadium'], correct: 1, category: 'landmarks', fact: 'Tafawa Balewa Square hosted the 1960 Independence Day ceremony.' },
  { id: 'fb-9', image: '/images/postcards/zuma-rock.png', question: 'Which rock is this?', options: ['Zuma Rock', 'Olumo Rock', 'Aso Rock', 'Kufena Hills'], correct: 0, category: 'nature', fact: 'Zuma Rock rises about 725 m and is printed on the ₦100 note.' },
]

// Wanda World's landmark photos: name the place, collect its postcard for the album
const LAGOS_CARDS = LAGOS_PLACES.filter((p) => p.postcard).map((p, i, all) => {
  const others = shuffle(all.filter((o) => o.id !== p.id)).slice(0, 3).map((o) => o.name)
  const options = shuffle([p.name, ...others])
  return {
    id: `wl-${p.id}`, image: p.postcard.src, credit: p.postcard.credit, question: 'Which Lagos landmark is this?',
    options, correct: options.indexOf(p.name), category: 'lagos', card: p.card,
    fact: [p.story || p.blurb, p.didYouKnow && `Did you know? ${p.didYouKnow}`].filter(Boolean).join(String.fromCharCode(10, 10)),
  }
})

const PACKS = {
  lagos: { label: 'Lagos landmarks', icon: <CityRegular /> },
  visual: { label: 'Visual guess', icon: <EyeRegular /> },
  cultural: { label: 'Culture', icon: <PeopleRegular /> },
  hyperlocal: { label: 'Hyperlocal', icon: <LocationRegular /> },
  landmarks: { label: 'Landmarks', icon: <CityRegular /> },
  nature: { label: 'Nature', icon: <LeafOneRegular /> },
  architecture: { label: 'Architecture', icon: <BuildingRegular /> },
  food: { label: 'Food', icon: <FoodRegular /> },
  festivals: { label: 'Festivals', icon: <SparkleRegular /> },
}
const opts0 = (q) => optionsOf(q)[Number(q.correct)]
const optionsOf = (q) => (Array.isArray(q.options) ? q.options : (() => { try { return JSON.parse(q.options) } catch { return [] } })())

export default function PostCards() {
  const navigate = useNavigate()
  const [all, setAll] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [level, setLevel] = useState(() => getStoredLevel())

  function fetchData() {
    getPostcards().then(({ data, error: e }) => {
      const valid = (data || []).filter((q) => q.image && optionsOf(q).length >= 2 && Number.isInteger(Number(q.correct)))
      setAll([...LAGOS_CARDS, ...(valid.length ? valid : e ? [] : FALLBACK)])
      setLoading(false)
    })
  }
  useEffect(() => { fetchData() }, [])

  const counts = all.reduce((m, q) => ({ ...m, [q.category]: (m[q.category] || 0) + 1 }), {})
  const [pack, setPack] = useState('all')
  const [started, setStarted] = useState(false)
  useGameMusic('postcards', started)
  const [questions, setQuestions] = useState([])
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState(null)
  const [phase, setPhase] = useState('playing') // playing | answered | end
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [results, setResults] = useState([])
  const [loaded, setLoaded] = useState(false)
  const [broken, setBroken] = useState(false)
  const [earnedXP, setEarnedXP] = useState(0)
  const [earnedCoins, setEarnedCoins] = useState(0)
  const [quitting, setQuitting] = useState(false)

  // load the next picture early
  useEffect(() => {
    const nextQ = questions[idx + 1]
    if (nextQ?.image) { const im = new Image(); im.src = img(nextQ.image, 960) }
  }, [idx, questions])

  function begin(lvl = level) {
    const pool = pack === 'all' ? all : all.filter((q) => q.category === pack)
    const used = getUsedIds()
    const fresh = pool.filter((q) => !used.includes(q.id || q.question))
    const picks = orderRound(shuffle(fresh.length >= PER_ROUND ? fresh : pool).slice(0, PER_ROUND))
    if (!picks.length) { setError('No postcards in this pack yet.'); return }
    setQuestions(picks)
    setIdx(0); setPicked(null); setPhase('playing'); setScore(0); setStreak(0); setResults([])
    setLoaded(false); setBroken(false); setEarnedXP(0); setEarnedCoins(0)
    setLevel(lvl); setStarted(true)
  }

  const q = questions[idx]

  function answer(i) {
    if (phase !== 'playing') return
    setPicked(i)
    const right = i === Number(q.correct)
    if (right) {
      playCorrect(); vibrate([50])
      setScore((s) => s + POINTS)
      setStreak((s) => s + 1)
      setEarnedXP((x) => x + (addXP('CORRECT_ANSWER')?.xpAdded || 0))
      // naming a Wanda World landmark collects its postcard
      if (q.card) {
        const fresh = unlockCards([q.card])
        if (fresh.length) toast(`Postcard collected: ${opts0(q)}${fresh.milestone ? ` · +${fresh.milestone} coins album bonus` : ''}`)
      }
    } else {
      playWrong(); vibrate([30, 50, 30])
      setStreak(0)
    }
    setResults((r) => [...r, { id: q.id || q.question, correct: right }])
    setPhase('answered')
  }

  function next() {
    if (idx + 1 < questions.length) {
      setIdx((n) => n + 1); setPicked(null); setPhase('playing'); setLoaded(false); setBroken(false)
      return
    }
    const correct = results.filter((r) => r.correct).length
    setEarnedXP((x) => x + (addXP('POSTCARD_COMPLETE')?.xpAdded || 0))
    const { coins } = finishGame({ game: 'postcards', score, maxScore: questions.length * POINTS, correct, total: questions.length, label: 'PostCards' })
    setEarnedCoins(coins)
    addUsedIds(results.map((r) => r.id))
    syncLevel(level, correct)
    setPhase('end')
  }

  async function syncLevel(lvl, correct) {
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session?.user?.id) return
      await completeLevel(session.user.id, 'postcards', lvl, correct, questions.length, results.map((r) => ({ question_id: String(r.id), was_correct: r.correct })))
    } catch { /* progress saves next time */ }
  }

  if (loading) return <GameLoading text="Loading postcards…" />
  if (error) return <GameError message={error} onRetry={() => { setError(null); setLoading(true); fetchData() }} onBack={() => navigate('/play')} />

  if (!started) {
    return (
      <GameLobby title="PostCards" subtitle="Name the place in the photo. Learn something new every card." accent="#F5C518" level={level}
        cover="/images/postcards/olumo-rock.png" onBack={() => navigate('/play')}
        footer={<button type="button" className="ui-btn ui-btn--gold" onClick={() => begin()}>Play level {level}</button>}>
        <h3>Choose a pack</h3>
        <div className="gk-choices">
          <ChoiceCard icon={<ImageMultipleRegular />} label="All postcards" desc="A mix from every pack. Lagos landmarks you name go into your postcard album." meta={`${all.length} cards`} active={pack === 'all'} onClick={() => setPack('all')} />
          {Object.entries(PACKS).filter(([id]) => counts[id]).map(([id, p]) => (
            <ChoiceCard key={id} icon={p.icon} label={p.label} meta={`${counts[id]} cards`} active={pack === id} onClick={() => setPack(id)} />
          ))}
        </div>
      </GameLobby>
    )
  }

  if (phase === 'end') {
    const correct = results.filter((r) => r.correct).length
    const passed = correct >= passThreshold(level)
    return (
      <RoundEnd title="PostCards" passed={passed} level={level} score={score} maxScore={questions.length * POINTS}
        correct={correct} total={questions.length} passThreshold={passThreshold(level)} xp={earnedXP} coins={earnedCoins}
        onContinue={() => { const n = level + 1; setStoredLevel(n); begin(n) }}
        onReplay={() => begin(level)}
        onExit={() => navigate('/play')} />
    )
  }

  const opts = optionsOf(q)
  const right = Number(q.correct)
  const tag = PACKS[q.category]?.label || 'Postcard'
  return (
    <section className="gk-screen">
      <GameHud title="PostCards" level={level} index={phase === 'answered' ? idx + 1 : idx} total={questions.length}
        score={score} streak={streak} onExit={() => setQuitting(true)} />
      <div className="gk-body">
        <div className={`gk-photo ${loaded ? 'loaded' : ''}`}>
          {broken || !q.image
            ? <div className="gk-photo-missing">Picture unavailable</div>
            : <img key={q.image} src={img(q.image, 960)} alt="A place in Nigeria" className={loaded ? 'ready' : ''} draggable={false}
                onLoad={() => setLoaded(true)} onError={() => { setBroken(true); setLoaded(true) }} />}
          <span className="gk-photo-tag">{tag}</span>
          {q.credit?.author && <small className="gk-photo-credit">Photo: {q.credit.author}{q.credit.license ? ` · ${q.credit.license}` : ''}</small>}
        </div>
        <div className="gk-question"><h2>{q.question}</h2></div>
        <AnswerOptions options={opts} correct={right} picked={picked} revealed={phase === 'answered'} onPick={answer} />
        {phase === 'answered' && (
          <NextBar good={picked === right} headline={picked === right ? `Right! +${POINTS}` : `It’s ${opts[right]}`} fact={q.fact}
            label={idx + 1 >= questions.length ? 'Results' : 'Next card'} onNext={next} />
        )}
      </div>
      <QuitDialog open={quitting} summary={`${results.length} of ${questions.length} cards, ${score} points. This round won’t count.`}
        onStay={() => setQuitting(false)} onQuit={() => navigate('/play')} />
    </section>
  )
}
