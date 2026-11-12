import { useState } from 'react'
import { Controls, RevealButton, Stage } from './parts.jsx'

// Edgar Rubin's vase: one outline that is both a vase and two faces in profile.
// PROFILE = the left face's edge (x from the left side) from top to bottom; the right face mirrors it.
const W = 400
const H = 400
const PROFILE = [
  [118, 0], [122, 55], [134, 105], [126, 140], [160, 178], [140, 206], [153, 226],
  [144, 246], [151, 262], [134, 286], [146, 312], [118, 338], [108, 372], [112, 400],
]

// Smooth curve through the points (Catmull-Rom turned into cubic Bézier pieces).
function smooth(points) {
  let d = ''
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[i + 2] || p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1.join(',')} ${c2.join(',')} ${p2.join(',')}`
  }
  return d
}
const EDGE = `M${PROFILE[0].join(',')}${smooth(PROFILE)}`
const FACE = `M0,0 L${PROFILE[0].join(',')}${smooth(PROFILE)} L0,${H} Z`

const MODES = {
  '': { label: 'Juoda ir balta', face: '#111', vase: '#fff' },
  vase: { label: 'Paryškinti vazą', face: '#2a2a2a', vase: '#d9a441' },
  faces: { label: 'Paryškinti veidus', face: '#c98a6b', vase: '#f4f1ea' },
}

export default function RubinVase() {
  const [mode, setMode] = useState('')
  const [truth, setTruth] = useState(false)
  const m = MODES[mode]

  return (
    <>
      <Stage viewBox={`0 0 ${W} ${H}`} label="Vaza viduryje arba du vienas į kitą žiūrintys veidai iš profilio">
        <rect width={W} height={H} fill={m.vase} style={{ transition: 'fill 0.4s' }} />
        <path d={FACE} fill={m.face} style={{ transition: 'fill 0.4s' }} />
        <path d={FACE} fill={m.face} transform={`translate(${W},0) scale(-1,1)`} style={{ transition: 'fill 0.4s' }} />
        {truth && (
          <g fill="none" stroke="#e0301e" strokeWidth="4">
            <path d={EDGE} />
            <path d={EDGE} transform={`translate(${W},0) scale(-1,1)`} />
          </g>
        )}
      </Stage>
      <Controls>
        <div className="chips" role="group" aria-label="Spalvos">
          {Object.entries(MODES).map(([id, item]) => (
            <button key={id} type="button" className={`chip ${mode === id ? 'active' : ''}`}
              aria-pressed={mode === id} onClick={() => setMode(id)}>{item.label}</button>
          ))}
        </div>
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Paveiksle yra tik dvi raudonos linijos. Kiekviena jų yra ir vazos kraštas, ir veido profilis: kakta, nosis, lūpos, smakras.
        </p>
      )}
    </>
  )
}
