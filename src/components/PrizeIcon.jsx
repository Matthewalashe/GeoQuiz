// Prize illustrations for the invite campaign (the same set as the ad).
const PATHS = {
  voucher: <><path d="M12 28h76v44H12z" fill="currentColor" /><path d="M32 28v44" stroke="#fff" strokeWidth="4" strokeDasharray="5 5" /><path d="M52 60l20-20M54 42h.1M70 58h.1" stroke="#fff" strokeWidth="6" strokeLinecap="round" /></>,
  shirt: <path d="M20 22l14-8c3 5 8 7 14 7s11-2 14-7l14 8 8 18-14 6v40H26V46l-14-6z" fill="currentColor" />,
  cap: <><path d="M16 62c0-22 15-38 34-38s34 16 34 38z" fill="currentColor" /><path d="M10 62h62c10 0 16 4 16 8H10z" fill="currentColor" opacity=".7" /></>,
  bottle: <><rect x="38" y="8" width="24" height="12" rx="3" fill="currentColor" opacity=".7" /><path d="M34 22h32l4 14v52a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V36z" fill="currentColor" /></>,
  tote: <><path d="M36 34c0-12 6-20 14-20s14 8 14 20" stroke="currentColor" strokeWidth="6" fill="none" /><path d="M18 34h64l-6 56H24z" fill="currentColor" /></>,
  power: <><rect x="28" y="10" width="44" height="80" rx="10" fill="currentColor" /><path d="M54 26L40 52h12l-6 22 16-30H50z" fill="#fff" /></>,
  pouch: <><rect x="30" y="14" width="40" height="74" rx="12" fill="currentColor" /><path d="M50 4v14" stroke="currentColor" strokeWidth="6" /></>,
  stand: <><path d="M34 12h32v54H34z" fill="currentColor" /><path d="M26 86h48l-10-20H36z" fill="currentColor" opacity=".7" /></>,
  ticket: <><path d="M10 30h80v12a8 8 0 0 0 0 16v12H10V58a8 8 0 0 0 0-16z" fill="currentColor" /><path d="M62 30v40" stroke="#fff" strokeWidth="4" strokeDasharray="6 5" /></>,
  data: <><path d="M14 40a52 52 0 0 1 72 0M24 52a36 36 0 0 1 52 0M34 64a20 20 0 0 1 32 0" stroke="currentColor" strokeWidth="8" fill="none" strokeLinecap="round" /><circle cx="50" cy="78" r="7" fill="currentColor" /></>,
  cash: <><rect x="10" y="26" width="80" height="48" rx="8" fill="currentColor" /><circle cx="50" cy="50" r="13" fill="#fff" /></>,
  party: <><path d="M20 88l18-58 40 40z" fill="currentColor" /><circle cx="70" cy="20" r="5" fill="currentColor" /><circle cx="84" cy="40" r="4" fill="currentColor" /><path d="M58 30c4-8 12-10 18-8" stroke="currentColor" strokeWidth="5" fill="none" strokeLinecap="round" /></>,
}

export default function PrizeIcon({ name, size = 44 }) {
  return <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">{PATHS[name]}</svg>
}
