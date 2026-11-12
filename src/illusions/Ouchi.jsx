import { useState } from 'react'
import { Controls, RevealButton, Stage } from './parts.jsx'

// Hajime Ouchi's illusion: a background of lying black-and-white bricks and a disc of standing
// bricks. When the whole picture moves (scrolling, or the "Pajudinti" button), the disc seems to
// slide on its own. Both are one picture: the button moves them together.
const W = 560
const H = 380
const BW = 24 // brick length (same numbers as public/illusions/ouchi.png)
const BH = 6 // brick height

export default function Ouchi() {
  const [shaking, setShaking] = useState(false)
  const [truth, setTruth] = useState(false)

  return (
    <>
      <Stage viewBox={`0 0 ${W} ${H}`} label="Juodų ir baltų plytelių raštas su apskritimu, kuriame plytelės pasuktos stačiai">
        <defs>
          <pattern id="ouchi-lying" width={BW * 2} height={BH * 2} patternUnits="userSpaceOnUse">
            <rect width={BW * 2} height={BH * 2} fill="#fff" />
            <rect width={BW} height={BH} fill="#000" />
            <rect x={BW} y={BH} width={BW} height={BH} fill="#000" />
          </pattern>
          <pattern id="ouchi-standing" width={BH * 2} height={BW * 2} patternUnits="userSpaceOnUse">
            <rect width={BH * 2} height={BW * 2} fill="#fff" />
            <rect width={BH} height={BW} fill="#000" />
            <rect x={BH} y={BW} width={BH} height={BW} fill="#000" />
          </pattern>
        </defs>
        <g className={shaking ? 'ill-shake' : undefined}>
          <rect x="-40" y="-40" width={W + 80} height={H + 80} fill="url(#ouchi-lying)" />
          <circle cx={W / 2} cy={H / 2} r="110" fill="url(#ouchi-standing)" />
          {truth && <circle cx={W / 2} cy={H / 2} r="110" fill="none" stroke="#e0301e" strokeWidth="4" />}
        </g>
      </Stage>
      <Controls>
        <button type="button" className="btn btn-ghost" onClick={() => setShaking((s) => !s)}>
          {shaking ? 'Sustabdyti' : 'Pajudinti'}
        </button>
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Raudonas kontūras nupieštas tame pačiame sluoksnyje kaip ir fonas. Kai paveikslas juda, kontūras visada tiksliai
          apgaubia diską: diskas niekur neslysta, juda tik visas paveikslas kartu.
        </p>
      )}
    </>
  )
}
