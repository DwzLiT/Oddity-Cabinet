import { useState } from 'react'
import { Controls, RevealButton, Slider, Stage } from './parts.jsx'
import { polar } from './geometry.js'

// Fraser's "spiral": concentric circles, each drawn as a twisted cord (thin black and white
// slanted stripes with no gaps), on a checkerboard of light blue and green.
// twist = how far each stripe leans (in stripe widths); at 0 the circles look like circles.
const C = 230
const RADII = Array.from({ length: 9 }, (_, i) => 42 + i * 22)
const BAND = 9 // cord thickness
const STRIPE = 5 // stripe width along the circle
const SECTORS = 32 // checkerboard columns

const ring = (r1, r2, a1, a2) => {
  const [x1, y1] = polar(C, C, r2, a1)
  const [x2, y2] = polar(C, C, r2, a2)
  const [x3, y3] = polar(C, C, r1, a2)
  const [x4, y4] = polar(C, C, r1, a1)
  return `M${x1},${y1} A${r2},${r2} 0 0 1 ${x2},${y2} L${x3},${y3} A${r1},${r1} 0 0 0 ${x4},${y4} Z`
}

// Checkerboard between the cords (and inside the first one).
function Checker() {
  const edges = [0, ...RADII.map((r) => r), C]
  const cells = []
  for (let i = 0; i < edges.length - 1; i++) {
    for (let s = 0; s < SECTORS; s++) {
      const a1 = (360 / SECTORS) * s
      cells.push(<path key={`${i}-${s}`} d={ring(edges[i], edges[i + 1], a1, a1 + 360 / SECTORS)}
        fill={(i + s) % 2 === 0 ? '#86b7d6' : '#a9cf7c'} />)
    }
  }
  return cells
}

function Cord({ r, twist }) {
  const n = Math.round((2 * Math.PI * r) / STRIPE / 2) * 2 // even, so colours alternate all round
  const step = 360 / n
  const lean = step * twist
  const inner = r - BAND / 2
  const outer = r + BAND / 2
  const stripes = []
  for (let k = 0; k < n; k++) {
    const a = step * k
    const p = [polar(C, C, inner, a), polar(C, C, inner, a + step), polar(C, C, outer, a + step + lean), polar(C, C, outer, a + lean)]
    stripes.push(<polygon key={k} points={p.map((q) => q.join(',')).join(' ')} fill={k % 2 === 0 ? '#000' : '#fff'}
      stroke={k % 2 === 0 ? '#000' : '#fff'} strokeWidth="0.4" />)
  }
  return stripes
}

export default function FraserSpiral() {
  const [twist, setTwist] = useState(2)
  const [truth, setTruth] = useState(false)
  const shown = RADII[5]

  return (
    <>
      <Stage viewBox={`0 0 ${C * 2} ${C * 2}`} label="Apskritimai iš susuktos juodai baltos virvelės ant mėlynai žalio šachmatinio fono">
        <rect width={C * 2} height={C * 2} fill="#86b7d6" />
        <Checker />
        {RADII.map((r) => <Cord key={r} r={r} twist={twist} />)}
        {truth && <circle cx={C} cy={C} r={shown} fill="none" stroke="#e0301e" strokeWidth="5" />}
      </Stage>
      <Controls>
        <Slider label="Virvelės susukimas" min={0} max={4} step={0.5} value={twist} onChange={setTwist} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Raudonas apskritimas tiksliai uždengia vieną „spiralės viją“. Ji niekur nesisuka į centrą: tai uždaras apskritimas.
          Nustatyk susukimą ties 0 – apskritimai taps aiškiai matomi.
        </p>
      )}
    </>
  )
}
