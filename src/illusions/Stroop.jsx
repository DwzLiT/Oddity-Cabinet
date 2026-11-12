import { useRef, useState } from 'react'
import { Controls } from './parts.jsx'

// Stroop effect with Lithuanian colour words. Round 1: word and ink match. Round 2: they don't.
// The visitor clicks the INK colour; we time both rounds and count mistakes.
const COLOURS = [
  { id: 'geltona', word: 'GELTONA', ink: '#FDB913' },
  { id: 'zalia', word: 'ŽALIA', ink: '#2e9e5b' },
  { id: 'raudona', word: 'RAUDONA', ink: '#e0434b' },
  { id: 'melyna', word: 'MĖLYNA', ink: '#4f86f0' },
]
const PER_ROUND = 10
const pick = (list, not) => {
  const choices = list.filter((c) => c !== not)
  return choices[Math.floor(Math.random() * choices.length)]
}

function makeRound(match) {
  const trials = []
  let prev = null
  for (let i = 0; i < PER_ROUND; i++) {
    const word = pick(COLOURS, prev)
    trials.push({ word, ink: match ? word : pick(COLOURS, word) })
    prev = word
  }
  return trials
}

const seconds = (ms) => (ms / 1000).toFixed(1).replace('.', ',')

export default function Stroop() {
  const [stage, setStage] = useState('idle') // idle | 1 | pause | 2 | done
  const [trials, setTrials] = useState([])
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState([]) // [{ ms, errors }]
  const [errors, setErrors] = useState(0)
  const [flash, setFlash] = useState(false)
  const startedAt = useRef(0)

  function startRound(n) {
    setTrials(makeRound(n === 1))
    setIndex(0)
    setErrors(0)
    setStage(String(n))
    startedAt.current = performance.now()
  }

  function answer(colour) {
    const trial = trials[index]
    if (colour !== trial.ink) {
      setErrors((e) => e + 1)
      setFlash(true)
      setTimeout(() => setFlash(false), 250)
      return
    }
    if (index + 1 < PER_ROUND) return setIndex(index + 1)
    const done = { ms: performance.now() - startedAt.current, errors }
    setResults((r) => [...r, done])
    setStage(stage === '1' ? 'pause' : 'done')
  }

  const playing = stage === '1' || stage === '2'
  const trial = playing ? trials[index] : null

  return (
    <>
      <div className={`ill-stage ill-stroop ${flash ? 'ill-stroop-miss' : ''}`} aria-live="polite">
        {stage === 'idle' && (
          <div className="ill-stroop-text">
            <p>Spausk mygtuką, kokia spalva <strong>nudažytas</strong> žodis, o ne ką jis reiškia.</p>
            <p>Pirmas raundas – apšilimas, antras – tikras išbandymas.</p>
          </div>
        )}
        {trial && (
          <>
            <p className="ill-stroop-count">{stage}. raundas · {index + 1} / {PER_ROUND}</p>
            <p className="ill-stroop-word" style={{ color: trial.ink.ink }}>{trial.word.word}</p>
          </>
        )}
        {stage === 'pause' && (
          <div className="ill-stroop-text">
            <p>Pirmas raundas: {seconds(results[0].ms)} s.</p>
            <p>Dabar žodžiai bus nudažyti <strong>kitomis</strong> spalvomis. Vėl spausk dažų spalvą.</p>
          </div>
        )}
        {stage === 'done' && (
          <div className="ill-stroop-text">
            <p>1 raundas: {seconds(results[0].ms)} s, klaidų: {results[0].errors}.</p>
            <p>2 raundas: {seconds(results[1].ms)} s, klaidų: {results[1].errors}.</p>
            <p><strong>
              {results[1].ms > results[0].ms
                ? `Kai žodis ir spalva nesutapo, užtrukai ${seconds(results[1].ms - results[0].ms)} s ilgiau (${Math.round((results[1].ms / results[0].ms - 1) * 100)} %).`
                : 'Antras raundas buvo net greitesnis – retas rezultatas! Pabandyk dar kartą.'}
            </strong></p>
          </div>
        )}
      </div>
      <Controls>
        {playing ? (
          <div className="ill-stroop-buttons" role="group" aria-label="Dažų spalva">
            {COLOURS.map((c) => (
              <button key={c.id} type="button" className="btn btn-ghost" onClick={() => answer(c)}>
                <span className="ill-swatch" style={{ background: c.ink }} aria-hidden="true" />
                {c.word.toLowerCase()}
              </button>
            ))}
          </div>
        ) : (
          <button type="button" className="btn" onClick={() => {
            if (stage === 'pause') return startRound(2)
            setResults([])
            startRound(1)
          }}>
            {stage === 'idle' ? 'Pradėti' : stage === 'pause' ? 'Antras raundas' : 'Bandyti dar kartą'}
          </button>
        )}
      </Controls>
    </>
  )
}
