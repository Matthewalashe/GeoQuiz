/** Start a voice call from anywhere: startVoiceCall({ conversationId, other: { id, username, full_name, avatar_url } }).
 *  The call screen (components/CallLayer.jsx, mounted once in App) picks this up. */
export function startVoiceCall(detail) {
  window.dispatchEvent(new CustomEvent('wanda:call', { detail }))
}
