import { useEffect, useRef, useState } from 'react'
import { setWatching } from '../lib/watching.js'
import { PlayFilled, PauseFilled, Speaker2Regular, SpeakerMuteRegular, FullScreenMaximizeRegular, FullScreenMinimizeRegular, SkipBack10Regular, SkipForward10Regular } from '@fluentui/react-icons'

// The YouTube IFrame API, loaded once for every trailer on the site.
let apiReady
function loadApi() {
  if (apiReady) return apiReady
  apiReady = new Promise((resolve) => {
    if (window.YT?.Player) { resolve(window.YT); return }
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT) }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    document.head.appendChild(s)
  })
  return apiReady
}

const clock = (t) => {
  const s = Math.max(0, Math.floor(t || 0))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/**
 * A YouTube trailer in Wanda's own player: YouTube's controls are off and ours sit on top (gold play button,
 * a gold progress bar you can drag, the time, sound and full screen). YouTube's own logo stays where YouTube
 * puts it, as its terms require.
 */
export default function TrailerPlayer({ id, title, film = false, actions, children }) {
  const wrap = useRef(null)
  const host = useRef(null)
  const player = useRef(null)
  const hideTimer = useRef(null)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [time, setTime] = useState(0)
  const [length, setLength] = useState(0)
  const [shown, setShown] = useState(true)
  const [full, setFull] = useState(false)
  const [fake, setFake] = useState(false) // full screen drawn by us where the browser has none (iPhone)

  useEffect(() => {
    let live = true
    loadApi().then((YT) => {
      if (!live || !host.current) return
      player.current = new YT.Player(host.current, {
        videoId: id,
        host: 'https://www.youtube-nocookie.com',
        playerVars: { autoplay: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, fs: 0, disablekb: 1 },
        events: {
          onReady: (e) => { if (!live) return; setReady(true); setLength(e.target.getDuration() || 0); e.target.playVideo() },
          onStateChange: (e) => {
            if (!live) return
            setPlaying(e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.BUFFERING)
            if (e.data === YT.PlayerState.ENDED) setShown(true)
            setLength(player.current?.getDuration?.() || 0)
          },
        },
      })
    })
    return () => { live = false; try { player.current?.destroy?.() } catch { /* already gone */ } }
  }, [id])

  // a film playing holds anything that would pop up over it
  useEffect(() => {
    if (!film) return undefined
    setWatching(playing)
    return () => setWatching(false)
  }, [film, playing])

  // the clock and the bar
  useEffect(() => {
    if (!playing) return undefined
    const t = setInterval(() => setTime(player.current?.getCurrentTime?.() || 0), 250)
    return () => clearInterval(t)
  }, [playing])

  // controls fade while it plays, and come back on a tap or a move
  function wake() {
    setShown(true)
    clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setShown(false), 2600)
  }
  useEffect(() => () => clearTimeout(hideTimer.current), [])
  useEffect(() => {
    const onFs = () => {
      const on = (document.fullscreenElement || document.webkitFullscreenElement) === wrap.current
      setFull(on)
      if (!on) try { screen.orientation?.unlock?.() } catch { /* not supported */ }
    }
    document.addEventListener('fullscreenchange', onFs)
    document.addEventListener('webkitfullscreenchange', onFs)
    return () => { document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('webkitfullscreenchange', onFs) }
  }, [])
  // the phone's own full screen (iPhone): no scrolling behind it, and Escape or back closes it
  useEffect(() => {
    if (!fake) return undefined
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => { if (e.key === 'Escape') setFake(false) }
    // the back swipe closes full screen instead of leaving the page
    window.history.pushState({ ...window.history.state, tpFull: true }, '')
    const onBack = () => setFake(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('popstate', onBack)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('popstate', onBack)
      if (window.history.state?.tpFull) window.history.back() // closed with the button: drop the extra step
    }
  }, [fake])

  const toggle = () => {
    const p = player.current; if (!p) return
    if (playing) { p.pauseVideo(); setShown(true) } else { p.playVideo(); wake() }
  }
  const toggleSound = () => {
    const p = player.current; if (!p) return
    if (muted) { p.unMute(); setMuted(false) } else { p.mute(); setMuted(true) }
    wake()
  }
  const seek = (e) => {
    const p = player.current; if (!p || !length) return
    const box = e.currentTarget.getBoundingClientRect()
    // turned sideways on a phone held upright, the bar runs top to bottom
    const sideways = fake && window.matchMedia('(orientation: portrait)').matches
    const f = sideways
      ? ((e.touches?.[0]?.clientY ?? e.clientY) - box.top) / box.height
      : ((e.touches?.[0]?.clientX ?? e.clientX) - box.left) / box.width
    const t = Math.max(0, Math.min(1, f)) * length
    p.seekTo(t, true); setTime(t); wake()
  }
  const skip = (by) => {
    const p = player.current; if (!p) return
    const t = Math.max(0, Math.min(length || Infinity, (p.getCurrentTime?.() || time) + by))
    p.seekTo(t, true); setTime(t); wake()
  }
  const pause = () => { player.current?.pauseVideo?.(); setShown(true) }
  const toggleFull = async () => {
    const el = wrap.current; if (!el) return
    wake()
    if (fake) { setFake(false); return }
    if (document.fullscreenElement || document.webkitFullscreenElement) { (document.exitFullscreen || document.webkitExitFullscreen)?.call(document); return }
    const go = el.requestFullscreen || el.webkitRequestFullscreen
    if (!go) { setFake(true); return }
    try {
      await go.call(el)
      // turn to landscape, as a film should be watched
      try { await screen.orientation?.lock?.('landscape') } catch { /* desktop, or the phone won't */ }
    } catch { setFake(true) }
  }

  const pct = length ? (time / length) * 100 : 0
  return (
    <div ref={wrap} className={`tp ${shown || !playing ? 'tp--shown' : ''} ${full || fake ? 'tp--full' : ''} ${fake ? 'tp--fake' : ''}`} onMouseMove={wake}>
      <div className="tp-video"><div ref={host} title={`${title}: trailer`} /></div>
      {/* the tap layer: plays and pauses, and brings the controls back */}
      <button type="button" className="tp-tap" aria-label={playing ? 'Pause' : 'Play'} onClick={() => { if (shown || !playing) toggle(); else wake() }} />
      {!playing && ready && <span className="tp-big" aria-hidden="true"><PlayFilled /></span>}
      {!ready && <span className="tp-load" aria-hidden="true" />}
      <div className="tp-bar">
        {film && <button type="button" className="tp-btn" onClick={() => skip(-10)} aria-label="Back 10 seconds"><SkipBack10Regular /></button>}
        <button type="button" className="tp-btn tp-btn--play" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <PauseFilled /> : <PlayFilled />}</button>
        {film && <button type="button" className="tp-btn" onClick={() => skip(10)} aria-label="Forward 10 seconds"><SkipForward10Regular /></button>}
        <div className="tp-track" role="slider" aria-label="Trailer progress" aria-valuemin={0} aria-valuemax={Math.round(length)} aria-valuenow={Math.round(time)}
          tabIndex={0} onClick={seek} onTouchStart={seek} onTouchMove={seek}
          onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const t = time + (e.key === 'ArrowRight' ? 5 : -5); player.current?.seekTo(Math.max(0, t), true); setTime(Math.max(0, t)) } }}>
          <span className="tp-fill" style={{ width: `${pct}%` }} />
          <span className="tp-knob" style={{ left: `${pct}%` }} />
        </div>
        <span className="tp-time">{clock(time)} / {clock(length)}</span>
        {actions && <span className="tp-acts" onClickCapture={pause}>{actions}</span>}
        <button type="button" className="tp-btn" onClick={toggleSound} aria-label={muted ? 'Sound on' : 'Mute'}>{muted ? <SpeakerMuteRegular /> : <Speaker2Regular />}</button>
        <button type="button" className="tp-btn" onClick={toggleFull} aria-label={full || fake ? 'Exit full screen' : 'Full screen'}>{full || fake ? <FullScreenMinimizeRegular /> : <FullScreenMaximizeRegular />}</button>
      </div>
      {children}
    </div>
  )
}
