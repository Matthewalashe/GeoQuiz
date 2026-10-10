/** Wanda Coins — the game currency (₦1 buys 10 coins; coins never turn back into Naira). */
export function CoinIcon({ size = '1.05em' }) {
  return (
    <svg className="coin-icon" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="9.2" fill="#F5C518" />
      <circle cx="10" cy="10" r="6.9" fill="none" stroke="#B88C00" strokeWidth="1.2" />
      <path d="M6.1 7.2l1.5 5.6 1.5-3.9 1.5 3.9 1.5-5.6" fill="none" stroke="#7A5C00" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** An amount of coins with the coin mark, e.g. <Coins n={150} sign="+" />. */
export function Coins({ n, sign = '' }) {
  return (
    <span className="coins" aria-label={`${sign}${Math.round(n || 0)} coins`}>
      <CoinIcon />{sign}{Math.round(n || 0).toLocaleString('en-NG')}
    </span>
  )
}
