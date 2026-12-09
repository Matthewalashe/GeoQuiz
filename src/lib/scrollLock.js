/**
 * Holds the page still while a sheet, pop-up, viewer or side panel is open, like X: the panel
 * scrolls, the page behind it never does. The page's scroller is <html> (it clips sideways, so
 * hiding overflow on <body> alone does nothing), so that's what we hold. The page stays exactly
 * where it is, top bar included; on a computer the scrollbar's space is kept so nothing shifts.
 *
 * Every open dialog (aria-modal) and the menu drawer hold it automatically; anything else can
 * call lockScroll() / unlockScroll(). Holds are counted, so panels can stack.
 */
let holds = 0
let before = '' // <html>'s own setting (a game page holds it too), put back after

// iPhones still bounce the whole screen when a drag has nothing to scroll; while held, a drag only
// goes through where something can actually scroll that way (the panel, a photo strip, a map)
let sx = 0, sy = 0
const onStart = (e) => { const t = e.touches[0]; if (t) { sx = t.clientX; sy = t.clientY } }
function scrolls(el, dx, dy) {
  const across = Math.abs(dx) > Math.abs(dy)
  for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    if (n.matches?.('input, textarea, select, .leaflet-container, [data-free-touch]')) return true
    const cs = getComputedStyle(n)
    if (across) {
      if (/(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + 1) {
        if ((dx > 0 && n.scrollLeft > 0) || (dx < 0 && n.scrollLeft + n.clientWidth < n.scrollWidth - 1)) return true
      }
    } else if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 1) {
      if ((dy > 0 && n.scrollTop > 0) || (dy < 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1)) return true
    }
  }
  return false
}
const onMove = (e) => {
  if (e.touches.length > 1) return // pinch zoom stays theirs
  const t = e.touches[0]; if (!t) return
  const dx = t.clientX - sx, dy = t.clientY - sy
  if (!dx && !dy) return
  if (!scrolls(e.target, dx, dy) && e.cancelable) e.preventDefault()
}

function pin() {
  const root = document.documentElement
  const bar = window.innerWidth - root.clientWidth // a computer's scrollbar, 0 on phones
  before = root.style.overflow
  root.style.overflow = 'hidden'
  document.body.style.overflow = 'hidden'
  if (bar > 0) document.body.style.paddingRight = `${bar}px`
  root.classList.add('scroll-held')
  document.addEventListener('touchstart', onStart, { passive: true })
  document.addEventListener('touchmove', onMove, { passive: false })
}

function unpin() {
  const root = document.documentElement
  root.style.overflow = before
  document.body.style.overflow = ''
  document.body.style.paddingRight = ''
  root.classList.remove('scroll-held')
  document.removeEventListener('touchstart', onStart)
  document.removeEventListener('touchmove', onMove)
}

export function lockScroll() {
  if (holds++ === 0) pin()
}

export function unlockScroll() {
  if (holds === 0) return
  if (--holds === 0) unpin()
}

// open dialogs, the menu, and the full-screen layers that aren't marked as dialogs
const OPEN = [
  '[aria-modal="true"]', '.menu-drawer.open', '.ho-fab-scrim.open', '.fs-viewer-overlay', '.gal-lightbox',
  '.cva-viewer', '.cva-sheet-back', '.pcp-overlay', '.tp--fake', '.admin-modal-overlay', '.wm-modal', '.onboard-overlay',
  '.gal-modal-overlay', '.admin-sidebar.open',
].join(', ')
const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'

/** Call once: watches for dialogs and the menu opening and closing. */
export function installScrollLock() {
  if (typeof MutationObserver === 'undefined') return
  let held = false
  let raf = 0
  const check = () => {
    raf = 0
    const open = [...document.querySelectorAll(OPEN)].some(shown)
    if (open && !held) { held = true; lockScroll() }
    else if (!open && held) { held = false; unlockScroll() }
  }
  const soon = () => { if (!raf) raf = requestAnimationFrame(check) }
  new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-modal'] })
}
