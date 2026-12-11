import { useEffect, useRef, useState, useCallback } from 'react'
import { CallFilled, CallEndFilled, MicRegular, MicOffRegular } from '@fluentui/react-icons'
import { supabase } from '../lib/supabase.js'
import { uuid } from '../lib/uuid.js'
import { getUserProfile, sendMessage } from '../lib/messaging.js'
import { callWords } from '../lib/media.js'
import { toast } from '../lib/share.js'
import { img, isImageUrl } from '../lib/imageOptimizer.js'
import './calls.css'

/*
 * Voice calls, the WhatsApp way: one tap in a chat rings the other person, on any page of Wanda (and as a
 * push notification when Wanda is closed). The sound goes straight between the two phones (WebRTC); a
 * relay carries it on networks that block that. The call itself is one row in `calls`: the caller writes
 * the offer, the person called writes the answer, both watch the row. The caller logs the call in the chat.
 */

const RING_SECS = 45
const FINISHED = ['declined', 'missed', 'cancelled', 'ended', 'busy']

let iceCache = null
async function iceServers() {
  if (iceCache && iceCache.until > Date.now()) return iceCache.list
  const fallback = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }]
  try {
    const { data } = await supabase.auth.getSession()
    const r = await fetch('/api/notify?ice=1', { headers: { Authorization: `Bearer ${data.session?.access_token || ''}` } })
    const j = await r.json()
    if (!Array.isArray(j.iceServers) || !j.iceServers.length) return fallback
    iceCache = { list: j.iceServers, until: Date.now() + 60 * 60e3 }
    return j.iceServers
  } catch { return fallback }
}

/** Wait until the phone has found its ways to be reached (or give up waiting and use what it has). */
function gathered(pc, ms = 3500) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve()
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms)
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); resolve() } })
  })
}

const sdp = (d) => (d ? { type: d.type, sdp: d.sdp } : null)
const nameOf = (p) => p?.username || p?.full_name || 'Wanda user'
const clock = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** Phone-like tones made in the browser: the caller hears ringback, the person called hears a ringtone. */
function makeTone(kind) {
  let ctx, timer, stopped = false
  try { ctx = new (window.AudioContext || window.webkitAudioContext)() } catch { return { stop() {} } }
  const beep = (freqs, start, len, vol) => {
    freqs.forEach((f) => {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f
      g.gain.setValueAtTime(0, ctx.currentTime + start)
      g.gain.linearRampToValueAtTime(vol, ctx.currentTime + start + 0.02)
      g.gain.setValueAtTime(vol, ctx.currentTime + start + len - 0.03)
      g.gain.linearRampToValueAtTime(0, ctx.currentTime + start + len)
      o.connect(g).connect(ctx.destination)
      o.start(ctx.currentTime + start); o.stop(ctx.currentTime + start + len + 0.05)
    })
  }
  const cycle = () => {
    if (stopped) return
    if (kind === 'ringback') { beep([400, 450], 0, 0.4, 0.05); beep([400, 450], 0.6, 0.4, 0.05) }
    else { beep([880, 1320], 0, 0.25, 0.08); beep([880, 1320], 0.35, 0.25, 0.08); beep([660, 990], 0.8, 0.35, 0.08) }
  }
  ctx.resume?.().catch(() => {})
  cycle()
  timer = setInterval(cycle, kind === 'ringback' ? 3000 : 2200)
  if (kind === 'ring' && navigator.vibrate) navigator.vibrate([500, 300, 500, 300, 500])
  return { stop() { stopped = true; clearInterval(timer); try { navigator.vibrate?.(0) } catch { /* */ } ctx.close?.().catch(() => {}) } }
}

