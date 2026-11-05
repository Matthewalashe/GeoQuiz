import './WandaLogo.css'

/*
 * The Wanda mark, drawn as one rounded stroke plus the dot (traced from wanda-logo.png),
 * so it can animate: the stroke draws itself, the dot drops in, the wordmark rises,
 * and while something loads a gold glint runs along the line.
 * The same SVG is inlined in index.html for the splash screen, keep them in step.
 */
const MARK = '259,424 261,642 484,284 606,566 772,185'

export default function WandaLogo({ size = 96, wordmark = true, animate = true, loop = false, label = 'Wanda', className = '' }) {
  const viewBox = wordmark ? '150 110 724 800' : '150 110 724 600'
  return (
    <svg
      className={`wl ${animate ? 'wl--animate' : ''} ${loop ? 'wl--loop' : ''} ${className}`}
      viewBox={viewBox}
      width={size}
      height={size * (wordmark ? 800 / 724 : 600 / 724)}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' })}
    >
      <polyline className="wl-stroke" points={MARK} pathLength="1" />
      {loop && <polyline className="wl-sheen" points={MARK} pathLength="1" />}
      <circle className="wl-dot" cx="260" cy="262" r="62" />
      {wordmark && <text className="wl-word" x="512" y="872" textAnchor="middle">WANDA</text>}
    </svg>
  )
}
