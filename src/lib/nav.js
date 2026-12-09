// Back buttons go to the page the person came from inside Wanda. When there isn't one (they
// opened a shared link), they go to a sensible page instead of leaving the app or landing
// somewhere unexpected. React Router numbers in-app history entries in history.state.idx.
export function canGoBack() {
  return (window.history.state?.idx ?? 0) > 0
}

export function goBack(navigate, fallback = '/') {
  if (canGoBack()) navigate(-1)
  else navigate(fallback, { replace: true })
}

// The page at each in-app history entry, by its index (App notes every page as it opens).
const trail = new Map()
export function notePage(path) {
  const i = window.history.state?.idx
  if (i != null) trail.set(i, path)
}

/**
 * Leave a page that only stands between you and another one (signing in). When the page you're
 * going to is the one you came from, step back to it, so Back afterwards leaves it instead of
 * showing it twice; otherwise this page is replaced, so Back never returns to it.
 */
export function leaveTo(navigate, to) {
  const i = window.history.state?.idx ?? 0
  if (i > 0 && trail.get(i - 1) === to) navigate(-1)
  else navigate(to, { replace: true })
}
