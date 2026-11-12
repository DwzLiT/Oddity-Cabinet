import { useState } from 'react'
import { Controls, RevealButton, Stage } from './parts.jsx'

// Our own drawing after Edward H. Adelson's idea: a board seen at an angle, with a shadow.
// The truth is exact: the shadow is black at 40 % opacity with a solid core that covers all of
// tile B, so B = light (200) × 0.6 = 120. Tile A, outside the shadow, is dark = 120.
// Both are exactly rgb(120, 120, 120) on screen.
const LIGHT = 200
const DARK = 120
const N = 5
const A = [1, 2]
const B = [3, 3]
const SAME = `rgb(${DARK}, ${DARK}, ${DARK})`

// Board (u, v) -> screen (x, y): a simple "isometric" view.
const project = (u, v) => [280 + (u - v) * 40, 40 + (u + v) * 23]

function tileGrey(i, j) {
  const v = (i + j) % 2 === 0 ? LIGHT : DARK
  return `rgb(${v}, ${v}, ${v})`
}
const board = [project(0, 0), project(5, 0), project(5, 5), project(0, 5)].map((p) => p.join(',')).join(' ')

const centre = ([i, j]) => project(i + 0.5, j + 0.5)

export default function CheckerShadow() {
  const [truth, setTruth] = useState(false)
  const tiles = []
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const pts = [project(i, j), project(i + 1, j), project(i + 1, j + 1), project(i, j + 1)]
      tiles.push(<polygon key={`${i}-${j}`} points={pts.map((p) => p.join(',')).join(' ')} fill={tileGrey(i, j)} />)
    }
  }
  const [ax, ay] = centre(A)
  const [bx, by] = centre(B)
  // Green cylinder standing on tile (4, 2), lit from the right, its shadow falling left over B.
  const [cx, cy] = project(4.5, 2.5)
  const r = 30
  const h = 105

  return (
    <>
      <Stage viewBox="0 0 560 320" label="Šachmatų lenta su žaliu cilindru ir jo šešėliu; pažymėti langeliai A ir B">
        <rect width="560" height="320" fill="#f3ede1" />
        <defs>
          <linearGradient id="cyl" x1="0" x2="1">
            <stop offset="0" stopColor="#1f5a2a" />
            <stop offset="0.65" stopColor="#4fae5c" />
            <stop offset="1" stopColor="#2c7a38" />
          </linearGradient>
          {/* Solid 40 % core up to 60 % of the radius (covers tile B), then a soft edge. */}
          <radialGradient id="shade">
            <stop offset="0" stopColor="#000" stopOpacity="0.4" />
            <stop offset="0.6" stopColor="#000" stopOpacity="0.4" />
            <stop offset="1" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <clipPath id="board"><polygon points={board} /></clipPath>
        </defs>
        {tiles}
        <ellipse cx={300} cy={205} rx={120} ry={66} fill="url(#shade)" clipPath="url(#board)" />
        <polygon points={board} fill="none" stroke="#5a4a36" strokeWidth="2" />
        <g>
          <ellipse cx={cx} cy={cy} rx={r} ry={r * 0.45} fill="#1f5a2a" />
          <rect x={cx - r} y={cy - h} width={r * 2} height={h} fill="url(#cyl)" />
          <ellipse cx={cx} cy={cy - h} rx={r} ry={r * 0.45} fill="#6cc479" />
        </g>
        {truth && (
          <line x1={ax} y1={ay} x2={bx} y2={by} stroke={SAME} strokeWidth="14" strokeLinecap="round" />
        )}
        <g fontFamily="Inter, sans-serif" fontSize="22" fontWeight="600" textAnchor="middle" dominantBaseline="central">
          <text x={ax} y={ay} fill="#fff">A</text>
          <text x={bx} y={by} fill="#fff">B</text>
        </g>
      </Stage>
      <Controls>
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Juosta nudažyta ta pačia spalva – {SAME}. Ji niekur nekeičia atspalvio, o susilieja ir su A, ir su B:
          abu langeliai ekrane vienodai pilki.
        </p>
      )}
    </>
  )
}
