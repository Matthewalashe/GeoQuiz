import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
const P = 'C:/Users/RLG/AppData/Local/Temp/claude/f5614deb3264cf00/2d64e3b2-2f60-41d6-8037-380894ffc66e/scratchpad/mailprev'
export default defineConfig({
  root: 'c:/Users/RLG/OneDrive/Desktop/GameGIS',
  plugins: [react(), { name: 'mock', enforce: 'pre', resolveId(id) { if (/lib\/supabase\.js$/.test(id)) return `${P}/mock-supabase.js` } }],
  server: { port: 4190, strictPort: true, fs: { allow: ['c:/Users/RLG/OneDrive/Desktop/GameGIS', P] } },
})
