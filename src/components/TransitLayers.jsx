// Transit overlay layers for the Explore map
// Renders BRT routes, BRT stops, and Rail lines from GeoJSON

import { useState, useEffect, lazy, Suspense } from 'react'
import { GeoJSON, CircleMarker, Tooltip, Popup } from 'react-leaflet'
import { RAIL_LINES, stationTimes } from '../lib/rail'
import { FERRY_TERMINALS, FERRY_COLOR, terminalRows, routeLabel } from '../data/ferries'

const RailBook = lazy(() => import('./RailBook.jsx'))

function useGeoJSON(url) {
  const [data, setData] = useState(null)
  useEffect(() => {
    fetch(url)
      .then(r => r.json())
      .then(setData)
      .catch(() => {})
  }, [url])
  return data
}

const BRT_STYLE = {
  color: '#E05A3A',
  weight: 3.5,
  opacity: 0.85,
  dashArray: '8 4',
}

const RAIL_STYLE = {
  color: '#3D348B',
  weight: 4,
  opacity: 0.9,
}

export default function TransitLayers({ showBRT = true, showRail = true, showFerry = false }) {
  const brtRoutes = useGeoJSON('/data/brt_routes.geojson')
  const brtStops  = useGeoJSON('/data/brt_stops.geojson')
  const railData  = useGeoJSON('/data/rail_routes.geojson?v=2026-12-25b')
  const ferryLines = useGeoJSON('/data/ferry_routes.geojson?v=2026-12-25')
  const [now, setNow] = useState(() => Date.now())
  const [booking, setBooking] = useState(null)

  // Separate rail lines from stations
  const railLines = railData ? {
    ...railData,
    features: railData.features.filter(f => f.geometry?.type === 'LineString' || f.geometry?.type === 'MultiLineString')
  } : null

  const railStations = railData ? {
    ...railData,
    features: railData.features.filter(f => f.geometry?.type === 'Point')
  } : null

  return (
    <>
      {/* BRT Routes */}
      {showBRT && brtRoutes && (
        <GeoJSON
          key="brt-routes"
          data={brtRoutes}
          style={() => BRT_STYLE}
          onEachFeature={(feature, layer) => {
            const name = feature.properties?.route_name || 'BRT Route'
 layer.bindTooltip(` ${name}`, { sticky: true, className: 'transit-tooltip' })
          }}
        />
      )}

      {/* BRT Stops */}
      {showBRT && brtStops && brtStops.features.map((f, i) => {
        if (!f.geometry || f.geometry.type !== 'Point') return null
        const [lng, lat] = f.geometry.coordinates
        const name = f.properties?.stop_name || f.properties?.Name || 'BRT Stop'
        return (
          <CircleMarker
            key={`brt-stop-${i}`}
            center={[lat, lng]}
            radius={4}
            pathOptions={{ color: '#E05A3A', weight: 1.5, fillColor: '#fff', fillOpacity: 1 }}
          >
            <Tooltip direction="top" offset={[0, -5]} className="transit-tooltip">
 {name}
            </Tooltip>
          </CircleMarker>
        )
      })}

      {/* Rail Lines */}
      {showRail && railLines && railLines.features.length > 0 && (
        <GeoJSON
          key="rail-lines"
          data={railLines}
          style={(feature) => ({ ...RAIL_STYLE, color: RAIL_LINES[feature.properties?.line]?.color || RAIL_STYLE.color })}
          onEachFeature={(feature, layer) => {
            const line = RAIL_LINES[feature.properties?.line]
            if (line) layer.bindTooltip(`${line.name} · ${line.route}`, { sticky: true, className: 'transit-tooltip' })
          }}
        />
      )}

      {/* Rail Stations: tap for the next trains */}
      {showRail && railStations && railStations.features.map((f) => {
        const [lng, lat] = f.geometry.coordinates
        const { name, line } = f.properties
        const info = RAIL_LINES[line]
        if (!info) return null
        return (
          <CircleMarker
            key={`rail-${line}-${name}`}
            center={[lat, lng]}
            radius={6}
            pathOptions={{ color: info.color, weight: 2.5, fillColor: '#fff', fillOpacity: 1 }}
            eventHandlers={{ popupopen: () => setNow(Date.now()) }}
          >
            <Popup className="rail-pop" closeButton={false}>
              <div className="rail-pop-head">
                <strong>{name}</strong>
                <span style={{ background: info.color }}>{info.name}</span>
              </div>
              {stationTimes(line, name, now).map((row) => (
                <div className="rail-pop-row" key={row.label}>
                  <span>{row.label}</span>
                  <b>{row.times ? row.times.join(' · ') : row.later || ''}</b>
                </div>
              ))}
              {info.book && !info.paused && (
                <button type="button" className="rail-pop-book" onClick={() => setBooking({ line, name })}>Book a seat</button>
              )}
            </Popup>
          </CircleMarker>
        )
      })}

      {/* Ferry routes (LagFerry) */}
      {showFerry && ferryLines && (
        <GeoJSON
          key="ferry-lines"
          data={ferryLines}
          style={() => ({ color: FERRY_COLOR, weight: 3, opacity: 0.85, dashArray: '2 6', lineCap: 'round' })}
          onEachFeature={(feature, layer) => layer.bindTooltip(routeLabel(feature.properties?.route), { sticky: true, className: 'transit-tooltip' })}
        />
      )}

      {/* Ferry terminals: tap for the next boats */}
      {showFerry && Object.entries(FERRY_TERMINALS).map(([key, f]) => (
        <CircleMarker
          key={`ferry-${key}`}
          center={[f.lat, f.lng]}
          radius={6}
          pathOptions={{ color: FERRY_COLOR, weight: 2.5, fillColor: '#fff', fillOpacity: 1 }}
          eventHandlers={{ popupopen: () => setNow(Date.now()) }}
        >
          <Popup className="rail-pop" closeButton={false}>
            <div className="rail-pop-head">
              <strong>{f.name}</strong>
              <span style={{ background: FERRY_COLOR }}>Ferry</span>
            </div>
            {terminalRows(key, now).map((row) => (
              <div className="rail-pop-row" key={row.id}>
                <span>{row.label}<i className="ferry-pop-fare">{row.fare}</i></span>
                <b>{row.times}</b>
              </div>
            ))}
          </Popup>
        </CircleMarker>
      ))}

      {booking && (
        <Suspense fallback={null}>
          <RailBook lineKey={booking.line} station={booking.name} onClose={() => setBooking(null)} />
        </Suspense>
      )}
    </>
  )
}
