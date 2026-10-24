/** Flutterwave Inline checkout, loaded only when someone is about to pay. It opens over Wanda (no redirect). */
const FLW_JS = 'https://checkout.flutterwave.com/v3.js'
export const PAY_PUBLIC_KEY = import.meta.env.VITE_FLW_PUBLIC_KEY || ''

let loading = null
function loadFlutterwave() {
  if (window.FlutterwaveCheckout) return Promise.resolve(window.FlutterwaveCheckout)
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = FLW_JS
      s.async = true
      s.onload = () => (window.FlutterwaveCheckout ? resolve(window.FlutterwaveCheckout) : reject(new Error('Flutterwave did not load')))
      s.onerror = () => { loading = null; reject(new Error('Could not reach Flutterwave. Check your connection.')) }
      document.head.appendChild(s)
    })
  }
  return loading
}

/**
 * Open the checkout with what our server prepared (`checkout` from the payment routes, or built here
 * for wallet top-ups). Resolves with Flutterwave's response when the payer finishes; rejects with
 * { cancelled: true } if they close it first. Our server still verifies every payment.
 */
export async function openCheckout(checkout) {
  const FlutterwaveCheckout = await loadFlutterwave()
  return new Promise((resolve, reject) => {
    let finished = false
    const modal = FlutterwaveCheckout({
      ...checkout,
      public_key: PAY_PUBLIC_KEY,
      callback: (response) => {
        finished = true
        try { modal?.close() } catch { /* already closed */ }
        // a transfer can still be on its way ("pending"): the server's check decides
        if (['failed', 'cancelled'].includes(String(response?.status).toLowerCase())) reject(new Error('The payment did not go through. You have not been charged.'))
        else resolve(response)
      },
      onclose: () => { if (!finished) reject(Object.assign(new Error('Payment cancelled'), { cancelled: true })) },
    })
  })
}
