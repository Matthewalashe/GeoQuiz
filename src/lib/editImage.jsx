import { createRoot } from 'react-dom/client'
import Editor from '../components/ImageEditor.jsx'

/**
 * Open the editor for a picked file. Resolves the edited File, or null if cancelled.
 * opts: { title, ratio, ratios: ['original','1:1','4:5','4:3','16:9','3:1'], fit, background, round, maxSize }
 */
export function editImage(file, opts = {}) {
  return new Promise((resolve) => {
    if (!file) { resolve(null); return }
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    const src = URL.createObjectURL(file)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const done = (out) => {
      document.body.style.overflow = prevOverflow
      root.unmount(); host.remove(); URL.revokeObjectURL(src)
      resolve(out)
    }
    root.render(<Editor src={src} opts={{ name: file.name, type: file.type, ...opts }} onDone={done} />)
  })
}
