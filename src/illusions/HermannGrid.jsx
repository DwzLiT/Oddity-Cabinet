import { useState } from 'react'
import { Controls, RevealButton, Slider, Stage, Toggle } from './parts.jsx'

const N = 6 // squares per row
const SQUARE = 64

export default function HermannGrid() {
  const [gap, setGap] = useState(14)
  const [sparkle, setSparkle] = useState(false)
  const [truth, setTruth] = useState(false)
  const size = N * SQUARE + (N + 1) * gap
  const line = sparkle ? '#9a9a9a' : '#ffffff'
  // The intersection that "Rodyti tiesą" leaves visible (one in the middle).
  const k = Math.floor(N / 2)
  const cx = k * (SQUARE + gap) + gap / 2
  const holeR = gap * 1.6

  const squares = []
  const crossings = []
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      squares.push(<rect key={`${r}-${c}`} x={gap + c * (SQUARE + gap)} y={gap + r * (SQUARE + gap)} width={SQUARE} height={SQUARE} fill="#000" />)
    }
  }
  if (sparkle) {
    for (let r = 0; r <= N; r++) {
      for (let c = 0; c <= N; c++) {
        crossings.push(<circle key={`${r}-${c}`} cx={c * (SQUARE + gap) + gap / 2} cy={r * (SQUARE + gap) + gap / 2} r={gap * 0.55} fill="#fff" />)
      }
    }
  }

  return (
    <>
      <Stage viewBox={`0 0 ${size} ${size}`} label="Juodi kvadratai, atskirti šviesiomis linijomis">
        <rect width={size} height={size} fill={line} />
        {squares}
        {crossings}
        {truth && (
          <>
            <defs>
              <mask id="hermann-hole">
                <rect width={size} height={size} fill="#fff" />
                <circle cx={cx} cy={cx} r={holeR} fill="#000" />
              </mask>
            </defs>
            <rect width={size} height={size} fill="#3b342b" opacity="0.94" mask="url(#hermann-hole)" />
            <circle cx={cx} cy={cx} r={holeR} fill="none" stroke="#e0301e" strokeWidth="2" />
          </>
        )}
      </Stage>
      <Controls>
        <Slider label="Linijų storis" min={6} max={30} value={gap} onChange={setGap} />
        <Toggle label="Mirguliuojantis variantas" checked={sparkle} onChange={setSparkle} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Kai aplink sankryžą lieka tik ji pati, pilka dėmė dingsta: sankryža visada buvo tos pačios spalvos kaip ir linijos.
        </p>
      )}
    </>
  )
}
