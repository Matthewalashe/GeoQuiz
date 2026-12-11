/** Voice calls are on hold until the relay is set up and the 11 December call rules have run on the database.
 *  Turn this on to show the call button and let calls ring (also needs CF_TURN_KEY_ID and CF_TURN_KEY_API_TOKEN). */
export const CALLS_ON = false

/** Start a voice call from anywhere: startVoiceCall({ conversationId, other: { id, username, full_name, avatar_url } }).
 *  The call screen (components/CallLayer.jsx, mounted once in App) picks this up. */
export function startVoiceCall(detail) {
  if (!CALLS_ON) return
  window.dispatchEvent(new CustomEvent('wanda:call', { detail }))
}
