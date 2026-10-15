// Shelved 2026-10-15 with FlyoverMode: the flight HUD that lived in src/world/ui/RoundHud.jsx.
// RoundHud rendered it with: if (r.kind === 'flyover' && !reveal) return <FlightHud r={r} onMenu={onMenu} />

function Gauge({ label, value, unit = '%', kind }) {
  return (
    <div className={`ww-gauge ww-gauge--${kind}`}>
      <span>{label}</span><b>{value}{unit}</b>
      {unit === '%' && <div className="ww-gauge-bar"><div style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div>}
    </div>
  )
}

/** Heading-up minimap: the rim glows green on course, red when you drift off. */
function FlightMap({ target, onCourse, angle, dist }) {
  const engine = useEngine()
  const ref = useRef(null)
  useEffect(() => {
    let raf
    const draw = () => {
      const c = ref.current, m = engine.mode
      if (c && m?.pos) {
        const dpr = Math.min(2, window.devicePixelRatio || 1)
        const size = Math.round(c.clientWidth * dpr)
        if (c.width !== size) { c.width = c.height = size }
        engine.minimap.drawLocal(c.getContext('2d'), size, m.pos, engine.rig.yaw, target ? [target] : [], 2600)
      }
      raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [engine, target])
  return (
    <div className={`ww-flightmap ${onCourse ? 'ww-flightmap--on' : 'ww-flightmap--off'}`}>
      <canvas ref={ref} />
      <div className="ww-flightmap-compass"><span style={{ transform: `rotate(${angle}deg)` }}>↑</span><b>{dist}</b></div>
    </div>
  )
}

/** Flying car HUD: map + gauges on one side, warnings on top, two sticks on touch screens. */
function FlightHud({ r, onMenu }) {
  const engine = useEngine()
  const [open, setOpen] = useState(() => window.innerWidth >= 820) // gauges start folded on phones
  const fl = r.flight || {}
  const touch = isTouch()
  const target = engine.mode?.target
  return (
    <div className="ww-hud ww-flight">
      <div className="ww-panel ww-roundbar">
        <span className="ww-head ww-roundbar-title" style={{ fontWeight: 700 }}>{r.prompt}</span>
        <span>{r.index + 1}/{r.total}</span>
        <span className="ww-score">{r.score.toLocaleString()} pts</span>
        <button className="ww-btn ww-btn--icon" onClick={onMenu} aria-label="Quit to menu"><HomeRegular /></button>
      </div>
      {fl.warning && <div className="ww-flight-warn">⚠ {fl.warning}</div>}
      <div className={`ww-panel ww-flightpanel ${open ? '' : 'ww-flightpanel--min'}`}>
        <FlightMap target={target} onCourse={fl.onCourse} angle={fl.angle || 0} dist={fl.dist} />
        {open && (
          <div className="ww-gauges">
            <Gauge label="Altitude" value={fl.alt ?? 0} unit=" m" kind={fl.alt > 250 ? 'bad' : fl.alt < 60 && !fl.grounded ? 'warn' : 'ok'} />
            <Gauge label="Speed" value={fl.speed ?? 0} unit=" km/h" kind="ok" />
            <Gauge label="Battery" value={fl.battery ?? 100} kind={fl.battery < 20 ? 'bad' : fl.battery < 45 ? 'warn' : 'ok'} />
            <Gauge label="Fuel" value={fl.fuel ?? 100} kind={fl.fuel < 15 ? 'bad' : fl.fuel < 40 ? 'warn' : 'ok'} />
            <Gauge label="Damage" value={fl.damage ?? 0} kind={fl.damage > 60 ? 'bad' : fl.damage > 25 ? 'warn' : 'ok'} />
          </div>
        )}
        <button className="ww-flightpanel-toggle" onClick={() => setOpen(!open)}>{open ? 'Hide' : 'Gauges'}</button>
      </div>
      <div className="ww-flight-action">
        {r.landed
          ? <button className="ww-btn ww-btn--gold ww-btn-big" onClick={() => engine.mode?.getOut?.()}>Get out at {target?.lm.name}</button>
          : fl.grounded ? <span className="ww-panel ww-pill">{touch ? 'Left stick up to take off' : 'Hold Space to take off · WASD fly · ←/→ turn'}</span> : null}
      </div>
      {touch && <><Joystick stick="left" label="climb · turn" /><Joystick label="fly" /></>}
    </div>
  )
}

