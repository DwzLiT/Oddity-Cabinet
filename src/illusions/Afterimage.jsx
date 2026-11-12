import { useState } from 'react'
import { Controls, RevealButton, Stage } from './parts.jsx'
import { useStareTimer } from './useStareTimer.js'

// The Lithuanian flag and its "negative" (every colour replaced by its opposite: 255 - value).
const REAL = ['#FDB913', '#006A44', '#C1272D']
const negative = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  const parts = [n >> 16, (n >> 8) & 255, n & 255].map((v) => (255 - v).toString(16).padStart(2, '0'))
  return `#${parts.join('')}`
}
const NEGATIVE = REAL.map(negative)
const AFTER_SECONDS = 10

function Flag({ colours, x = 0, y = 0, w = 480, h = 288 }) {
  return (
    <g>
      {colours.map((c, i) => <rect key={i} x={x} y={y + (i * h) / 3} width={w} height={h / 3} fill={c} />)}
    </g>
  )
}

// phase: idle -> stare (look at the dot) -> after (white page) -> idle
export default function Afterimage() {
  const [stareFor, setStareFor] = useState(20)
  const { phase, left, start: startTimer, stop } = useStareTimer()
  const [truth, setTruth] = useState(false)

  function start() {
    setTruth(false)
    startTimer(stareFor, AFTER_SECONDS)
  }

  const label = phase === 'after'
    ? 'Baltas fonas su tašku viduryje'
    : 'Lietuvos vėliava neįprastomis spalvomis: mėlyna, rožinė ir žydra juostos'

  return (
    <>
      <Stage viewBox="0 0 520 330" label={label}>
        <rect width="520" height="330" fill="#ffffff" />
        {phase !== 'after' && <Flag colours={NEGATIVE} x={20} y={21} />}
        <circle cx="260" cy="165" r="5" fill="#111" />
        {phase === 'stare' && (
          <text x="260" y="318" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="15" fill="#555">
            Žiūrėk į tašką… {left}
          </text>
        )}
        {phase === 'after' && (
          <text x="260" y="318" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="15" fill="#555">
            Nejudink akių! Ką matai? {left}
          </text>
        )}
      </Stage>
      <Controls>
        <label className="filter ill-select">
          Žiūrėti
          <select value={stareFor} onChange={(e) => setStareFor(Number(e.target.value))} disabled={phase !== 'idle'}>
            <option value={10}>10 s</option>
            <option value={20}>20 s</option>
            <option value={30}>30 s</option>
          </select>
        </label>
        {phase === 'idle'
          ? <button type="button" className="btn btn-ghost" onClick={start}>Pradėti</button>
          : <button type="button" className="btn btn-ghost" onClick={stop}>Sustabdyti</button>}
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <div className="ill-result ill-flags" role="status">
          <p className="msg msg-ok">
            Turėjai pamatyti tikrą Lietuvos vėliavą: geltoną, žalią ir raudoną. Ekrane tuo metu buvo tik baltas fonas.
            Kiekviena juosta buvo nudažyta priešinga spalva:
          </p>
          <svg viewBox="0 0 330 100" role="img" aria-label="Neigiama ir tikra vėliava greta">
            <Flag colours={NEGATIVE} w={150} h={90} y={5} />
            <text x="165" y="55" textAnchor="middle" fontSize="20" fill="currentColor">→</text>
            <Flag colours={REAL} x={180} w={150} h={90} y={5} />
          </svg>
        </div>
      )}
    </>
  )
}
