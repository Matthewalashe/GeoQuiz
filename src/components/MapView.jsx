 
import { useEffect, useRef, useState } from 'react'
import { MapContainer, TileLayer, Marker, CircleMarker, Polyline, GeoJSON, Tooltip, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import { fetchLagosFeature } from '../data/lagos-boundary.js'
import { getActiveSkin, getSkinById } from '../data/map-skins.js'

// ── Fog of War Canvas Overlay ──
function FogOfWar({ explored }) {
  const map = useMap()

  useEffect(() => {
    if (!explored || explored.length === 0) return
    const canvas = document.createElement('canvas')
    const container = map.getContainer()
    canvas.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;z-index:400;opacity:0.82'
    container.appendChild(canvas)

    function redraw() {
      const size = map.getSize()
      canvas.width = size.x
      canvas.height = size.y
      const ctx = canvas.getContext('2d')
      ctx.clearRect(0, 0, size.x, size.y)

      // Fill whole canvas with fog
      ctx.fillStyle = 'rgba(8, 12, 28, 1)'
      ctx.fillRect(0, 0, size.x, size.y)

      // Punch transparent holes at explored spots
      ctx.globalCompositeOperation = 'destination-out'
      explored.forEach(({ lat, lng }) => {
        try {
          const pt = map.latLngToContainerPoint([lat, lng])
          const z = map.getZoom()
          const r = Math.max(45, (z - 8) * 18)
          const g = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, r)
          g.addColorStop(0, 'rgba(0,0,0,1)')
          g.addColorStop(0.6, 'rgba(0,0,0,0.9)')
          g.addColorStop(1, 'rgba(0,0,0,0)')
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.arc(pt.x, pt.y, r * 1.25, 0, Math.PI * 2)
          ctx.fill()
        } catch { /* ignore out-of-bounds points */ }
      })
      ctx.globalCompositeOperation = 'source-over'
    }

    map.on('move zoom moveend zoomend resize', redraw)
    redraw()

    return () => {
      map.off('move zoom moveend zoomend resize', redraw)
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas)
    }
  }, [map, explored])

  return null
}

export { FogOfWar }

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const userIcon = L.divIcon({ className: 'pin-marker', iconSize: [30, 30], iconAnchor: [15, 30] })
const correctIcon = L.divIcon({ className: 'correct-marker', iconSize: [24, 24], iconAnchor: [12, 12] })

