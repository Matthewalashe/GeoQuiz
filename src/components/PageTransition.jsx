import { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

// We place the page ourselves (the browser's own restore lands mid-page on lazy-loaded pages)
if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'

/**
 * Fades between pages, and puts each page where people expect it, like X:
 * a new page opens at the top, Back returns you to where you were, and a #link opens at that part.
 */
export default function PageTransition({ children }) {
  const location = useLocation()
  const navType = useNavigationType()
  const [displayChildren, setDisplayChildren] = useState(children)
  const [transitioning, setTransitioning] = useState(false)
  const prevPath = useRef(location.pathname)
  const positions = useRef(new Map()) // where you were on each page you've visited (by history entry)
  const key = useRef(location.key)
  const placedPath = useRef(location.pathname)
  const swapping = useRef(false)

  // remember how far down this page you are, for when you come Back to it
  useEffect(() => {
    let raf = 0
    const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (!swapping.current) positions.current.set(key.current, window.scrollY) }) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf) }
  }, [])

  useEffect(() => {
    if (prevPath.current !== location.pathname) {
      prevPath.current = location.pathname
      setTransitioning(true)
      // Fade out
      const timer = setTimeout(() => {
        setDisplayChildren(children)
        setTransitioning(false)
      }, 250)
      return () => clearTimeout(timer)
    } else {
      setDisplayChildren(children)
    }
  }, [children, location.pathname])

  // the instant the address changes, stop recording: the new page is already drawn underneath and
  // squashes the old page's scroll, which mustn't overwrite where you really were
  useLayoutEffect(() => {
    if (key.current !== location.key && placedPath.current !== location.pathname) swapping.current = true
  }, [location.key, location.pathname])

  // once the new page is in: the top, your old place (Back), or the #part asked for
  useLayoutEffect(() => {
    // wait until the new page is the one showing (the swap happens a moment after the address changes)
    if (transitioning || prevPath.current !== location.pathname || key.current === location.key) return undefined
    key.current = location.key
    // a filter or tab that only changes the address (?category=food) keeps you where you are
    if (placedPath.current === location.pathname && !location.hash) return undefined
    placedPath.current = location.pathname
    const back = navType === 'POP' ? positions.current.get(location.key) : null
    const place = () => {
      const target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null
      if (target) target.scrollIntoView({ block: 'start' })
      else window.scrollTo(0, back ?? 0)
    }
    place()
    requestAnimationFrame(() => { swapping.current = false })
    if (!back && !location.hash) return undefined
    // the page fills in a moment later (pictures, lists): keep placing you as it grows, for up to
    // 3 seconds or until you touch or scroll it yourself
    const ro = new ResizeObserver(() => place())
    ro.observe(document.body)
    const stop = () => { ro.disconnect(); clearTimeout(end) }
    const end = setTimeout(stop, 3000)
    window.addEventListener('touchstart', stop, { once: true, passive: true })
    window.addEventListener('wheel', stop, { once: true, passive: true })
    return () => { stop(); window.removeEventListener('touchstart', stop); window.removeEventListener('wheel', stop) }
  }, [transitioning, location.key, location.hash, location.pathname, navType])

  return (
    <div className={`page-transition ${transitioning ? 'page-exit' : 'page-enter'}`}>
      {displayChildren}
    </div>
  )
}
