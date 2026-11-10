import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import fs from 'fs'
import path from 'path'

// every build stamps sw.js with its own id, so the service worker file changes on each deploy:
// open apps (installed ones too) see the new version, switch to it and reload once
function stampServiceWorker() {
  let outDir = 'dist'
  return {
    name: 'wanda-stamp-sw',
    apply: 'build',
    configResolved(c) { outDir = c.build.outDir },
    closeBundle() {
      const file = path.resolve(outDir, 'sw.js')
      if (!fs.existsSync(file)) return
      const id = new Date().toISOString()
      const body = fs.readFileSync(file, 'utf8').replace(/^\/\/ build .*\n/, '')
      fs.writeFileSync(file, `// build ${id}\n${body}`)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), stampServiceWorker()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Split heavy vendor deps into cacheable chunks
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/') || id.includes('node_modules/react-router')) {
            return 'react-vendor'
          }
          if (id.includes('node_modules/@fluentui/react-icons')) {
            return 'ui-icons'
          }
        }
      }
    }
  }
})
