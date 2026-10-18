import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { LocationRegular } from '@fluentui/react-icons'

const LAGOS = [6.455, 3.42]

// a gold pin you can drag
const PIN = L.divIcon({ className: 'loc-pin', html: '<span></span>', iconSize: [30, 40], iconAnchor: [15, 38] })

function ClickToPlace({ onPick }) {
  useMapEvents({ click: (e) => onPick(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)) })
  return null
}

// follow the pin when it's moved from outside the map (typed address, my location)
function Follow({ lat, lng }) {
  const map = useMap()
  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (!lat && !lng)) return
    const p = L.latLng(lat, lng)
    if (!map.getBounds().pad(-0.15).contains(p)) map.setView(p, Math.max(map.getZoom(), 16))
  }, [lat, lng, map])
  return null
}

/**
 * Tap the map to drop a pin. Used by the business listing form and by Admin → World Ads.
 * value: { lat, lng } (numbers or empty); onChange({ lat, lng }, how) where how is 'map' | 'drag' | 'gps' | 'clear'.
 */
export default function LocationPicker({ value, onChange, height = 260, hint = 'Tap the map where the business is.' }) {
  const lat = Number(value?.lat), lng = Number(value?.lng)
  const has = Number.isFinite(lat) && Number.isFinite(lng) && Boolean(lat || lng)
  const [locating, setLocating] = useState(false)

  const useMine = () => {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const c = [+p.coords.latitude.toFixed(6), +p.coords.longitude.toFixed(6)]
        onChange({ lat: c[0], lng: c[1] }, 'gps'); setLocating(false)
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  return (
    <div className="loc-picker">
      <div style={{ height, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border, #e5e7eb)' }}>
        <MapContainer center={has ? [lat, lng] : LAGOS} zoom={has ? 16 : 12} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap contributors" />
          <ClickToPlace onPick={(a, b) => onChange({ lat: a, lng: b }, 'map')} />
          <Follow lat={lat} lng={lng} />
          {has && <Marker position={[lat, lng]} icon={PIN} draggable eventHandlers={{ dragend: (e) => { const p = e.target.getLatLng(); onChange({ lat: +p.lat.toFixed(6), lng: +p.lng.toFixed(6) }, 'drag') } }} />}
        </MapContainer>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8, fontSize: 13 }}>
        <button type="button" onClick={useMine} disabled={locating}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, border: '1px solid var(--border, #d1d5db)', background: 'transparent', color: 'inherit', cursor: 'pointer', font: 'inherit' }}>
          <LocationRegular /> {locating ? 'Finding you…' : 'Use my location'}
        </button>
        <span style={{ opacity: 0.7 }}>{has ? 'Pinned. Drag the pin to adjust.' : hint}</span>
        {has && <button type="button" onClick={() => onChange({ lat: null, lng: null }, 'clear')} style={{ border: 0, background: 'none', color: '#ef4444', cursor: 'pointer', font: 'inherit' }}>Clear</button>}
      </div>
    </div>
  )
}
