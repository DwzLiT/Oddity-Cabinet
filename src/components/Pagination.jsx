// Numbered pages: « Ankstesnis  1 … 4 5 [6] 7 8 … 412  Kitas »  +  "Puslapis 6 / 412"

// Which page numbers to show: always first and last, plus two around the current one.
function pageList(page, pages) {
  const set = new Set([1, pages])
  for (let p = page - 2; p <= page + 2; p++) if (p > 1 && p < pages) set.add(p)
  const sorted = [...set].sort((a, b) => a - b)

  const out = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push(`gap-${p}`)
    out.push(p)
  })
  return out
}

export default function Pagination({ page, pages, onChange, disabled = false }) {
  if (pages <= 1) return null

  return (
    <nav className="pagination" aria-label="Puslapiai">
      <button className="page-btn" onClick={() => onChange(page - 1)} disabled={disabled || page <= 1}>
        ‹ Ankstesnis
      </button>

      <ul className="page-list">
        {pageList(page, pages).map((p) =>
          typeof p === 'string' ? (
            <li key={p} className="page-gap" aria-hidden="true">…</li>
          ) : (
            <li key={p}>
              <button className={`page-btn page-num${p === page ? ' active' : ''}`}
                aria-current={p === page ? 'page' : undefined} aria-label={`Puslapis ${p}`}
                onClick={() => onChange(p)} disabled={disabled}>
                {p}
              </button>
            </li>
          ),
        )}
      </ul>

      <button className="page-btn" onClick={() => onChange(page + 1)} disabled={disabled || page >= pages}>
        Kitas ›
      </button>

      <p className="page-count">Puslapis {page} / {pages.toLocaleString('lt-LT')}</p>
    </nav>
  )
}
