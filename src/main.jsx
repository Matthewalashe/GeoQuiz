import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import 'leaflet/dist/leaflet.css' // before our overrides in index.css
import './index.css'
import './styles/brand.css'
import { installImageFallback } from './lib/imageOptimizer.js'
import { installAudioUnlock } from './engine/device.js'

installImageFallback()
installAudioUnlock() // phones only allow sound after a tap: every tap keeps game audio awake

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
