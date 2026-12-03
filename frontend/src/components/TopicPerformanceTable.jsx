function getPerformanceStatus(score) {
  if (score >= 80) return { label: 'Strong', tone: 'strong' }
  if (score >= 60) return { label: 'On Track', tone: 'moderate' }
  return { label: 'Needs Review', tone: 'weak' }
}

/**
 * Responsive topic-wise performance table with progress bars and status badges.
 */
export default function TopicPerformanceTable({ topics = [] }) {
  if (!Array.isArray(topics) || topics.length === 0) {
    return null
  }

  return (
    <div className="page-card">
      <div className="section-header-row">
        <div>
          <h3 className="section-heading">Topic-Wise Performance</h3>
          <p className="section-subtext">
            Accuracy and mastery breakdown across your studied topics.
          </p>
        </div>
      </div>

      <div className="table-scroll-wrapper">
        <table className="analytics-table">
          <thead>
            <tr>
              <th scope="col">Topic</th>
              <th scope="col">Mastery</th>
              <th scope="col">Attempts</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {topics.map((item, idx) => {
              const name = item.topic ?? item.name ?? `Topic ${idx + 1}`
              const rawScore = item.accuracy ?? item.score ?? item.mastery ?? 0
              const percent = Math.max(0, Math.min(100, Math.round(Number(rawScore) || 0)))
              const attempts = item.attempts ?? item.questionsAttempted ?? item.quizCount
              const status = item.status
                ? { label: item.status, tone: percent < 60 ? 'weak' : percent >= 80 ? 'strong' : 'moderate' }
                : getPerformanceStatus(percent)

              return (
                <tr key={item.id ?? `${name}-${idx}`}>
                  <td data-label="Topic" className="topic-cell">
                    <span className="topic-name">{name}</span>
                    {item.subject && <span className="topic-subject">{item.subject}</span>}
                  </td>
                  <td data-label="Mastery">
                    <div className="topic-progress-cell">
                      <div className="progress-track topic-progress-track">
                        <div className="progress-fill" style={{ width: `${percent}%` }} />
                      </div>
                      <span className="topic-percent">{percent}%</span>
                    </div>
                  </td>
                  <td data-label="Attempts">{attempts != null ? attempts : '—'}</td>
                  <td data-label="Status">
                    <span className={`topic-status topic-status--${status.tone}`}>
                      {status.label}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
