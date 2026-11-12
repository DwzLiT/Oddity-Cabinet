import { useState } from 'react'
import { Controls, RevealButton, Slider, Stage } from './parts.jsx'

const W = 44 // tile width
const H = 34 // tile height
const MORTAR = 4
const ROWS = 8
const WIDTH = 528
const STEPS = [0, 1, 2, 1] // rows shift like a staircase: the strongest version

export default function CafeWall() {
  const [shift, setShift] = useState(0.5) // part of a tile width
  const [truth, setTruth] = useState(false)
  const height = ROWS * (H + MORTAR) + MORTAR

  const tiles = []
  for (let r = 0; r < ROWS; r++) {
    const y = MORTAR + r * (H + MORTAR)
    const offset = (STEPS[r % 4] * shift * W) % (2 * W)
    // Black tiles every second slot; start one slot left so the row is always full.
    for (let x = offset - 2 * W; x < WIDTH; x += 2 * W) {
      tiles.push(<rect key={`${r}-${x}`} x={x} y={y} width={W} height={H} fill="#111" />)
    }
  }

  return (
    <>
      <Stage viewBox={`0 0 ${WIDTH} ${height}`} label="Juodų ir baltų plytų siena su pilkomis siūlėmis">
        <rect width={WIDTH} height={height} fill="#808080" />
        {Array.from({ length: ROWS }, (_, r) => (
          <rect key={r} x="0" y={MORTAR + r * (H + MORTAR)} width={WIDTH} height={H} fill="#fff" />
        ))}
        {tiles}
        {truth && (
          <g stroke="#e0301e" strokeWidth="2">
            {Array.from({ length: ROWS + 1 }, (_, r) => {
              const y = r * (H + MORTAR) + MORTAR / 2
              return <line key={r} x1="0" y1={y} x2={WIDTH} y2={y} />
            })}
          </g>
        )}
      </Stage>
      <Controls>
        <Slider label="Eilių poslinkis" min={0} max={1} step={0.05} value={shift} onChange={setShift} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Raudonos liniuotės nubrėžtos tiksliai išilgai siūlių: visos siūlės lygiagrečios ir horizontalios.
          Pastumk slankiklį į 0 – iliuzija dings.
        </p>
      )}
    </>
  )
}