// Legacy TILES kept for fallback
const TILES = {
  topo: { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', attr: '© OpenStreetMap contributors' },
  light: { url: 'https://tiles.stadiamaps.com/tiles/stamen_toner_lite/{z}/{x}/{y}{r}.png', attr: '© Stadia Maps © OpenMapTiles © OpenStreetMap' },
  terrain: { url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', attr: '© OpenTopoMap' },
  satellite: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', attr: '© Esri' },
}

const LAGOS_CENTER = [6.52, 3.40]
const LAGOS_ZOOM = 11

function ClickHandler({ onClick }) {
  useMapEvents({ click(e) { onClick(e.latlng) } })
  return null
}

function ResetView({ trigger, center, zoom }) {
  const map = useMap()
  const prev = useRef(trigger)
  useEffect(() => {
    if (trigger !== prev.current) { map.setView(center || LAGOS_CENTER, zoom || LAGOS_ZOOM); prev.current = trigger }
  }, [trigger, map, center, zoom])
  return null
}

function formatDist(km) {
  if (km < 1) return `${Math.round(km * 1000)}m`
  return `${km.toFixed(1)}km`
}

function LagosBoundary() {
  const [feature, setFeature] = useState(null)
  useEffect(() => {
    fetchLagosFeature().then(f => { if (f) setFeature(f) })
  }, [])
  if (!feature) return null
  return (
    <GeoJSON
      data={feature}
      style={{ color: '#008751', weight: 2, fillColor: '#008751', fillOpacity: 0.05, dashArray: '6 3' }}
    />
  )
}

export default function MapView({ onMapClick, userPin, correctPin, activeLayers, referenceDots = [], unlabeledDots = [], distanceKm, mapCenter, mapZoom, fogOfWar = null, region = 'lagos' }) {
  const center = mapCenter || LAGOS_CENTER
  const zoom = mapZoom || LAGOS_ZOOM

  // Resolve tile source: explicit layer override → player's skin
  const explicitLayer = activeLayers.find(l => ['terrain', 'satellite'].includes(l))
  let tileUrl, tileAttr, tileFilter = null

  if (explicitLayer) {
    const t = TILES[explicitLayer]
    tileUrl = t.url; tileAttr = t.attr
  } else {
    // the clean OpenStreetMap map everywhere; a skin only if it needs no paid key
    const skin = getSkinById(getActiveSkin())
    const usable = skin && !/stadiamaps|api_key|apikey/i.test(skin.url)
    tileUrl = usable ? skin.url : TILES.topo.url; tileAttr = usable ? skin.attr : TILES.topo.attr; tileFilter = usable ? skin.filter || null : null
  }

  return (
    <MapContainer center={center} zoom={zoom} className="game-map" zoomControl={true} attributionControl={false}
      style={tileFilter ? { '--map-filter': tileFilter } : {}}>
      <TileLayer url={tileUrl} attribution={tileAttr} key={tileUrl}
        className={tileFilter ? 'skin-filtered' : ''} />
      {fogOfWar && fogOfWar.length > 0 && <FogOfWar explored={fogOfWar} />}
      <ClickHandler onClick={onMapClick} />
      <ResetView trigger={correctPin ? 'fb' : 'place'} center={center} zoom={zoom} />

      {/* Official Lagos State boundary (Lagos games only) */}
      {region === 'lagos' && <LagosBoundary />}

      {/* Labeled LGA reference points */}
      {referenceDots.map((dot, i) => (
        <CircleMarker key={`ref-${i}`} center={[dot.lat, dot.lng]} radius={4}
          pathOptions={{ color: '#333', weight: 1.5, fillColor: '#555', fillOpacity: 0.7 }}>
          <Tooltip permanent direction="right" offset={[6, 0]} className="ref-label">
            {dot.name}
          </Tooltip>
        </CircleMarker>
      ))}

      {/* Unlabeled spatial guide dots */}
      {unlabeledDots.map((dot, i) => (
        <CircleMarker key={`unl-${i}`} center={[dot.lat, dot.lng]} radius={3}
          pathOptions={{ color: '#888', weight: 1, fillColor: '#aaa', fillOpacity: 0.45 }} />
      ))}

      {userPin && <Marker position={[userPin.lat, userPin.lng]} icon={userIcon} />}

      {correctPin && (
        <>
          <Marker position={[correctPin.lat, correctPin.lng]} icon={correctIcon}>
            {distanceKm !== undefined && (
              <Tooltip permanent direction="top" offset={[0, -14]} className="dist-tooltip">
                {formatDist(distanceKm)} off
              </Tooltip>
            )}
          </Marker>
          {userPin && (
            <Polyline
              positions={[[userPin.lat, userPin.lng], [correctPin.lat, correctPin.lng]]}
              pathOptions={{ color: '#D62828', weight: 2, dashArray: '8 4' }}
            />
          )}
        </>
      )}
    </MapContainer>
  )
}

/** Frame every pin and answer (a round may span Lagos, Nigeria or Africa). */
function FitAll({ points }) {
  const map = useMap()
  useEffect(() => { if (points.length) map.fitBounds(points, { padding: [30, 30], maxZoom: 13 }) }, [map, points])
  return null
}

export function ResultsMap({ results }) {
  return (
    <MapContainer center={LAGOS_CENTER} zoom={LAGOS_ZOOM} style={{ width: '100%', height: '100%' }} zoomControl={true} attributionControl={false}>
      <TileLayer url={TILES.topo.url} attribution={TILES.topo.attr} />
      <FitAll points={results.flatMap((r) => [[r.userPin.lat, r.userPin.lng], [r.question.answer.lat, r.question.answer.lng]])} />
      {results.map((r, i) => (
        <Marker key={`u-${i}`} position={[r.userPin.lat, r.userPin.lng]} icon={userIcon} />
      ))}
      {results.map((r, i) => (
        <Marker key={`c-${i}`} position={[r.question.answer.lat, r.question.answer.lng]} icon={correctIcon} />
      ))}
      {results.map((r, i) => (
        <Polyline key={`l-${i}`}
          positions={[[r.userPin.lat, r.userPin.lng], [r.question.answer.lat, r.question.answer.lng]]}
          pathOptions={{ color: '#D62828', weight: 1.5, dashArray: '6 4', opacity: 0.6 }} />
      ))}
    </MapContainer>
  )
}
