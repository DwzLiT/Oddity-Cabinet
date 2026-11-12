import { useState } from 'react'
import { Controls, MatchResult, RevealButton, Slider, Stage } from './parts.jsx'

const TARGET = 110 // top bar width; the visitor sets the bottom one
const CX = 280
const BAR_H = 16

// Rails meet far away near the top: x of the left/right rail at height y.
const railX = (y, side) => CX + side * (20 + (y - 10) * 0.82)

function Bar({ y, width }) {
  return <rect x={CX - width / 2} y={y - BAR_H / 2} width={width} height={BAR_H} fill="#d4a017" stroke="#6b4f00" strokeWidth="2" />
}

export default function Ponzo() {
  const [width, setWidth] = useState(140)
  const [truth, setTruth] = useState(false)
  const sleepers = [40, 62, 88, 118, 152, 190, 232, 278]

  return (
    <>
      <Stage viewBox="0 0 560 300" label="Bėgiai, susiliejantys tolumoje, ir du geltoni strypai tarp jų">
        <rect width="560" height="300" fill="#f3ede1" />
        <g opacity={truth ? 0.15 : 1} style={{ transition: 'opacity 0.4s' }}>
          <g stroke="#7a6a55" strokeWidth="5" strokeLinecap="round">
            {sleepers.map((y) => <line key={y} x1={railX(y, -1) - 8} y1={y} x2={railX(y, 1) + 8} y2={y} />)}
          </g>
          <g stroke="#2b2620" strokeWidth="4">
            <line x1={railX(10, -1)} y1={10} x2={railX(300, -1)} y2={300} />
            <line x1={railX(10, 1)} y1={10} x2={railX(300, 1)} y2={300} />
          </g>
        </g>
        <Bar y={75} width={TARGET} />
        <Bar y={235} width={width} />
        {truth && (
          <g stroke="#c0392b" strokeWidth="2" strokeDasharray="6 5">
            <line x1={CX - TARGET / 2} y1={55} x2={CX - TARGET / 2} y2={255} />
            <line x1={CX + TARGET / 2} y1={55} x2={CX + TARGET / 2} y2={255} />
          </g>
        )}
      </Stage>
      <Controls>
        <Slider label="Apatinio strypo plotis" min={70} max={200} value={width} onChange={setWidth} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <MatchResult value={width} target={TARGET} noun="apatinis strypas" more="platesnis už viršutinį"
          less="siauresnis už viršutinį" truth="Raudonos linijos rodo tikrąjį viršutinio strypo plotį." />
      )}
    </>
  )
}
