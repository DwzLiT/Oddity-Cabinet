import { useState } from 'react'
import { Controls, RevealButton, Slider, Stage } from './parts.jsx'
import { polar } from './geometry.js'

// Triangle corners (pointing up) and its centre.
const P = [[280, 50], [120, 327], [440, 327]]
const G = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3]
const R = 46
const angleTo = ([x, y], [tx, ty]) => (Math.atan2(ty - y, tx - x) * 180) / Math.PI

// A black disc with a 60° "bite" facing direction deg.
function Pacman({ cx, cy, deg }) {
  const [x1, y1] = polar(cx, cy, R, deg + 30)
  const [x2, y2] = polar(cx, cy, R, deg - 30)
  return <path d={`M${cx},${cy} L${x1},${y1} A${R},${R} 0 1 1 ${x2},${y2} Z`} fill="#111" />
}

export default function Kanizsa() {
  const [turn, setTurn] = useState(0)
  const [truth, setTruth] = useState(false)
  const apart = truth ? 38 : 0

  // Outline triangle pointing down (only its corners are drawn, as "V" shapes).
  const Q = P.map(([x, y]) => [G[0] - (x - G[0]) * 0.78, G[1] - (y - G[1]) * 0.78])
  const corners = Q.map((q, i) => {
    const others = Q.filter((_, k) => k !== i)
    const ends = others.map(([x, y]) => [q[0] + (x - q[0]) * 0.28, q[1] + (y - q[1]) * 0.28])
    return { q, ends }
  })
  const moved = (point) => {
    const dx = point[0] - G[0]
    const dy = point[1] - G[1]
    const len = Math.hypot(dx, dy)
    return [point[0] + (dx / len) * apart, point[1] + (dy / len) * apart]
  }

  return (
    <>
      <Stage viewBox="0 0 560 400" label="Trys juodi skrituliai su išpjovomis ir trys kampai, sudarantys įsivaizduojamą trikampį">
        <rect width="560" height="400" fill="#f3ede1" />
        <g>
          {corners.map(({ q, ends }, i) => {
            const [x, y] = moved(q)
            const sx = x - q[0]
            const sy = y - q[1]
            return (
              <polyline key={i} points={`${ends[0][0] + sx},${ends[0][1] + sy} ${x},${y} ${ends[1][0] + sx},${ends[1][1] + sy}`}
                fill="none" stroke="#111" strokeWidth="4" />
            )
          })}
          {P.map((p, i) => {
            const [x, y] = moved(p)
            return <Pacman key={i} cx={x} cy={y} deg={angleTo(p, G) + turn} />
          })}
        </g>
      </Stage>
      <Controls>
        <Slider label="Pasukti skritulius" min={0} max={180} value={turn} onChange={setTurn} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Atitraukus dalis trikampis dingsta: jo kraštinių niekas nenupiešė. Jas užbaigia tavo smegenys.
        </p>
      )}
    </>
  )
}
