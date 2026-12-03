function formatPercent(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) return String(value)
  return `${Math.round(value)}%`
}

/**
 * Displays high-level performance KPI cards for fields returned by the analytics payload.
 */
export default function AnalyticsSummaryCards({ analytics }) {
  if (!analytics) return null

  const overallScore =
    analytics.overallScore ?? analytics.overallAccuracy ?? analytics.averageScore
  const quizPerformance = analytics.quizPerformance
  const quizzesCompleted =
    analytics.quizzesCompleted ?? analytics.totalQuizzes ?? quizPerformance?.completed
  const quizAverage =
    analytics.quizAverage ?? quizPerformance?.averageScore ?? quizPerformance?.accuracy
  const studySessions =
    analytics.studySessionsCompleted ?? analytics.completedSessions ?? analytics.scheduleAdherence

  const cards = [
    overallScore != null && {
      id: 'overall-score',
      label: 'Overall Performance',
      value: formatPercent(overallScore),
      detail: 'Across assessed study topics',
    },
    quizAverage != null && {
      id: 'quiz-average',
      label: 'Quiz Performance',
      value: formatPercent(quizAverage),
      detail:
        quizzesCompleted != null
          ? `Based on ${quizzesCompleted} completed quiz${quizzesCompleted === 1 ? '' : 'zes'}`
          : 'Average quiz score',
    },
    quizAverage == null &&
      quizzesCompleted != null && {
        id: 'quizzes-completed',
        label: 'Quizzes Completed',
        value: String(quizzesCompleted),
        detail: 'Submitted practice assessments',
      },
    studySessions != null && {
      id: 'study-sessions',
      label:
        typeof analytics.scheduleAdherence === 'number'
          ? 'Schedule Adherence'
          : 'Study Sessions',
      value:
        typeof analytics.scheduleAdherence === 'number'
          ? formatPercent(analytics.scheduleAdherence)
          : String(studySessions),
      detail: 'Revision consistency',
    },
  ].filter(Boolean)

  if (cards.length === 0) return null

  return (
    <div className="analytics-kpi-grid" aria-label="Performance overview metrics">
      {cards.map((card) => (
        <article key={card.id} className="kpi-card">
          <span className="kpi-label">{card.label}</span>
          <strong className="kpi-value">{card.value}</strong>
          <span className="kpi-detail">{card.detail}</span>
        </article>
      ))}
    </div>
  )
}
