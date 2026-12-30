const HOUR = 36e5
/** Midnight in Lagos at the start of a year. */
const midnight = (y) => Date.parse(`${y}-01-01T00:00:00+01:00`)

/**
 * The New Year on Home: the countdown from 26 December, then the welcome through 1 January (Lagos time).
 * { year, at, done } or null the rest of the year.
 */
export function newYear(now = Date.now()) {
  const y = new Date(now + HOUR).getUTCFullYear()
  if (now < midnight(y) + 24 * HOUR) return { year: y, at: midnight(y), done: true }
  const at = midnight(y + 1)
  return at - now <= 6 * 24 * HOUR ? { year: y + 1, at, done: false } : null
}
