import { useState } from 'react'
import { Controls, MatchResult, RevealButton, Slider, Stage } from './parts.jsx'
import { polar } from './geometry.js'

const TARGET = 30 // left orange circle radius; the visitor sets the right one
const ORANGE = '#e8772e'
const GREY = '#8a93a6'

function Ring({ cx, cy, count, distance, r, faded }) {
  return (
    <g fill={GREY} opacity={faded ? 0.12 : 1} style={{ transition: 'opacity 0.4s' }}>
      {Array.from({ length: count }, (_, i) => {
        const [x, y] = polar(cx, cy, distance, (360 / count) * i - 90)
        return <circle key={i} cx={x} cy={y} r={r} />
      })}
    </g>
  )
}

export default function Ebbinghaus() {
  const [radius, setRadius] = useState(24)
  const [truth, setTruth] = useState(false)

  return (
    <>
      <Stage viewBox="0 0 560 280" label="Du oranžiniai apskritimai, apsupti didelių ir mažų pilkų apskritimų">
        <rect width="560" height="280" fill="#f3ede1" />
        <Ring cx={140} cy={140} count={6} distance={90} r={40} faded={truth} />
        <circle cx={140} cy={140} r={TARGET} fill={ORANGE} />
        <Ring cx={420} cy={140} count={8} distance={radius + 24} r={11} faded={truth} />
        <circle cx={420} cy={140} r={radius} fill={ORANGE} />
        {truth && (
          <g fill="none" stroke="#c0392b" strokeWidth="2" strokeDasharray="5 4">
            <circle cx={140} cy={140} r={TARGET} />
            <circle cx={420} cy={140} r={TARGET} />
          </g>
        )}
      </Stage>
      <Controls>
        <Slider label="Dešiniojo apskritimo dydis" min={14} max={48} value={radius} onChange={setRadius} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <MatchResult value={radius} target={TARGET} noun="dešinysis apskritimas" more="didesnis už kairįjį"
          less="mažesnis už kairįjį" truth="Raudonas kontūras rodo tikrąjį kairiojo apskritimo dydį." />
      )}
    </>
  )
}
