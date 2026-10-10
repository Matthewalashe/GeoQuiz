/**
 * Sharing that never throws. navigator.share rejects when the person closes the sheet,
 * and the clipboard API is missing on some browsers; both used to surface as errors.
 */
export function toast(message) {
  window.dispatchEvent(new CustomEvent('wanda:toast', { detail: { message } }))
}

export async function copyText(text, done = 'Copied') {
  try {
    if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text)
    else {
      const el = document.createElement('textarea')
      el.value = text
      el.setAttribute('readonly', '')
      el.style.position = 'fixed'
      el.style.opacity = '0'
      document.body.appendChild(el)
      el.select()
      document.execCommand('copy')
      el.remove()
    }
    toast(done)
    return true
  } catch {
    toast('Could not copy. Long-press to copy instead.')
    return false
  }
}

/** Share a link with the system sheet, or copy it. Returns true when shared or copied. */
export async function shareLink({ title, text, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url })
      return true
    } catch (e) {
      if (e?.name === 'AbortError') return false // the person closed the sheet
    }
  }
  return copyText(text ? `${text}\n${url}` : url, 'Link copied')
}
