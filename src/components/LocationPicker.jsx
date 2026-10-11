import { useEffect, useState } from 'react'
import { MapContainer, TileLayer, CircleMarker, useMap, useMapEvents } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { LocationRegular } from '@fluentui/react-icons'

const LAGOS = [6.455, 3.42]

function ClickToPlace({ onPick }) {
  useMapEvents({ click: (e) => onPick(+e.latlng.lat.toFixed(6), +e.latlng.lng.toFixed(6)) })
  return null
}

function Recenter({ center }) {
  const map = useMap()
  useEffect(() => { if (center) map.setView(center, Math.max(map.getZoom(), 16)) }, [center, map])
  return null
}

/**
 * Tap the map to drop a pin. Used by the business listing form and by Admin → World Ads.
 * value: { lat, lng } (numbers or empty); onChange({ lat, lng }).
 */
export default function LocationPicker({ value, onChange, height = 260, hint = 'Tap the map where the business is.' }) {
  const lat = Number(value?.lat), lng = Number(value?.lng)
  const has = Number.isFinite(lat) && Number.isFinite(lng) && Boolean(lat || lng)
  const [center, setCenter] = useState(null)
  const [locating, setLocating] = useState(false)

  const useMine = () => {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const c = [+p.coords.latitude.toFixed(6), +p.coords.longitude.toFixed(6)]
        onChange({ lat: c[0], lng: c[1] }); setCenter(c); setLocating(false)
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
          <ClickToPlace onPick={(a, b) => onChange({ lat: a, lng: b })} />
          <Recenter center={center} />
          {has && <CircleMarker center={[lat, lng]} radius={10} pathOptions={{ color: '#0f1419', weight: 3, fillColor: '#f5c518', fillOpacity: 1 }} />}
        </MapContainer>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 8, fontSize: 13 }}>
        <button type="button" onClick={useMine} disabled={locating}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 999, border: '1px solid var(--border, #d1d5db)', background: 'transparent', color: 'inherit', cursor: 'pointer', font: 'inherit' }}>
          <LocationRegular /> {locating ? 'Finding you…' : 'Use my location'}
        </button>
        <span style={{ opacity: 0.7 }}>{has ? `Pinned at ${lat.toFixed(5)}, ${lng.toFixed(5)}` : hint}</span>
        {has && <button type="button" onClick={() => onChange({ lat: null, lng: null })} style={{ border: 0, background: 'none', color: '#ef4444', cursor: 'pointer', font: 'inherit' }}>Clear</button>}
      </div>
    </div>
  )
}