export default function CallLayer({ session }) {
  const me = session?.user?.id
  const [call, setCall] = useState(null) // { id, role: 'out' | 'in', phase, other, conversationId, offer }
  const [muted, setMuted] = useState(false)
  const [secs, setSecs] = useState(0)
  const callRef = useRef(null)
  const pc = useRef(null)
  const stream = useRef(null)
  const rowSub = useRef(null)
  const tone = useRef(null)
  const ringTimer = useRef(null)
  const dropTimer = useRef(null)
  const connectedAt = useRef(0)
  const audioRef = useRef(null)

  const update = useCallback((patch) => setCall((c) => { const n = c ? { ...c, ...patch } : c; callRef.current = n; return n }), [])
  const stopTone = () => { tone.current?.stop(); tone.current = null }

  const cleanup = useCallback(() => {
    stopTone()
    clearTimeout(ringTimer.current); clearTimeout(dropTimer.current)
    try { pc.current?.close() } catch { /* */ }
    pc.current = null
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    if (rowSub.current) { supabase.removeChannel(rowSub.current); rowSub.current = null }
    if (audioRef.current) audioRef.current.srcObject = null
    setMuted(false)
  }, [])

  /** End the call on this phone; `status` is written to the row unless the other side already ended it. */
  const finish = useCallback(async (status, { write = true, note } = {}) => {
    const c = callRef.current
    if (!c || c.phase === 'over') return
    const talked = connectedAt.current ? (Date.now() - connectedAt.current) / 1000 : 0
    callRef.current = { ...c, phase: 'over' }
    cleanup()
    const final = status === 'ended' && !connectedAt.current ? (c.role === 'out' ? 'cancelled' : 'missed') : status
    if (write) {
      await supabase.from('calls').update({ status: final, ended_at: new Date().toISOString() }).eq('id', c.id).then(() => {}, () => {})
    }
    // the caller keeps the record in the chat
    if (c.role === 'out') {
      const media = { type: 'call', status: final, duration: Math.round(talked) }
      sendMessage(c.conversationId, me, callWords(media), false, media).catch(() => {})
    }
    connectedAt.current = 0
    setCall({ ...c, phase: 'over', note: note || (final === 'ended' ? `Call ended · ${clock(talked)}` : final === 'declined' ? 'Call declined' : final === 'busy' ? `${nameOf(c.other)} is on another call` : final === 'missed' ? (c.role === 'out' ? 'No answer' : 'Missed call') : 'Call ended') })
    setTimeout(() => setCall((cur) => { if (cur?.id === c.id && cur.phase === 'over') { callRef.current = null; return null } return cur }), 1600)
  }, [cleanup, me])

  /** Follow this call's row: the answer arriving, or the other person ending it. */
  const watch = useCallback((id) => {
    rowSub.current = supabase.channel(`call:${id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'calls', filter: `id=eq.${id}` }, async ({ new: row }) => {
        const c = callRef.current
        if (!c || c.id !== id || c.phase === 'over') return
        if (FINISHED.includes(row.status)) { finish(row.status, { write: false }); return }
        if (row.status === 'accepted' && c.role === 'out' && row.answer && pc.current && !pc.current.currentRemoteDescription) {
          stopTone(); clearTimeout(ringTimer.current)
          update({ phase: 'connecting' })
          try { await pc.current.setRemoteDescription(row.answer) } catch { finish('ended', { note: 'The call couldn’t connect' }) }
        }
      })
      .subscribe()
  }, [finish, update])

  /** The sound path between the two phones. */
  const makePeer = useCallback(async (local) => {
    const p = new RTCPeerConnection({ iceServers: await iceServers() })
    local.getTracks().forEach((t) => p.addTrack(t, local))
    p.ontrack = (e) => { if (audioRef.current) { audioRef.current.srcObject = e.streams[0]; audioRef.current.play?.().catch(() => {}) } }
    p.onconnectionstatechange = () => {
      const c = callRef.current
      if (!c || c.phase === 'over') return
      if (p.connectionState === 'connected') {
        clearTimeout(dropTimer.current)
        if (!connectedAt.current) connectedAt.current = Date.now()
        update({ phase: 'active' })
      } else if (p.connectionState === 'disconnected') {
        // a weak signal often comes back: give it a few seconds
        update({ phase: 'reconnecting' })
        clearTimeout(dropTimer.current)
        dropTimer.current = setTimeout(() => finish('ended', { note: 'Call dropped' }), 10000)
      } else if (p.connectionState === 'failed') {
        finish('ended', { note: connectedAt.current ? 'Call dropped' : 'The call couldn’t connect' })
      }
    }
    return p
  }, [finish, update])

  const microphone = async () => {
    if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) { toast('This browser can’t make calls.'); return null }
    try { return await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }) }
    catch { toast('Allow the microphone to make calls.'); return null }
  }

  // ── calling someone ──
  const placeCall = useCallback(async ({ conversationId, other }) => {
    if (!me || !other?.id || !conversationId) return
    if (callRef.current) { toast('You’re already on a call.'); return }
    const id = uuid()
    const c = { id, role: 'out', phase: 'starting', other, conversationId }
    callRef.current = c; setCall(c); setSecs(0)
    const local = await microphone()
    if (!local) { callRef.current = null; setCall(null); return }
    stream.current = local
    try {
      pc.current = await makePeer(local)
      await pc.current.setLocalDescription(await pc.current.createOffer({ offerToReceiveAudio: true }))
      await gathered(pc.current)
      if (callRef.current?.id !== id) return // hung up while starting
      watch(id)
      const { error } = await supabase.from('calls').insert({ id, conversation_id: conversationId, caller_id: me, callee_id: other.id, offer: sdp(pc.current.localDescription) })
      if (error) throw error
      update({ phase: 'calling' })
      tone.current = makeTone('ringback')
      ringTimer.current = setTimeout(() => finish('missed'), RING_SECS * 1000)
    } catch (e) {
      console.warn('[call]', e?.message)
      cleanup(); callRef.current = null; setCall(null)
      toast('The call didn’t go through. Try again.')
    }
  }, [me, makePeer, watch, update, finish, cleanup])

  useEffect(() => {
    const on = (e) => placeCall(e.detail || {})
    window.addEventListener('wanda:call', on)
    return () => window.removeEventListener('wanda:call', on)
  }, [placeCall])

  // ── being called ──
  const ringing = useCallback(async (row) => {
    if (!row || row.callee_id !== me || row.status !== 'ringing') return
    if (Date.now() - new Date(row.created_at).getTime() > RING_SECS * 1000) return
    if (callRef.current) {
      if (callRef.current.id !== row.id) supabase.from('calls').update({ status: 'busy', ended_at: new Date().toISOString() }).eq('id', row.id).then(() => {}, () => {})
      return
    }
    const c = { id: row.id, role: 'in', phase: 'ringing', other: { id: row.caller_id }, conversationId: row.conversation_id, offer: row.offer }
    callRef.current = c; setCall(c); setSecs(0)
    watch(row.id)
    tone.current = makeTone('ring')
    const left = RING_SECS * 1000 - (Date.now() - new Date(row.created_at).getTime())
    ringTimer.current = setTimeout(() => finish('missed'), Math.max(5000, left))
    const p = await getUserProfile(row.caller_id).catch(() => null)
    if (p && callRef.current?.id === row.id) update({ other: p })
  }, [me, watch, finish, update])

  useEffect(() => {
    if (!me || !supabase) return undefined
    const ch = supabase.channel(`calls-in:${me}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'calls', filter: `callee_id=eq.${me}` }, ({ new: row }) => ringing(row))
      .subscribe()
    // opened from the "Incoming voice call" notification, or came back to the app while it rings
    const catchUp = () => {
      if (document.visibilityState !== 'visible' || callRef.current) return
      supabase.from('calls').select('*').eq('callee_id', me).eq('status', 'ringing')
        .gt('created_at', new Date(Date.now() - RING_SECS * 1000).toISOString()).order('created_at', { ascending: false }).limit(1)
        .then(({ data }) => { if (data?.[0]) ringing(data[0]) }, () => {})
    }
    catchUp()
    document.addEventListener('visibilitychange', catchUp)
    return () => { supabase.removeChannel(ch); document.removeEventListener('visibilitychange', catchUp) }
  }, [me, ringing])

  async function accept() {
    const c = callRef.current
    if (!c || c.phase !== 'ringing') return
    stopTone(); clearTimeout(ringTimer.current)
    update({ phase: 'connecting' })
    const local = await microphone()
    if (!local) { finish('declined'); return }
    stream.current = local
    try {
      pc.current = await makePeer(local)
      await pc.current.setRemoteDescription(c.offer)
      await pc.current.setLocalDescription(await pc.current.createAnswer())
      await gathered(pc.current)
      const { error } = await supabase.from('calls').update({ answer: sdp(pc.current.localDescription), status: 'accepted', answered_at: new Date().toISOString() }).eq('id', c.id)
      if (error) throw error
    } catch (e) {
      console.warn('[call]', e?.message)
      finish('ended', { note: 'The call couldn’t connect' })
    }
  }

  function toggleMute() {
    const next = !muted
    stream.current?.getAudioTracks().forEach((t) => { t.enabled = !next })
    setMuted(next)
  }

  // the timer on an active call
  useEffect(() => {
    if (call?.phase !== 'active') return undefined
    const t = setInterval(() => setSecs(connectedAt.current ? (Date.now() - connectedAt.current) / 1000 : 0), 500)
    return () => clearInterval(t)
  }, [call?.phase])

  // closing the tab ends the call for the other person too
  useEffect(() => {
    const bye = () => {
      const c = callRef.current
      if (c && c.phase !== 'over') supabase.from('calls').update({ status: c.phase === 'ringing' ? 'declined' : 'ended', ended_at: new Date().toISOString() }).eq('id', c.id).then(() => {}, () => {})
    }
    window.addEventListener('pagehide', bye)
    return () => window.removeEventListener('pagehide', bye)
  }, [])
  useEffect(() => () => cleanup(), [cleanup])

  const other = call?.other
  const status = !call ? '' : call.phase === 'over' ? call.note
    : call.phase === 'starting' ? 'Starting call…'
    : call.phase === 'calling' ? 'Ringing…'
    : call.phase === 'ringing' ? 'Incoming voice call'
    : call.phase === 'connecting' ? 'Connecting…'
    : call.phase === 'reconnecting' ? 'Reconnecting…'
    : clock(secs)

  return (
    <>
      <audio ref={audioRef} autoPlay playsInline hidden />
      {call && (
        <div className={`vc vc--${call.phase}`} role="dialog" aria-modal="true" aria-label={`Voice call with ${nameOf(other)}`}>
          <div className="vc-top">
            <span className="vc-kind"><CallFilled /> Wanda voice call</span>
          </div>
          <div className="vc-who">
            <span className={`vc-avatar ${call.phase === 'calling' || call.phase === 'ringing' ? 'vc-avatar--pulse' : ''}`}>
              {isImageUrl(other?.avatar_url) ? <img src={img(other.avatar_url, 240)} alt="" /> : <b>{nameOf(other).charAt(0).toUpperCase()}</b>}
            </span>
            <h2>{other?.username || other?.full_name ? nameOf(other) : call.role === 'in' ? 'Someone on Wanda' : 'Wanda user'}</h2>
            <p className="vc-status" aria-live="polite">{status}</p>
          </div>
          <div className="vc-actions">
            {call.phase === 'ringing' ? (
              <>
                <button type="button" className="vc-btn vc-btn--end" onClick={() => finish('declined')} aria-label="Decline"><CallEndFilled /><small>Decline</small></button>
                <button type="button" className="vc-btn vc-btn--accept" onClick={accept} aria-label="Accept"><CallFilled /><small>Accept</small></button>
              </>
            ) : call.phase !== 'over' && (
              <>
                <button type="button" className={`vc-btn vc-btn--soft ${muted ? 'on' : ''}`} onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'Unmute' : 'Mute'}>
                  {muted ? <MicOffRegular /> : <MicRegular />}<small>{muted ? 'Unmute' : 'Mute'}</small>
                </button>
                <button type="button" className="vc-btn vc-btn--end" onClick={() => finish('ended')} aria-label="End call"><CallEndFilled /><small>End</small></button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  )
}
