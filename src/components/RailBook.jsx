// Plan a train trip on Wanda (stations, day, train, class, passengers, total), then pay on NRC's own site.
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { DismissRegular, ArrowSwapRegular, AddRegular, SubtractRegular, OpenRegular } from '@fluentui/react-icons'
import { RAIL_LINES, CLASSES, destinations, trainsOn, fare, offerOn, fmt } from '../lib/rail'
import useBackClose from '../lib/useBackClose'
import './railbook.css'

const naira = (n) => `₦${Math.round(n).toLocaleString('en-NG')}`

function nextDays(n) {
  const out = []
  const now = Date.now() + 60 * 60 * 1000 // Lagos
  for (let i = 0; i < n; i++) {
    const d = new Date(now + i * 864e5)
    out.push({
      iso: d.toISOString().slice(0, 10),
      wd: i === 0 ? 'Today' : i === 1 ? 'Tmrw' : d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }),
      dm: d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
    })
  }
  return out
}

const lagosNowMin = () => { const d = new Date(Date.now() + 36e5); return d.getUTCHours() * 60 + d.getUTCMinutes() }

export default function RailBook({ lineKey, station, onClose }) {
  useBackClose(true, onClose)
  const line = RAIL_LINES[lineKey]
  const days = useMemo(() => nextDays(14), [])
  const [from, setFrom] = useState(station)
  const [to, setTo] = useState(() => destinations(lineKey, station).at(-1) === station ? destinations(lineKey, station)[0] : destinations(lineKey, station).at(-1))
  const [date, setDate] = useState(null)
  const [dep, setDep] = useState(null)
  const [cls, setCls] = useState('regular')
  const [adults, setAdults] = useState(1)
  const [kids, setKids] = useState(0)

  const tos = destinations(lineKey, from)
  const trainsFor = (iso) => {
    const list = to ? trainsOn(lineKey, from, to, iso) : []
    return iso === days[0].iso ? list.filter((tr) => tr.dep > lagosNowMin()) : list
  }
  const day = date && trainsFor(date).length ? date : days.find((d) => trainsFor(d.iso).length)?.iso
  const trains = day ? trainsFor(day) : []
  const train = trains.find((tr) => tr.dep === dep) || trains[0]
  const price = day && to ? fare(lineKey, from, to, cls, day) : null
  const total = price ? price.adult * adults + price.child * kids : 0
  const dayObj = days.find((d) => d.iso === day)

  const pickFrom = (s) => {
    setFrom(s)
    const next = destinations(lineKey, s)
    if (!next.includes(to)) setTo(next.at(-1) === s ? next[0] : next.at(-1))
    setDep(null)
  }
  const swap = () => { if (destinations(lineKey, to).includes(from)) { setFrom(to); setTo(from); setDep(null) } }

  return createPortal(
    <div className="rb-scrim" onClick={onClose}>
      <div className="rb" role="dialog" aria-label={`Book ${line.name}`} onClick={(e) => e.stopPropagation()}>
        <header className="rb-head">
          <div>
            <small style={{ color: line.color }}>{line.name}</small>
            <h2>Book a seat</h2>
          </div>
          <button type="button" className="rb-x" onClick={onClose} aria-label="Close"><DismissRegular /></button>
        </header>

        <div className="rb-route">
          <label>
            <span>From</span>
            <select value={from} onChange={(e) => pickFrom(e.target.value)}>
              {line.stops.filter((s) => destinations(lineKey, s).length).map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <button type="button" className="rb-swap" onClick={swap} aria-label="Swap stations"><ArrowSwapRegular /></button>
          <label>
            <span>To</span>
            <select value={to || ''} onChange={(e) => { setTo(e.target.value); setDep(null) }}>
              {tos.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
        </div>

        <h3 className="rb-h">Day</h3>
        <div className="rb-days">
          {days.map((d) => {
            const none = !trainsFor(d.iso).length
            return (
              <button type="button" key={d.iso} disabled={none} className={d.iso === day ? 'on' : ''} onClick={() => { setDate(d.iso); setDep(null) }}>
                <small>{d.wd}</small><b>{d.dm}</b>
              </button>
            )
          })}
        </div>

        <h3 className="rb-h">Train</h3>
        {trains.length ? (
          <div className="rb-trains">
            {trains.map((tr) => (
              <button type="button" key={tr.dep} className={tr === train ? 'on' : ''} onClick={() => setDep(tr.dep)}>
                <b>{fmt(tr.dep)}</b>
                <small>{tr.note || (tr.arr ? `Arrives ${fmt(tr.arr)}` : '')}</small>
              </button>
            ))}
          </div>
        ) : <p className="rb-none">No trains in the next two weeks.</p>}

        <h3 className="rb-h">Class</h3>
        <div className="rb-classes">
          {CLASSES.map(([k, label]) => {
            const p = day && to ? fare(lineKey, from, to, k, day) : null
            return (
              <button type="button" key={k} className={k === cls ? 'on' : ''} onClick={() => setCls(k)}>
                <span>{label}</span>
                <b>{p ? naira(p.adult) : '–'}</b>
                {day && offerOn(day, k) && <small>Half price</small>}
              </button>
            )
          })}
        </div>

        <h3 className="rb-h">Passengers</h3>
        <div className="rb-pax">
          <Stepper label="Adults" value={adults} min={1} set={setAdults} />
          <Stepper label="Children" hint="Under 3 ride free" value={kids} min={0} set={setKids} />
        </div>

        {train && price && (
          <div className="rb-sum">
            <dl>
              <div><dt>Trip</dt><dd>{from} to {to}</dd></div>
              <div><dt>When</dt><dd>{dayObj.wd === 'Today' || dayObj.wd === 'Tmrw' ? dayObj.wd.replace('Tmrw', 'Tomorrow') : dayObj.wd}, {dayObj.dm} · {train.note ? `${train.note} ` : ''}{fmt(train.dep)}</dd></div>
              <div><dt>Seats</dt><dd>{adults} adult{adults > 1 ? 's' : ''}{kids ? `, ${kids} child${kids > 1 ? 'ren' : ''}` : ''} · {CLASSES.find(([k]) => k === cls)[1]}</dd></div>
            </dl>
            <div className="rb-total"><span>Total</span><b>{naira(total)}</b></div>
          </div>
        )}

        <a className={`rb-go${train && price ? '' : ' off'}`} href={line.book} target="_blank" rel="noopener noreferrer">
          Continue to pay <OpenRegular />
        </a>
        <p className="rb-foot">Pick the same trip there to pay. Bring a valid ID.</p>
      </div>
    </div>,
    document.body,
  )
}

function Stepper({ label, hint, value, min, set }) {
  return (
    <div className="rb-step">
      <div><b>{label}</b>{hint && <small>{hint}</small>}</div>
      <div className="rb-step-ctl">
        <button type="button" onClick={() => set(Math.max(min, value - 1))} disabled={value <= min} aria-label={`Fewer ${label.toLowerCase()}`}><SubtractRegular /></button>
        <span>{value}</span>
        <button type="button" onClick={() => set(Math.min(9, value + 1))} disabled={value >= 9} aria-label={`More ${label.toLowerCase()}`}><AddRegular /></button>
      </div>
    </div>
  )
}
