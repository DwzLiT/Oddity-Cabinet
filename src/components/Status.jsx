// The three "not success" states every data screen needs: Loading, Error, Empty.

export function Loading({ text = 'Kraunama…' }) {
  return (
    <div className="state" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <p>{text}</p>
    </div>
  )
}

export function ErrorState({ text = 'Nepavyko įkelti duomenų.', onRetry }) {
  return (
    <div className="state state-error" role="alert">
      <p>{text}</p>
      {onRetry && <button className="btn btn-ghost" onClick={onRetry}>Bandyti dar kartą</button>}
    </div>
  )
}

export function Empty({ title, children }) {
  return (
    <div className="state state-empty">
      <p className="state-title">{title}</p>
      {children}
    </div>
  )
}
