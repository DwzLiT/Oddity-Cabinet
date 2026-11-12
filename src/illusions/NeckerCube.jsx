import { useState } from 'react'
import { Controls, Stage } from './parts.jsx'

// Louis Albert Necker's cube: a wireframe with no depth cues, so it flips between two views.
// The buttons show each view by shading its front face and dashing its hidden edges.
const F = [[160, 120], [320, 120], [320, 280], [160, 280]] // square 1: top-left, top-right, bottom-right, bottom-left
const B = F.map(([x, y]) => [x + 90, y - 70]) // square 2
const EDGES = [
  ...[0, 1, 2, 3].map((i) => [F[i], F[(i + 1) % 4]]),
  ...[0, 1, 2, 3].map((i) => [B[i], B[(i + 1) % 4]]),
  ...[0, 1, 2, 3].map((i) => [F[i], B[i]]),
]
const same = (a, b) => a[0] === b[0] && a[1] === b[1]
// View A: square 1 is in front, so B's bottom-left corner is hidden. View B: square 2 in front,
// so F's top-right corner is hidden.
const VIEWS = {
  '': { label: 'Tik linijos' },
  a: { label: 'Priekis apačioje kairėje', front: F, hidden: B[3] },
  b: { label: 'Priekis viršuje dešinėje', front: B, hidden: F[1] },
}
const pts = (list) => list.map((p) => p.join(',')).join(' ')

export default function NeckerCube() {
  const [view, setView] = useState('')
  const v = VIEWS[view]

  return (
    <>
      <Stage viewBox="0 0 480 340" label="Vielinis kubas be jokių gylio ženklų">
        <rect width="480" height="340" fill="#f3ede1" />
        {v.front && <polygon points={pts(v.front)} fill="rgba(63, 124, 192, 0.28)" />}
        <g stroke="#1b1712" strokeWidth="4" strokeLinecap="round">
          {EDGES.map(([p, q], i) => {
            const hidden = v.hidden && (same(p, v.hidden) || same(q, v.hidden))
            return <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]}
              strokeDasharray={hidden ? '8 8' : undefined} opacity={hidden ? 0.45 : 1} />
          })}
        </g>
      </Stage>
      <Controls>
        <div className="chips" role="group" aria-label="Kubo vaizdas">
          {Object.entries(VIEWS).map(([id, item]) => (
            <button key={id} type="button" className={`chip ${view === id ? 'active' : ''}`}
              aria-pressed={view === id} onClick={() => setView(id)}>{item.label}</button>
          ))}
        </div>
      </Controls>
      <p className="search-note">
        Paspausk vieną variantą, pažiūrėk kelias sekundes, tada spausk „Tik linijos“. Smegenys kurį laiką laikysis to
        varianto, o paskui kubas vėl „apsivers“.
      </p>
    </>
  )
}
