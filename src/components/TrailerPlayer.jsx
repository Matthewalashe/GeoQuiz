import { useEffect, useRef, useState } from 'react'
import { PlayFilled, PauseFilled, Speaker2Regular, SpeakerMuteRegular, FullScreenMaximizeRegular, FullScreenMinimizeRegular } from '@fluentui/react-icons'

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
export default function TrailerPlayer({ id, title }) {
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
    const onFs = () => setFull(document.fullscreenElement === wrap.current)
    document.addEventListener('fullscreenchange', onFs)
    return () => document.removeEventListener('fullscreenchange', onFs)
  }, [])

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
    const x = (e.touches?.[0]?.clientX ?? e.clientX) - box.left
    const t = Math.max(0, Math.min(1, x / box.width)) * length
    p.seekTo(t, true); setTime(t); wake()
  }
  const toggleFull = () => {
    const el = wrap.current; if (!el) return
    if (document.fullscreenElement) document.exitFullscreen?.()
    else (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el)
    wake()
  }

  const pct = length ? (time / length) * 100 : 0
  return (
    <div ref={wrap} className={`tp ${shown || !playing ? 'tp--shown' : ''} ${full ? 'tp--full' : ''}`} onMouseMove={wake}>
      <div className="tp-video"><div ref={host} title={`${title}: trailer`} /></div>
      {/* the tap layer: plays and pauses, and brings the controls back */}
      <button type="button" className="tp-tap" aria-label={playing ? 'Pause' : 'Play'} onClick={() => { if (shown || !playing) toggle(); else wake() }} />
      {!playing && ready && <span className="tp-big" aria-hidden="true"><PlayFilled /></span>}
      {!ready && <span className="tp-load" aria-hidden="true" />}
      <div className="tp-bar">
        <button type="button" className="tp-btn tp-btn--play" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <PauseFilled /> : <PlayFilled />}</button>
        <div className="tp-track" role="slider" aria-label="Trailer progress" aria-valuemin={0} aria-valuemax={Math.round(length)} aria-valuenow={Math.round(time)}
          tabIndex={0} onClick={seek} onTouchStart={seek} onTouchMove={seek}
          onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const t = time + (e.key === 'ArrowRight' ? 5 : -5); player.current?.seekTo(Math.max(0, t), true); setTime(Math.max(0, t)) } }}>
          <span className="tp-fill" style={{ width: `${pct}%` }} />
          <span className="tp-knob" style={{ left: `${pct}%` }} />
        </div>
        <span className="tp-time">{clock(time)} / {clock(length)}</span>
        <button type="button" className="tp-btn" onClick={toggleSound} aria-label={muted ? 'Sound on' : 'Mute'}>{muted ? <SpeakerMuteRegular /> : <Speaker2Regular />}</button>
        <button type="button" className="tp-btn" onClick={toggleFull} aria-label={full ? 'Exit full screen' : 'Full screen'}>{full ? <FullScreenMinimizeRegular /> : <FullScreenMaximizeRegular />}</button>
      </div>
    </div>
  )
}
