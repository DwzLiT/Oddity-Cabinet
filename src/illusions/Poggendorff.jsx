import { useState } from 'react'
import { Controls, RevealButton, Slider, Stage } from './parts.jsx'

// A slanted line goes behind a grey pillar. The visitor moves the right part up or down
// until it looks like the continuation; offset 0 is the true continuation.
const ANGLE = 25 // degrees above horizontal
const SLOPE = Math.tan((ANGLE * Math.PI) / 180)
const START = [40, 300]
const BAR = [250, 350] // pillar from x to x
const END_X = 560
const yAt = (x) => START[1] - (x - START[0]) * SLOPE // the true line

export default function Poggendorff() {
  const [offset, setOffset] = useState(-24)
  const [truth, setTruth] = useState(false)

  return (
    <>
      <Stage viewBox="0 0 600 330" label="Įstriža linija, kurią dalinai uždengia pilkas stulpas">
        <rect width="600" height="330" fill="#f3ede1" />
        {truth && (
          <line x1={START[0]} y1={START[1]} x2={END_X} y2={yAt(END_X)} stroke="#c0392b" strokeWidth="2" strokeDasharray="6 5" />
        )}
        <g stroke="#1b1712" strokeWidth="4" strokeLinecap="round">
          <line x1={START[0]} y1={START[1]} x2={BAR[0]} y2={yAt(BAR[0])} />
          <line x1={BAR[1]} y1={yAt(BAR[1]) + offset} x2={END_X} y2={yAt(END_X) + offset} />
        </g>
        <rect x={BAR[0]} y="10" width={BAR[1] - BAR[0]} height="310" fill="#8c8c8c" opacity={truth ? 0.25 : 1}
          style={{ transition: 'opacity 0.4s' }} />
      </Stage>
      <Controls>
        <Slider label="Dešinės dalies aukštis" min={-50} max={50} value={offset} onChange={setOffset} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          {offset === 0
            ? 'Tiksliai! Tavo linija yra tikra kairiosios tąsa.'
            : `Tavo linija ${Math.abs(offset)} px ${offset < 0 ? 'per aukštai' : 'per žemai'}. Raudona brūkšninė linija – tikroji tąsa.`}
        </p>
      )}
    </>
  )
}
