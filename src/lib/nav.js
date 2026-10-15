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
