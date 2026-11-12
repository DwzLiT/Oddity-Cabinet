import { useRef, useState } from 'react'
import { Controls, RevealButton, Stage } from './parts.jsx'
import { polar } from './geometry.js'

// Joseph Jastrow's boomerangs: two identical ring pieces. Each shape is drawn around (0, 0) and
// moved with translate(x, y), so it is literally the same path. They can be dragged.
const R = 190
const r = 120
const FROM = -125
const TO = -55

function ringPiece() {
  const [ox1, oy1] = polar(0, 0, R, FROM)
  const [ox2, oy2] = polar(0, 0, R, TO)
  const [ix2, iy2] = polar(0, 0, r, TO)
  const [ix1, iy1] = polar(0, 0, r, FROM)
  return `M${ox1},${oy1} A${R},${R} 0 0 1 ${ox2},${oy2} L${ix2},${iy2} A${r},${r} 0 0 0 ${ix1},${iy1} Z`
}
const SHAPE = ringPiece()
const LOW = polar(0, 0, r, FROM)[1] // lowest point of the shape (the inner ends)
const START = { a: [300, 260], b: [300, 345] }

export default function Jastrow() {
  const [pos, setPos] = useState(START)
  const [truth, setTruth] = useState(false)
  const drag = useRef(null) // { key, dx, dy }

  function toSvg(e) {
    const svg = e.currentTarget.ownerSVGElement
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse())
    return [p.x, p.y]
  }
  function down(key, e) {
    const [x, y] = toSvg(e)
    drag.current = { key, dx: x - pos[key][0], dy: y - pos[key][1] }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function moveTo(e) {
    if (!drag.current) return
    const [x, y] = toSvg(e)
    const { key, dx, dy } = drag.current
    const nx = Math.min(Math.max(x - dx, 120), 480)
    const ny = Math.min(Math.max(y - dy, 200), 400)
    setPos((p) => ({ ...p, [key]: [nx, ny] }))
  }
  const up = () => { drag.current = null }

  const shape = (key, fill) => (
    <path d={SHAPE} fill={fill} transform={`translate(${pos[key][0]},${pos[key][1]})`}
      style={{ cursor: 'grab', touchAction: 'none' }}
      onPointerDown={(e) => down(key, e)} onPointerMove={moveTo} onPointerUp={up} onPointerCancel={up} />
  )

  return (
    <>
      <Stage viewBox="0 0 600 420" label="Du lanko formos bumerangai vienas virš kito; juos galima tempti">
        <rect width="600" height="420" fill="#f3ede1" />
        {shape('a', '#3f7cc0')}
        {shape('b', '#d4572f')}
        {truth && (
          // Guides at the highest and lowest point of the left shape: the right one touches the same lines.
          <g stroke="#111" strokeWidth="1.5" strokeDasharray="6 5" pointerEvents="none">
            <line x1="40" y1={pos.a[1] - R} x2="560" y2={pos.a[1] - R} />
            <line x1="40" y1={pos.a[1] + LOW} x2="560" y2={pos.a[1] + LOW} />
          </g>
        )}
      </Stage>
      <Controls>
        <button type="button" className="btn btn-ghost" onClick={() => setPos((p) => ({ a: p.b, b: p.a }))}>Sukeisti</button>
        <button type="button" className="btn btn-ghost" onClick={() => setPos(START)}>Iš naujo</button>
        <RevealButton shown={truth} onClick={() => {
          // Put them side by side, so the same size is easy to see.
          if (!truth) setPos({ a: [180, 330], b: [420, 330] })
          setTruth((t) => !t)
        }} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Padėjus greta, matyti, kad abu bumerangai vienodi: tai ta pati figūra, tik nudažyta skirtingai.
          Pastatyk juos vėl vieną po kitu: apatinis vėl atrodys didesnis.
        </p>
      )}
    </>
  )
}
