// The welcome screens show once per device, before the sign-in page.
export const INTRO_KEY = 'wanda.intro.seen'
export const introSeen = () => { try { return localStorage.getItem(INTRO_KEY) === '1' } catch { return true } }
