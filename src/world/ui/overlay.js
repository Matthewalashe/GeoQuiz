import { useSearchParams } from 'react-router-dom'

/** Open Wanda pages on top of the paused game (?biz=<id> or ?page=handymen|explore). */
export function useWandaOverlay() {
  const [, setParams] = useSearchParams()
  const open = (key, value) => setParams((p) => { const n = new URLSearchParams(p); n.set(key, value); return n })
  return { openBusiness: (id) => open('biz', id), openPage: (name) => open('page', name) }
}
