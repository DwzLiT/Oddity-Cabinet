import { useState } from 'react'
import { Controls, RevealButton, Stage } from './parts.jsx'

// Roger Shepard's tables. Both table tops are the SAME slanted parallelogram (angles 65°/115°).
// Left table: its long side goes steeply up (into depth), so it looks very long and narrow.
// Right table: the same top turned by TURN degrees: the long side lies across, the short side goes
// into depth, so it looks almost square. "Rodyti tiesą" turns a copy of the left top onto the right.
// A slanted (not rectangular) top matters: a turned rectangle is too easy to recognise.
const dir = (deg, len) => [Math.cos((deg * Math.PI) / 180) * len, -Math.sin((deg * Math.PI) / 180) * len]
const LONG_E = dir(105, 170) // long edge: steep, leaning a little to the left
const SHORT_E = dir(-10, 95) // short edge: almost horizontal
const TURN = 90 // exactly a quarter turn clockwise (so it can be checked in any picture editor)
const LEFT_C = [170, 160]
const RIGHT_C = [450, 170]
const THICK = 12 // apron height
const LEG = 95
const LEG_W = 11

const rot = ([x, y], deg) => {
  const a = (deg * Math.PI) / 180
  return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]
}
const scale = ([x, y], k) => [x * k, y * k]
const add = (...vs) => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0])
const pts = (list) => list.map((p) => p.join(',')).join(' ')
const down = ([x, y], d) => [x, y + d]

// Top corners of a table centred at c with edge vectors e1 and e2, in order around the top.
function topCorners(c, e1, e2) {
  const start = add(c, scale(e1, -0.5), scale(e2, -0.5))
  return [start, add(start, e1), add(start, e1, e2), add(start, e2)]
}

function Table({ centre, e1, e2 }) {
  const top = topCorners(centre, e1, e2)
  const ys = top.map((p) => p[1])
  const front = ys.indexOf(Math.max(...ys)) // corner nearest to us
  const back = ys.indexOf(Math.min(...ys))
  const prev = (front + 3) % 4
  const next = (front + 1) % 4
  // The two sides of the apron we can see: the edges that meet at the front corner.
  const sides = [[top[prev], top[front]], [top[front], top[next]]]
  // Legs a little inside each corner, the back one first so the top hides it.
  const inward = (i) => {
    const p = top[i]
    const towards = add(centre, scale(p, -1))
    const len = Math.hypot(...towards)
    return add(p, scale(towards, 10 / len))
  }
  const order = [back, prev, next, front].filter((v, i, a) => a.indexOf(v) === i)
  return (
    <g>
      {order.map((i) => {
        const [x, y] = inward(i)
        return <rect key={i} x={x - LEG_W / 2} y={y} width={LEG_W} height={LEG + THICK} fill={i === front ? '#5a3c22' : '#6b4a2b'} />
      })}
      {sides.map(([a, b], i) => (
        <polygon key={i} points={pts([a, b, down(b, THICK), down(a, THICK)])} fill={i === 0 ? '#8a5a32' : '#74491f'} />
      ))}
      <polygon points={pts(top)} fill="#c8935a" stroke="#6b4a2b" strokeWidth="1.5" />
    </g>
  )
}

export default function ShepardTables() {
  const [truth, setTruth] = useState(false)
  const leftTop = topCorners(LEFT_C, SHORT_E, LONG_E)
  const move = truth
    ? `translate(${RIGHT_C[0] - LEFT_C[0]}px, ${RIGHT_C[1] - LEFT_C[1]}px) rotate(${TURN}deg)`
    : 'translate(0px, 0px) rotate(0deg)'

  return (
    <>
      <Stage viewBox="0 0 620 370" label="Du stalai: kairysis atrodo ilgas ir siauras, dešinysis beveik kvadratinis">
        <rect width="620" height="370" fill="#f3ede1" />
        <Table centre={LEFT_C} e1={SHORT_E} e2={LONG_E} />
        <Table centre={RIGHT_C} e1={rot(SHORT_E, TURN)} e2={rot(LONG_E, TURN)} />
        <polygon points={pts(leftTop)} fill="rgba(192, 57, 43, 0.25)" stroke="#c0392b" strokeWidth="3"
          opacity={truth ? 1 : 0}
          style={{
            transform: move, transformOrigin: `${LEFT_C[0]}px ${LEFT_C[1]}px`, transformBox: 'view-box',
            transition: 'transform 1.6s ease-in-out, opacity 0.3s',
          }} />
      </Stage>
      <Controls>
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Raudonas keturkampis – tikslus kairiojo stalviršio kontūras. Pasukus lygiai 90° pagal laikrodžio rodyklę, jis tiksliai uždengia dešinįjį stalviršį:
          abu stalviršiai ekrane yra vienodi.
        </p>
      )}
    </>
  )
}
