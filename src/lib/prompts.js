// The app's own prompts (today's question, notifications, install, complete your profile) take turns:
// one a visit, and never over something the person is busy with (a sheet such as the post composer).

/** Something modal is open: a sheet, a dialog or another prompt. */
export const busyScreen = () => !!document.querySelector('[aria-modal="true"], .pl-drop, .pcp-overlay')

/** Take this visit's prompt slot. False when another prompt already had it. */
export function claimPrompt(name) {
  try {
    const had = sessionStorage.getItem('wanda_prompted')
    if (had && had !== name) return false
    sessionStorage.setItem('wanda_prompted', name)
  } catch { /* storage blocked: let it show */ }
  return true
}
