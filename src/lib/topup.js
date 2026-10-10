/** Open the "Add money" wallet sheet from anywhere (it is mounted once in App). */
export function openTopUp() {
  window.dispatchEvent(new CustomEvent('wanda:topup'))
}
