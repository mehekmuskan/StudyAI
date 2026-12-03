import { useState, useEffect, useCallback } from 'react'
import AnalyticsSummaryCards from '../components/AnalyticsSummaryCards'
import ProgressTrendChart from '../components/ProgressTrendChart'
import TopicPerformanceTable from '../components/TopicPerformanceTable'
import WeakTopicsCard from '../components/WeakTopicsCard'
import LoadingState from '../components/LoadingState'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'

function hasAnalyticsContent(data) {
  if (!data || typeof data !== 'object') return false
  const hasScalarMetrics =
    data.overallScore != null ||
    data.overallAccuracy != null ||
    data.averageScore != null ||
    data.quizzesCompleted != null ||
    data.totalQuizzes != null ||
    data.quizAverage != null ||
    data.quizPerformance != null ||
    data.studySessionsCompleted != null ||
    data.completedSessions != null ||
    data.scheduleAdherence != null

  const progress = data.progressOverTime ?? data.progress ?? data.history ?? []
  const topics = data.topicPerformance ?? data.topics ?? []
  const weakTopics = data.weakTopics ?? data.weakAreas ?? []

  return (
    hasScalarMetrics ||
    (Array.isArray(progress) && progress.length > 0) ||
    (Array.isArray(topics) && topics.length > 0) ||
    (Array.isArray(weakTopics) && weakTopics.length > 0)
  )
}

/**
 * Performance Analytics Dashboard page.
 * Ready to connect to backend analytics endpoints once defined in API_CONTRACT.md.
 */
export default function Analytics({
  loadAnalytics,
  initialAnalytics = null,
  onNavigate,
}) {
  const [analytics, setAnalytics] = useState(initialAnalytics)
  const [isLoading, setIsLoading] = useState(Boolean(loadAnalytics))
  const [error, setError] = useState(null)

  const fetchAnalytics = useCallback(async () => {
    if (!loadAnalytics) return
    setIsLoading(true)
    setError(null)
    try {
      const data = await loadAnalytics()
      setAnalytics(data)
    } catch (err) {
      setError({
        title: 'Unable to load performance analytics',
        code: err?.code,
        message: err?.message || 'Failed to retrieve analytics from the server.',
      })
    } finally {
      setIsLoading(false)
    }
  }, [loadAnalytics])

  useEffect(() => {
    if (loadAnalytics) {
      fetchAnalytics()
    }
  }, [loadAnalytics, fetchAnalytics])

  const backendReady = Boolean(loadAnalytics)
  const progressOverTime = analytics?.progressOverTime ?? analytics?.progress ?? analytics?.history ?? []
  const topics = analytics?.topicPerformance ?? analytics?.topics ?? []
  const weakTopics = analytics?.weakTopics ?? analytics?.weakAreas ?? []

  return (
    <section className="page-section" aria-labelledby="page-heading">
      <header className="page-header page-header--row">
        <div>
          <span className="page-badge">Workspace Module</span>
          <h2 id="page-heading" className="page-title">
            Analytics
          </h2>
          <p className="page-subtitle">
            Monitor overall performance, quiz accuracy, topic mastery, and areas that need review.
          </p>
        </div>

        {loadAnalytics && (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={fetchAnalytics}
            disabled={isLoading}
          >
            Refresh Analytics
          </button>
        )}
      </header>

      {!backendReady && (
        <div className="integration-banner" role="note">
          <strong>Backend integration pending:</strong> No analytics endpoints are defined in{' '}
          <code>API_CONTRACT.md</code> yet. Overview metrics, progress trends, topic breakdown,
          and weak-topic views are ready to connect via <code>apiFetch</code>.
        </div>
      )}

      {isLoading ? (
        <div className="page-card">
          <LoadingState
            title="Loading performance analytics…"
            message="Aggregating your quiz history and topic mastery."
          />
        </div>
      ) : error ? (
        <div className="page-card">
          <ErrorState
            title={error.title}
            code={error.code}
            message={error.message}
            onRetry={loadAnalytics ? fetchAnalytics : undefined}
            onDismiss={() => setError(null)}
          />
        </div>
      ) : !hasAnalyticsContent(analytics) ? (
        <div className="page-card">
          <EmptyState
            title="No analytics data available yet"
            description={
              backendReady
                ? 'Complete quizzes and study sessions to see your progress trends and topic mastery here.'
                : 'Performance metrics, progress charts, and weak-topic insights will appear here once the analytics endpoint is implemented.'
            }
            actionLabel={onNavigate ? 'Go to Quiz' : undefined}
            onAction={onNavigate ? () => onNavigate('quiz') : undefined}
          />
        </div>
      ) : (
        <div className="analytics-layout">
          <AnalyticsSummaryCards analytics={analytics} />

          <div className="analytics-two-col">
            <ProgressTrendChart progressOverTime={progressOverTime} />
            <WeakTopicsCard weakTopics={weakTopics} onNavigate={onNavigate} />
          </div>

          <TopicPerformanceTable topics={topics} />
        </div>
      )}
    </section>
  )
}
