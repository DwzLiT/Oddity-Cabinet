import { useState } from 'react'
import { Controls, RevealButton, Stage, Toggle } from './parts.jsx'

// Stuart Anstis's "stepping feet": a yellow and a dark blue block slide over black and white
// stripes. Both blocks are in ONE group that moves smoothly (CSS animation), so they can never
// move differently; the stepping is made by the changing contrast with the stripes.
const W = 600
const H = 240
const STRIPE = 12

export default function SteppingFeet() {
  const [stripes, setStripes] = useState(true)
  const [running, setRunning] = useState(true)
  const [truth, setTruth] = useState(false)

  return (
    <>
      <Stage viewBox={`0 0 ${W} ${H}`} label="Geltonas ir tamsiai mėlynas blokeliai slenka per juodas ir baltas juostas">
        <rect width={W} height={H} fill={stripes ? '#fff' : '#808080'} />
        {stripes && Array.from({ length: W / STRIPE / 2 }, (_, i) => (
          <rect key={i} x={i * STRIPE * 2} y="0" width={STRIPE} height={H} fill="#000" />
        ))}
        <g className="ill-walk" style={{ animationPlayState: running ? 'running' : 'paused' }}>
          <rect x="20" y="60" width="96" height="34" fill="#f5d90a" />
          <rect x="20" y="146" width="96" height="34" fill="#1d2a80" />
          {truth && <line x1="116" y1="40" x2="116" y2="200" stroke="#e0301e" strokeWidth="3" />}
        </g>
      </Stage>
      <Controls>
        <Toggle label="Juostos" checked={stripes} onChange={setStripes} />
        <button type="button" className="btn btn-ghost" onClick={() => setRunning((r) => !r)}>
          {running ? 'Sustabdyti' : 'Tęsti'}
        </button>
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Raudona linija pritvirtinta prie abiejų blokelių priekio ir juda kartu su jais. Ji visada lieka stati: blokeliai juda
          lygiai vienodai, be jokių žingsnių. Išjunk juostas – žingsniai dings.
        </p>
      )}
    </>
  )
}
