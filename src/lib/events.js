// Event timing shared by the events list and event pages.

/** When it starts and ends. Dates are stored at midnight with an optional "HH:MM" time. */
export function eventWindow(e) {
  const at = (date, time) => {
    if (!date) return null
    const d = new Date(date)
    const m = String(time || '').match(/^(\d{1,2}):(\d{2})/)
    if (m) d.setHours(+m[1], +m[2], 0, 0)
    return d
  }
  const start = at(e.start_date, e.start_time)
  // no end date: same day, at the end time, six hours after the start, or midnight
  let end = at(e.end_date || (e.end_time ? e.start_date : null), e.end_time || '23:59')
  if (!end && start) { end = new Date(start); if (e.start_time) end.setHours(end.getHours() + 6); else end.setHours(23, 59) }
  if (start && end && end < start) end.setDate(end.getDate() + 1) // runs past midnight
  return { start, end }
}

/** "Happening now", "Tomorrow", "In 5 days", "Ended". */
export function eventStatus(e, now) {
  const { start, end } = eventWindow(e)
  if (!start) return { label: '', live: false, ended: false }
  if (end && now > end) return { label: 'Ended', live: false, ended: true }
  if (now >= start) return { label: 'Happening now', live: true, ended: false }
  const days = Math.round((new Date(start).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5)
  return { label: days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : days < 7 ? `In ${days} days` : '', live: false, ended: false }
}
