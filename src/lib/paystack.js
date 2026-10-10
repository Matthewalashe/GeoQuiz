/** Paystack Inline (v2), loaded only when someone is about to pay. */
const PAYSTACK_JS = 'https://js.paystack.co/v2/inline.js'
export const PAYSTACK_PUBLIC_KEY = import.meta.env.VITE_PAYSTACK_PUBLIC_KEY || ''

let loading = null
export function loadPaystack() {
  if (window.PaystackPop) return Promise.resolve(window.PaystackPop)
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = PAYSTACK_JS
      s.async = true
      s.onload = () => (window.PaystackPop ? resolve(window.PaystackPop) : reject(new Error('Paystack did not load')))
      s.onerror = () => { loading = null; reject(new Error('Could not reach Paystack. Check your connection.')) }
      document.head.appendChild(s)
    })
  }
  return loading
}
