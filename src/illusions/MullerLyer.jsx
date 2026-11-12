import { useState } from 'react'
import { Controls, MatchResult, RevealButton, Slider, Stage } from './parts.jsx'

const TARGET = 200 // top line length; the visitor sets the bottom one
const CX = 220
const FIN = 28 // fin length
const SPREAD = 0.62 // fin angle ~ 36°

// Fins at both ends. out = true: ">—<" (fins open outwards); false: "<—>" (arrowheads).
function Arrow({ y, length, out }) {
  const x1 = CX - length / 2
  const x2 = CX + length / 2
  const dx = FIN * Math.cos(SPREAD)
  const dy = FIN * Math.sin(SPREAD)
  const s = out ? -1 : 1
  const fins = [
    [x1, x1 + s * dx], [x2, x2 - s * dx],
  ]
  return (
    <g stroke="#1b1712" strokeWidth="4" strokeLinecap="round">
      <line x1={x1} y1={y} x2={x2} y2={y} />
      {fins.map(([x, fx]) => (
        <g key={x}>
          <line x1={x} y1={y} x2={fx} y2={y - dy} />
          <line x1={x} y1={y} x2={fx} y2={y + dy} />
        </g>
      ))}
    </g>
  )
}

export default function MullerLyer() {
  const [length, setLength] = useState(160)
  const [truth, setTruth] = useState(false)
  const left = CX - TARGET / 2
  const right = CX + TARGET / 2

  return (
    <>
      <Stage viewBox="0 0 440 240" label="Dvi horizontalios linijos su rodyklių formos galais">
        <rect width="440" height="240" fill="#f3ede1" />
        <Arrow y={75} length={TARGET} out={false} />
        <Arrow y={170} length={length} out />
        {truth && (
          <g stroke="#c0392b" strokeWidth="2" strokeDasharray="6 5">
            <line x1={left} y1={30} x2={left} y2={215} />
            <line x1={right} y1={30} x2={right} y2={215} />
          </g>
        )}
      </Stage>
      <Controls>
        <Slider label="Apatinės linijos ilgis" min={120} max={280} value={length} onChange={setLength} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <MatchResult value={length} target={TARGET} noun="apatinė linija" more="ilgesnė už viršutinę"
          less="trumpesnė už viršutinę" truth="Raudonos linijos rodo tikrąjį viršutinės linijos ilgį." />
      )}
    </>
  )
}
