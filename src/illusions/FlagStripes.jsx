import { useState } from 'react'
import { Controls, RevealButton, Slider, Stage } from './parts.jsx'

// Munker–White illusion with the yellow and red of the Lithuanian flag.
// Both orange patches are exactly the same colour (ORANGE). On the left the patch replaces the
// red stripes (yellow stripes cross it); on the right it replaces the yellow ones (red cross it).
const YELLOW = '#FDB913'
const RED = '#C1272D'
const ORANGE = '#F27023'
const W = 560
const H = 320
const PATCH_Y = [70, 250]
const LEFT_X = [70, 230]
const RIGHT_X = [330, 490]

export default function FlagStripes() {
  const [stripe, setStripe] = useState(10)
  const [truth, setTruth] = useState(false)

  const stripes = []
  for (let i = 0, y = 0; y < H; i++, y += stripe) {
    const isYellow = i % 2 === 0
    const inPatch = y + stripe > PATCH_Y[0] && y < PATCH_Y[1]
    stripes.push(<rect key={i} x="0" y={y} width={W} height={stripe} fill={isYellow ? YELLOW : RED} />)
    if (!inPatch) continue
    const top = Math.max(y, PATCH_Y[0])
    const h = Math.min(y + stripe, PATCH_Y[1]) - top
    // Left patch takes the place of red stripes, the right one of yellow stripes.
    const [x1, x2] = isYellow ? RIGHT_X : LEFT_X
    stripes.push(<rect key={`p${i}`} x={x1} y={top} width={x2 - x1} height={h} fill={ORANGE} />)
  }

  return (
    <>
      <Stage viewBox={`0 0 ${W} ${H}`} label="Geltonos ir raudonos juostos su dviem oranžiniais stačiakampiais">
        {stripes}
        {truth && (
          <rect x={LEFT_X[0]} y={(PATCH_Y[0] + PATCH_Y[1]) / 2 - 18} width={RIGHT_X[1] - LEFT_X[0]} height="36" fill={ORANGE} />
        )}
      </Stage>
      <Controls>
        <Slider label="Juostų storis" min={5} max={30} value={stripe} onChange={setStripe} />
        <RevealButton shown={truth} onClick={() => setTruth((t) => !t)} />
      </Controls>
      {truth && (
        <p className="msg msg-ok ill-result" role="status">
          Juosta per vidurį nudažyta ta pačia spalva ({ORANGE}) kaip abu stačiakampiai. Ji jungia juos be jokio perėjimo, todėl matyti, kad jie vienodi.
          Padidink juostų storį: kuo juostos storesnės, tuo silpnesnė iliuzija.
        </p>
      )}
    </>
  )
}
