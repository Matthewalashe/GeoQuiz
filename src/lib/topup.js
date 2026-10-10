/**
 * Open the wallet sheet from anywhere (it is mounted once in App).
 * tab: 'coins' to buy Wanda Coins, 'naira' to add real money.
 */
export function openTopUp(tab) {
  window.dispatchEvent(new CustomEvent('wanda:topup', { detail: { tab: tab === 'coins' ? 'coins' : 'naira' } }))
}
