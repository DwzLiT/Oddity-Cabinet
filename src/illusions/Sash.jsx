import { useState } from 'react'
import { Controls, RevealButton, Stage, Toggle } from './parts.jsx'

// Peripheral drift (Fraser & Wilcox, Kitaoka) drawn as a Lithuanian woven sash: rows of rhombi.
// Every rhombus is cut into 4 slices: black, dark, white, light. That fixed order makes the row
// seem to drift from black towards dark (and white towards light). Rows alternate direction.
// The truth: the same rhombi with a symmetric order (no direction) -> the drift disappears.
const SIZE = 40
const STEP = 46
const ROW_H = 58
const ROWS = 5
const WIDTHS = [0.14, 0.36, 0.14, 0.36]

// Where each slice starts: 0, 0.14, 0.50, 0.64 of the rhombus width.
const STARTS = WIDTHS.map((_, i) => WIDTHS.slice(0, i).reduce((a, b) => a + b, 0))

function Motif({ id, colours }) {
  return (
    <g id={id} clipPath="url(#sash-rhomb)">
      {colours.map((c, i) => (
        <rect key={i} x={STARTS[i] * SIZE} y="0" width={WIDTHS[i] * SIZE + 0.5} height={SIZE} fill={c} />
      ))}
    </g>
  )
}

export default function Sash() {
  const [grey, setGrey] = useState(false)
  const [truth, setTruth] = useState(false)
  const [k, d, w, l] = grey ? ['#000', '#555', '#fff', '#bbb'] : ['#000', '#1f3fae', '#fff', '#f2c200']
  const colours = truth ? [l, d, d, l] : [k, d, w, l]
  const width = 560
  const height = ROWS * ROW_H + 8

  const rows = []
  for (let r = 0; r < ROWS; r++) {
    const y = 4 + r * ROW_H + (ROW_H - SIZE) / 2
    const mirrored = r % 2 === 1
    for (let x = 6 + (r % 2) * (STEP / 2) - STEP; x < width; x += STEP) {
      rows.push(mirrored
        ? <use key={`${r}-${x}`} href="#sash-motif" transform={`translate(${x + SIZE},${y}) scale(-1,1)`} />
        : <use key={`${r}-${x}`} href="#sash-motif" x={x} y={y} />)
    }
  }

  return (
    <>
      <Stage viewBox={`0 0 ${width} ${height}`} label="Tautinės juostos raštas: eilės rombų, nudažytų juoda, mėlyna, balta ir geltona">
        <defs>
          <clipPath id="sash-rhomb"><polygon points={`${SIZE / 2},0 ${SIZE},${SIZE / 2} ${SIZE / 2},${SIZE} 0,${SIZE / 2}`} /></clipPath>
          <Motif id="sash-motif" colours={colours} />
        </defs>
        <rect width={width} height={height} fill="#8b6f58" />
        {Array.from({ length: ROWS + 1 }, (_, r) => (
          <g key={r}>
            <rect x="0" y={r * ROW_H} width={width} height="4" fill="#9e1b22" />
            <rect x="0" y={r * ROW_H + 4} width={width} height="2" fill="#1d6b3a" />
          </g>
        ))}
        {rows}
      </Stage>
      <Controls>
        <Toggle label="Pilkos spalvos vietoj mėlynos ir geltonos" checked={grey} onChange={setGrey} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Tie patys rombai, tik spalvos išdėstytos simetriškai (šviesi, tamsi, tamsi, šviesi). Krypties nebeliko, ir judesys dingo.
          Paveikslas nejudėjo nė karto: judesį kūrė tik spalvų tvarka.
        </p>
      )}
    </>
  )
}
