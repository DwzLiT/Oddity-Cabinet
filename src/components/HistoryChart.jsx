// "Kolekcijos istorija": how many exhibits the user saved per day (or per month for
// an older collection), stacked by type. Plain SVG, no chart library; the data are the
// museum_items rows MyMuseum already loaded, so no extra request is made.

const TYPES = [
  { id: 'oddity', label: 'Keistenybės', color: 'var(--brass)' },
  { id: 'illusion', label: 'Iliuzijos', color: '#9fc3d9' },
]
const MONTHS = ['saus.', 'vas.', 'kov.', 'bal.', 'geg.', 'birž.', 'liep.', 'rugp.', 'rugs.', 'spal.', 'lapkr.', 'gruod.']
const DAY_MS = 24 * 60 * 60 * 1000

const pad = (n) => String(n).padStart(2, '0')
// Keys use the visitor's local time, so a save at 00:30 counts for that day, not the UTC one.
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const monthKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`

// Daily bars while the collection is younger than ~a month, otherwise monthly bars.
function buildBuckets(items) {
  const dates = items.map((i) => new Date(i.created_at)).filter((d) => !Number.isNaN(d.getTime()))
  if (!dates.length) return { unit: 'day', buckets: [] }
  const today = new Date()
  const first = new Date(Math.min(...dates))
  const daily = today - first <= 31 * DAY_MS
  const buckets = []

  if (daily) {
    // At least the last 7 days, so a one-day collection still reads as a timeline.
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
    const firstDay = new Date(first.getFullYear(), first.getMonth(), first.getDate())
    const days = Math.max(7, Math.round((start - firstDay) / DAY_MS) + 1)
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() - i)
      buckets.push({ key: dayKey(d), short: `${d.getDate()}`, long: `${MONTHS[d.getMonth()]} ${d.getDate()} d.`, counts: {} })
    }
  } else {
    // Monthly, at most the last 24 months (older saves are left out of the picture).
    let d = new Date(first.getFullYear(), first.getMonth(), 1)
    const last = new Date(today.getFullYear(), today.getMonth(), 1)
    while (d <= last) {
      buckets.push({ key: monthKey(d), short: MONTHS[d.getMonth()], long: `${d.getFullYear()} m. ${MONTHS[d.getMonth()]}`, counts: {} })
      d = new Date(d.getFullYear(), d.getMonth() + 1, 1)
    }
    buckets.splice(0, Math.max(0, buckets.length - 24))
  }

  const byKey = new Map(buckets.map((b) => [b.key, b]))
  for (const item of items) {
    const d = new Date(item.created_at)
    const bucket = byKey.get(daily ? dayKey(d) : monthKey(d)) // a bad date gives "NaN-…" and is skipped
    if (bucket) bucket.counts[item.type] = (bucket.counts[item.type] || 0) + 1
  }
  for (const b of buckets) b.total = TYPES.reduce((sum, t) => sum + (b.counts[t.id] || 0), 0)
  return { unit: daily ? 'day' : 'month', buckets }
}

// Round the axis top up to a "nice" number (1, 2, 5, 10, 20…) so the gridlines are whole.
function niceMax(n) {
  if (n <= 5) return Math.max(1, n)
  const step = 10 ** Math.floor(Math.log10(n))
  return [1, 2, 5, 10].map((m) => m * step).find((v) => v >= n)
}

export default function HistoryChart({ items }) {
  const { unit, buckets } = buildBuckets(items)
  if (!buckets.length) return null

  const W = 640, H = 220, left = 32, right = 8, top = 12, bottom = 28
  const plotW = W - left - right, plotH = H - top - bottom
  const max = niceMax(Math.max(...buckets.map((b) => b.total)))
  // Whole numbers only: up to 5 every step, above that 0 / half / top (top is 10, 20, 50…).
  const ticks = max <= 5 ?Array.from({ length: max + 1 }, (_, i) => i) : [0, max / 2, max]
  const slot = plotW / buckets.length
  const barW = Math.min(36, slot * 0.7)
  const labelEvery = Math.ceil(buckets.length / 8) // at most ~8 labels, so they don't touch on a phone
  const y = (v) => top + plotH - (v / max) * plotH

  // On a tie the most recent day/month wins (>=), which is the more interesting one.
  const busiest = buckets.reduce((a, b) => (b.total >= a.total ? b : a))
  const counted = buckets.reduce((sum, b) => sum + b.total, 0)
  const period = unit === 'day' ? `Paskutinės ${buckets.length} d.` : `Paskutiniai ${buckets.length} mėn.`
  const summary = `${period}: išsaugota ${counted} eksp. Daugiausia – ${busiest.long} (${busiest.total}).`

  return (
    <figure className="history">
      <figcaption>
        <p className="form-title">Kolekcijos istorija</p>
        <p className="history-summary">{summary}</p>
        <ul className="history-legend">
          {TYPES.map((t) => (
            <li key={t.id}><span style={{ background: t.color }} aria-hidden="true" />{t.label}</li>
          ))}
        </ul>
      </figcaption>

      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Išsaugotų eksponatų grafikas. ${summary}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={W - right} y1={y(t)} y2={y(t)} className="history-grid" />
            <text x={left - 6} y={y(t) + 4} textAnchor="end" className="history-axis">{t}</text>
          </g>
        ))}
        {buckets.map((b, i) => {
          const x = left + i * slot + (slot - barW) / 2
          let base = 0
          return (
            <g key={b.key}>
              <title>{`${b.long}: ${b.total} eksp.` + TYPES.filter((t) => b.counts[t.id]).map((t) => `\n${t.label}: ${b.counts[t.id]}`).join('')}</title>
              {/* Invisible full-height strip so the tooltip also works on empty days. */}
              <rect x={left + i * slot} y={top} width={slot} height={plotH} fill="transparent" />
              {TYPES.map((t) => {
                const n = b.counts[t.id] || 0
                if (!n) return null
                const rect = <rect key={t.id} x={x} y={y(base + n)} width={barW} height={y(base) - y(base + n)} fill={t.color} rx="2" />
                base += n
                return rect
              })}
              {/* Counted back from the newest bar, so today / this month always has a label. */}
              {(buckets.length - 1 - i) % labelEvery === 0 && (
                <text x={left + i * slot + slot / 2} y={H - 8} textAnchor="middle" className="history-axis">{b.short}</text>
              )}
            </g>
          )
        })}
      </svg>
    </figure>
  )
}
