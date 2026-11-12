import { useState } from 'react'
import { Controls, RevealButton, Stage } from './parts.jsx'
import { useStareTimer } from './useStareTimer.js'

// Motion aftereffect: the river flows right while you stare; when it stops,
// the still water and the bank seem to drift left for a few seconds.
const PERIOD = 36 // one light + one dark band; the animation moves exactly this far
const RIVER_TOP = 150
const RIVER_BOTTOM = 296

function Bands() {
  const bands = []
  for (let x = -PERIOD * 3; x < 560 + PERIOD * 3; x += PERIOD) {
    // Slanted bands look like ripples on the water.
    bands.push(<path key={x} d={`M${x},${RIVER_TOP} l18,0 l-14,${RIVER_BOTTOM - RIVER_TOP} l-18,0 Z`} fill="#2f6f9f" />)
  }
  return bands
}

// The far bank: hills, rocks and simple trees (a textured, still picture to look at afterwards).
const TREES = [60, 118, 170, 330, 392, 450, 505]
const ROCKS = [[230, 140, 26], [282, 144, 18], [470, 142, 22], [30, 143, 16]]

function Bank() {
  return (
    <g>
      <path d="M0,110 Q90,70 190,100 T380,92 T560,104 L560,152 L0,152 Z" fill="#8fa86a" />
      <rect x="0" y="134" width="560" height="18" fill="#6f8f4e" />
      {TREES.map((x) => (
        <g key={x}>
          <rect x={x - 3} y="112" width="6" height="26" fill="#5b4632" />
          <polygon points={`${x - 18},118 ${x},66 ${x + 18},118`} fill="#3f6b3a" />
        </g>
      ))}
      {ROCKS.map(([x, y, r]) => <ellipse key={x} cx={x} cy={y} rx={r} ry={r * 0.55} fill="#8a8478" />)}
    </g>
  )
}

export default function Waterfall() {
  const [stareFor, setStareFor] = useState(30)
  const [truth, setTruth] = useState(false)
  const { phase, left, start, stop } = useStareTimer()
  const flowing = phase === 'stare'

  return (
    <>
      <Stage viewBox="0 0 560 330" label="Upė su medžiais ir akmenimis ant kranto; viduryje upės taškas, į kurį reikia žiūrėti">
        <defs>
          <clipPath id="river"><rect x="0" y={RIVER_TOP} width="560" height={RIVER_BOTTOM - RIVER_TOP} /></clipPath>
        </defs>
        <rect width="560" height="330" fill="#dfe9ef" />
        <Bank />
        <rect x="0" y={RIVER_TOP} width="560" height={RIVER_BOTTOM - RIVER_TOP} fill="#8fbfdc" />
        <g clipPath="url(#river)">
          <g className={flowing ? 'ill-flow' : undefined}><Bands /></g>
        </g>
        <rect x="0" y={RIVER_BOTTOM} width="560" height={330 - RIVER_BOTTOM} fill="#7d9c57" />
        <circle cx="280" cy="223" r="5" fill="#111" stroke="#fff" strokeWidth="2" />
        {truth && (
          <g stroke="#e0301e" strokeWidth="2">
            {[100, 280, 460].map((x) => <line key={x} x1={x} y1="20" x2={x} y2="310" />)}
          </g>
        )}
        {phase !== 'idle' && (
          <text x="280" y="318" textAnchor="middle" fontFamily="Inter, sans-serif" fontSize="15" fill="#1d2b16">
            {phase === 'stare' ? `Žiūrėk į tašką… ${left}` : `Srovė sustojo. Ką matai? ${left}`}
          </text>
        )}
      </Stage>
      <Controls>
        <label className="filter ill-select">
          Žiūrėti
          <select value={stareFor} onChange={(e) => setStareFor(Number(e.target.value))} disabled={phase !== 'idle'}>
            <option value={20}>20 s</option>
            <option value={30}>30 s</option>
            <option value={45}>45 s</option>
          </select>
        </label>
        {phase === 'idle'
          ? <button type="button" className="btn btn-ghost" onClick={() => { setTruth(false); start(stareFor, 12) }}>Pradėti</button>
          : <button type="button" className="btn btn-ghost" onClick={stop}>Sustabdyti</button>}
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Raudonos linijos stovi vietoje: sustojus srovei, nei vanduo, nei krantas nejuda. Jei pajudėjo – tai tavo pavargusios
          judesio ląstelės. Pabandyk dar kartą su įjungtomis linijomis.
        </p>
      )}
    </>
  )
}
