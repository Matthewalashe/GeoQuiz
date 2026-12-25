import { useEffect, useRef } from 'react'

/**
 * Back closes what's on top first, like a native app: while a sheet, menu or picker is open it
 * owns one step of history (same URL), so the phone's Back (or a swipe back) closes it instead
 * of leaving the page. Closing it any other way drops that step again, so history never piles up.
 */
export default function useBackClose(open, close) {
  const closeRef = useRef(close)
  useEffect(() => { closeRef.current = close })
  useEffect(() => {
    if (!open) return undefined
    const key = `layer-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
    window.history.pushState({ ...window.history.state, layer: key }, '')
    const onPop = () => { if (window.history.state?.layer !== key) closeRef.current() }
    window.addEventListener('popstate', onPop)
    return () => {
      window.removeEventListener('popstate', onPop)
      // closed with a button: step back off our entry (only if it's still the one on top)
      if (window.history.state?.layer === key) window.history.back()
    }
  }, [open])
}
