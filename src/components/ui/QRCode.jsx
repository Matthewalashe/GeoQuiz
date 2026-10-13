import { useMemo } from 'react'
import { qrMatrix } from '../../lib/qr.js'

/** A QR code as crisp SVG. */
export default function QRCode({ value, size = 180, label = 'QR code', className = '' }) {
  const { n, cells } = useMemo(() => qrMatrix(value), [value])
  const d = cells.map(([x, y]) => `M${x + 2} ${y + 2}h1v1h-1z`).join('')
  return (
    <svg className={className} role="img" aria-label={label} width={size} height={size} viewBox={`0 0 ${n + 4} ${n + 4}`} shapeRendering="crispEdges">
      <rect width={n + 4} height={n + 4} fill="#fff" />
      <path d={d} fill="#0f1419" />
    </svg>
  )
}
