import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { CoinIcon } from './Coins.jsx'
import './mascot.css'

// balance corrections and sign-outs aren't earning or spending, so they don't animate
const QUIET = new Set(['sync', 'signed_out', 'naira', 'daily_cap'])

/**
 * Coins earned fly up to the corner with a "+N"; coins spent drop away with a "−N".
 * Listens to every wallet change in the app (coinEconomy.js announces them).
 */
export default function CoinFx() {
  const { pathname } = useLocation()
  const [fx, setFx] = useState(null)

  useEffect(() => {
    let timer
    const on = (e) => {
      const { delta, reason } = e.detail || {}
      if (!delta || QUIET.has(reason) || pathname.startsWith('/world')) return
      const n = Math.min(12, Math.max(3, Math.round(Math.abs(delta) / 10)))
      setFx({ key: Date.now(), delta, coins: Array.from({ length: n }, (_, i) => i) })
      clearTimeout(timer)
      timer = setTimeout(() => setFx(null), 1800)
    }
    window.addEventListener('wanda:wallet-changed', on)
    return () => { window.removeEventListener('wanda:wallet-changed', on); clearTimeout(timer) }
  }, [pathname])

  if (!fx) return null
  const plus = fx.delta > 0
  return (
    <div className="coinfx" key={fx.key} aria-live="polite">
      <span className={`coinfx-label ${plus ? '' : 'minus'}`}><CoinIcon /> {plus ? '+' : '−'}{Math.abs(fx.delta).toLocaleString('en-NG')}</span>
      {fx.coins.map((i) => plus ? (
        <i key={i} className="coinfx-coin" style={{
          '--x': '50%', '--y': '52%', '--d': `${i * 55}ms`,
          '--sx': `${(i % 2 ? 1 : -1) * (20 + i * 9)}px`, '--sy': `${-30 - (i % 3) * 18}px`,
          '--tx': 'calc(50vw - 80px)', '--ty': 'calc(-52vh + 24px)',
        }} />
      ) : (
        <i key={i} className="coinfx-drop" style={{ '--d': `${i * 70}ms`, '--sx': `${(i - fx.coins.length / 2) * 22}px` }} />
      ))}
    </div>
  )
}
