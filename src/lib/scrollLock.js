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

function pin() {
  const root = document.documentElement
  const bar = window.innerWidth - root.clientWidth // a computer's scrollbar, 0 on phones
  before = root.style.overflow
  root.style.overflow = 'hidden'
  document.body.style.overflow = 'hidden'
  if (bar > 0) document.body.style.paddingRight = `${bar}px`
  root.classList.add('scroll-held')
}

function unpin() {
  const root = document.documentElement
  root.style.overflow = before
  document.body.style.overflow = ''
  document.body.style.paddingRight = ''
  root.classList.remove('scroll-held')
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
  '.cva-viewer', '.cva-sheet-back', '.pcp-overlay', '.tp--fake',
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
