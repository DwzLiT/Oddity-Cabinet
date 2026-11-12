import { useEffect, useState } from 'react'
import { Controls, RevealButton, Slider, Stage, Toggle } from './parts.jsx'
import { polar } from './geometry.js'

// After Jeremy Hinton's "lilac chaser": 12 blurry pink dots in a ring, one missing at a time.
// Staring at the cross, the dots fade and a green ("rue") dot seems to run around.
const COUNT = 12
const PINK = '#d77fc4'

export default function RueWreath() {
  const [running, setRunning] = useState(false)
  const [gap, setGap] = useState(0) // which dot is missing
  const [speed, setSpeed] = useState(110) // ms per step
  const [blur, setBlur] = useState(true)
  const [truth, setTruth] = useState(false)

  useEffect(() => {
    if (!running) return
    const timer = setInterval(() => setGap((g) => (g + 1) % COUNT), speed)
    return () => clearInterval(timer)
  }, [running, speed])

  return (
    <>
      <Stage viewBox="0 0 400 400" label="Rožinių taškų ratas pilkame fone su kryželiu centre">
        <defs>
          <filter id="rue-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
        </defs>
        <rect width="400" height="400" fill="#c4c4c4" />
        <g filter={blur ? 'url(#rue-blur)' : undefined}>
          {Array.from({ length: COUNT }, (_, i) => {
            if (running && i === gap) return null
            const [x, y] = polar(200, 200, 140, (360 / COUNT) * i - 90)
            return <circle key={i} cx={x} cy={y} r="22" fill={PINK} />
          })}
        </g>
        {truth && running && (() => {
          const [x, y] = polar(200, 200, 140, (360 / COUNT) * gap - 90)
          return <circle cx={x} cy={y} r="28" fill="none" stroke="#e0301e" strokeWidth="2" strokeDasharray="5 4" />
        })()}
        <g stroke="#111" strokeWidth="3">
          <line x1="190" y1="200" x2="210" y2="200" />
          <line x1="200" y1="190" x2="200" y2="210" />
        </g>
      </Stage>
      <Controls>
        <button type="button" className="btn btn-ghost" onClick={() => setRunning((r) => !r)}>
          {running ? 'Sustabdyti' : 'Pradėti'}
        </button>
        <Slider label="Greitis" min={60} max={220} step={10} value={280 - speed} onChange={(v) => setSpeed(280 - v)} />
        <Toggle label="Neryškūs taškai" checked={blur} onChange={setBlur} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Raudonas brūkšninis apskritimas rodo vietą, kur tuo metu žalią tašką matai tu. Ekrane ten tuščia, tik pilkas fonas.
          Žalios spalvos piešinyje nėra nė vieno taško. Išjunk „Neryškūs taškai“: aiškūs taškai neišbluks.
        </p>
      )}
    </>
  )
}
