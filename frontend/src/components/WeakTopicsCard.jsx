/**
 * Highlights weak topics identified from performance data with optional quick actions.
 */
export default function WeakTopicsCard({ weakTopics = [], onNavigate }) {
  if (!Array.isArray(weakTopics) || weakTopics.length === 0) {
    return null
  }

  return (
    <div className="page-card">
      <div className="section-header-row">
        <div>
          <h3 className="section-heading">Weak Topics &amp; Focus Areas</h3>
          <p className="section-subtext">
            Topics that may benefit from additional active recall and scheduled revision.
          </p>
        </div>
      </div>

      <ul className="weak-topics-list">
        {weakTopics.map((item, idx) => {
          const isString = typeof item === 'string'
          const name = isString ? item : item.topic ?? item.name ?? `Topic ${idx + 1}`
          const score = isString ? null : item.accuracy ?? item.score
          const reason = isString ? null : item.recommendation ?? item.reason

          return (
            <li key={isString ? `${item}-${idx}` : item.id ?? `${name}-${idx}`} className="weak-topic-item">
              <div className="weak-topic-info">
                <div className="weak-topic-header">
                  <span className="weak-topic-name">{name}</span>
                  {typeof score === 'number' && (
                    <span className="topic-status topic-status--weak">
                      {Math.round(score)}%
                    </span>
                  )}
                </div>
                {reason && <p className="weak-topic-reason">{reason}</p>}
              </div>
            </li>
          )
        })}
      </ul>

      {onNavigate && (
        <div className="weak-topic-actions">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => onNavigate('quiz')}
          >
            Practice Weak Topics in Quiz
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => onNavigate('adaptive-schedule')}
          >
            Adjust Adaptive Schedule
          </button>
        </div>
      )}
    </div>
  )
}
