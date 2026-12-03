/**
 * Responsive progress-over-time visualization using proportional horizontal bars.
 */
export default function ProgressTrendChart({ progressOverTime = [] }) {
  if (!Array.isArray(progressOverTime) || progressOverTime.length === 0) {
    return null
  }

  return (
    <div className="page-card">
      <div className="section-header-row">
        <div>
          <h3 className="section-heading">Progress Over Time</h3>
          <p className="section-subtext">
            Score and accuracy trend across recent study checkpoints.
          </p>
        </div>
      </div>

      <ul className="trend-list" aria-label="Progress over time">
        {progressOverTime.map((entry, idx) => {
          const label = entry.label ?? entry.period ?? entry.date ?? `Session ${idx + 1}`
          const rawValue = entry.score ?? entry.accuracy ?? entry.value ?? 0
          const numericValue = Math.max(0, Math.min(100, Number(rawValue) || 0))

          return (
            <li key={`${label}-${idx}`} className="trend-row">
              <div className="trend-label-group">
                <span className="trend-label">{label}</span>
                {entry.attempts != null && (
                  <span className="trend-sublabel">
                    {entry.attempts} quiz{entry.attempts === 1 ? '' : 'zes'}
                  </span>
                )}
              </div>

              <div
                className="progress-track trend-track"
                role="progressbar"
                aria-label={`${label} score`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(numericValue)}
              >
                <div className="progress-fill" style={{ width: `${numericValue}%` }} />
              </div>

              <span className="trend-value">{Math.round(numericValue)}%</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
