// Shared building blocks for the interactive illusions.

// The drawing area: a light "paper" panel, so the illusions look the same on the dark site.
export function Stage({ viewBox, label, children }) {
  return (
    <div className="ill-stage">
      <svg viewBox={viewBox} role="img" aria-label={label} preserveAspectRatio="xMidYMid meet">
        {children}
      </svg>
    </div>
  )
}

export function Slider({ label, min, max, step = 1, value, onChange, disabled }) {
  return (
    <label className="ill-slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  )
}

export function Toggle({ label, checked, onChange }) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

export function RevealButton({ shown, onClick }) {
  return (
    <button type="button" className="btn" onClick={onClick} aria-pressed={shown}>
      {shown ? 'Slėpti tiesą' : 'Rodyti tiesą'}
    </button>
  )
}

export function Controls({ children }) {
  return <div className="ill-controls">{children}</div>
}

// "Your answer" for the matching tasks: how far the visitor's version is from the truth.
// e.g. noun="apatinė linija", more="ilgesnė", less="trumpesnė", truth="Iš tikrųjų tavo ..."
export function MatchResult({ value, target, noun, more, less, truth }) {
  const diff = Math.round(((value - target) / target) * 100)
  const text = diff === 0
    ? 'Tiksliai! Tavo akys šįkart neapsigavo.'
    : `Tavo ${noun} ${Math.abs(diff)} % ${diff > 0 ? more : less}. ${truth}`
  return <p className="msg msg-ok ill-result" role="status">{text}</p>
}
