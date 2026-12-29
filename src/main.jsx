import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import 'leaflet/dist/leaflet.css' // before our overrides in index.css
import './index.css'
import './styles/brand.css'
import { installImageFallback } from './lib/imageOptimizer.js'
import { installAudioUnlock } from './engine/device.js'
import { installResume } from './lib/resume.js'
import { installScrollLock } from './lib/scrollLock.js'

installResume() // the home-screen app reopens where you were, not at the start page
installImageFallback()
installScrollLock() // sheets, pop-ups and the menu hold the page still behind them
installAudioUnlock() // phones only allow sound after a tap: every tap keeps game audio awake

// structured data the server put in for search engines: the page adds its own, so there is never two of each
document.querySelectorAll('script[data-server-ld]').forEach((el) => el.remove())

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
