import { useState } from 'react'
import { Controls, RevealButton, Slider, Stage } from './parts.jsx'

// Troxler fading: blurry, low-contrast blobs around a fixation cross fade away while you stare.
// [x, y, rx, ry, rotation, colour]
const DROPS = [
  [120, 95, 38, 30, -20, '#c79ad6'], [400, 90, 34, 40, 15, '#8fc0e0'], [90, 260, 42, 32, 10, '#9fd0a4'],
  [430, 265, 36, 30, -30, '#e6a8a0'], [260, 50, 28, 22, 0, '#e3c77f'], [255, 315, 30, 24, 20, '#9bb8e8'],
]

export default function Troxler() {
  const [blur, setBlur] = useState(14)
  const [truth, setTruth] = useState(false)

  return (
    <>
      <Stage viewBox="0 0 520 360" label="Neryškios spalvotos dėmės šviesiai pilkame fone su kryželiu centre">
        <defs>
          <filter id="troxler-blur" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation={blur} />
          </filter>
        </defs>
        <rect width="520" height="360" fill="#dcdcdc" />
        <g filter={blur > 0 ? 'url(#troxler-blur)' : undefined}>
          {DROPS.map(([x, y, rx, ry, rot, colour], i) => (
            <ellipse key={i} cx={x} cy={y} rx={rx} ry={ry} fill={colour} transform={`rotate(${rot} ${x} ${y})`} />
          ))}
        </g>
        {truth && (
          <g fill="none" stroke="#e0301e" strokeWidth="2" strokeDasharray="5 4">
            {DROPS.map(([x, y, rx, ry, rot], i) => (
              <ellipse key={i} cx={x} cy={y} rx={rx + 6} ry={ry + 6} transform={`rotate(${rot} ${x} ${y})`} />
            ))}
          </g>
        )}
        <g stroke="#222" strokeWidth="3">
          <line x1="250" y1="180" x2="270" y2="180" />
          <line x1="260" y1="170" x2="260" y2="190" />
        </g>
      </Stage>
      <Controls>
        <Slider label="Neryškumas" min={0} max={24} value={blur} onChange={setBlur} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Visos šešios dėmės buvo ekrane visą laiką. Raudoni kontūrai rodo, kur jos yra. Sumažink neryškumą iki 0:
          aiškių kraštų dėmės neišblunka, nes kiekvienas mažas akies virptelėjimas juos „atnaujina“.
        </p>
      )}
    </>
  )
}
