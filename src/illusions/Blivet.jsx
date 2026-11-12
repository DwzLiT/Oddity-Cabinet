import { useState } from 'react'
import { Controls, RevealButton, Stage } from './parts.jsx'

// The "blivet" (impossible trident), drawn as plain line art.
// Left: three round columns (each ends in an ellipse). Right: two square prongs.
// The same horizontal lines are column edges on the left and prong edges on the right.
const LEFT = 90
const MID = 300
const RIGHT = 480
const CENTRES = [70, 150, 230] // the three columns
const RY = 30
const RX = 13
const INK = '#1b1712'
const PAPER = '#f3ede1'
const SHADE = '#e4dccb' // fill of the column ends
const COVER = '#8a7a63'

const COVERS = [
  { id: '', label: 'Rodyti viską' },
  { id: 'right', label: 'Uždengti dešinę' },
  { id: 'left', label: 'Uždengti kairę' },
]

export default function Blivet() {
  const [cover, setCover] = useState('')
  const [truth, setTruth] = useState(false)
  const tops = CENTRES.map((c) => c - RY) // 40, 120, 200
  const bottoms = CENTRES.map((c) => c + RY) // 100, 180, 260
  // Lines that run the whole way (outer edges and the middle column): they become the prong edges.
  const full = [tops[0], tops[1], bottoms[1], bottoms[2]] // 40, 120, 180, 260
  const half = [bottoms[0], tops[2]] // 100, 200: end in the middle

  return (
    <>
      <Stage viewBox="0 0 560 300" label="Neįmanoma figūra: kairėje trys apvalūs stulpai, dešinėje du kvadratiniai">
        <rect width="560" height="300" fill={PAPER} />
        <g stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round">
          {full.map((y) => <line key={y} x1={LEFT} y1={y} x2={RIGHT} y2={y} />)}
          {half.map((y) => <line key={y} x1={LEFT} y1={y} x2={MID} y2={y} />)}
          {CENTRES.map((c) => <ellipse key={c} cx={LEFT} cy={c} rx={RX} ry={RY} fill={SHADE} />)}
          <line x1={RIGHT} y1={full[0]} x2={RIGHT} y2={full[1]} />
          <line x1={RIGHT} y1={full[2]} x2={RIGHT} y2={full[3]} />
          {/* The end faces of the two square prongs, seen at an angle */}
          <polyline points={`${RIGHT},${full[0]} ${RIGHT + 22},${full[0] - 16} ${RIGHT + 22},${full[1] - 16} ${RIGHT},${full[1]}`} />
          <polyline points={`${RIGHT},${full[2]} ${RIGHT + 22},${full[2] - 16} ${RIGHT + 22},${full[3] - 16} ${RIGHT},${full[3]}`} />
        </g>
        {cover === 'right' && <rect x={MID - 20} y="0" width={560 - MID + 20} height="300" fill={COVER} />}
        {cover === 'left' && <rect x="0" y="0" width={MID + 20} height="300" fill={COVER} />}
        {truth && (
          <g fontFamily="Inter, sans-serif" fontWeight="600" fontSize="20" fill="#c0392b" textAnchor="middle">
            <line x1={MID} y1="10" x2={MID} y2="290" stroke="#c0392b" strokeWidth="2" strokeDasharray="6 5" />
            <text x={(LEFT + MID) / 2} y="290">3 apvalūs</text>
            <text x={(MID + RIGHT) / 2 + 10} y="290">2 kvadratiniai</text>
          </g>
        )}
      </Stage>
      <Controls>
        <div className="chips" role="group" aria-label="Uždengti dalį piešinio">
          {COVERS.map((c) => (
            <button key={c.id} type="button" className={`chip ${cover === c.id ? 'active' : ''}`}
              aria-pressed={cover === c.id} onClick={() => setCover(c.id)}>{c.label}</button>
          ))}
        </div>
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Ties brūkšnine linija figūra „persijungia“. Kairėje linijos sudaro tris apvalius stulpus, dešinėje – du kvadratinius.
          Vidurinio stulpo vietoje dešinėje atsiranda tarpas. Kiekviena pusė atskirai teisinga, bet kartu – neįmanoma.
        </p>
      )}
    </>
  )
}
