import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'

/**
 * Student home workspace overview showing live backend health and module navigation.
 */
export default function Dashboard({
  navItems = [],
  onNavigate,
  apiStatus = 'checking…',
  healthData = null,
  healthError = null,
  onRetryHealth,
}) {
  const featurePages = navItems.filter((item) => item.id !== 'dashboard')
  const isChecking = apiStatus === 'checking…'
  const isHealthy = healthData?.status === 'ok'

  return (
    <section className="page-section" aria-labelledby="page-heading">
      <header className="page-header">
        <span className="page-badge">Workspace Module</span>
        <h2 id="page-heading" className="page-title">
          Dashboard
        </h2>
        <p className="page-subtitle">
          Your personalised learning workspace overview and live service status.
        </p>
      </header>

      <div className="page-card">
        <div className="section-header-row">
          <div>
            <h3 className="section-heading">Backend Connection</h3>
            <p className="section-subtext">
              Live status from <code>GET /api/health</code> via the Vite <code>/api</code> proxy.
            </p>
          </div>
          {onRetryHealth && (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={onRetryHealth}
              disabled={isChecking}
            >
              {isChecking ? 'Verifying…' : 'Refresh Status'}
            </button>
          )}
        </div>

        {isChecking ? (
          <LoadingState
            title="Verifying API status…"
            message="Contacting /api/health."
          />
        ) : healthError ? (
          <ErrorState
            title="API connection issue"
            message={healthError}
            onRetry={onRetryHealth}
          />
        ) : (
          <div className="health-summary-grid">
            <div className="health-stat">
              <span className="kpi-label">Connection</span>
              <span className="health-stat-value">
                {isHealthy ? 'Online' : 'Degraded'}
              </span>
            </div>
            {healthData?.service && (
              <div className="health-stat">
                <span className="kpi-label">Service</span>
                <span className="health-stat-value">{healthData.service}</span>
              </div>
            )}
            {healthData?.status && (
              <div className="health-stat">
                <span className="kpi-label">Health State</span>
                <span className="health-stat-value">{healthData.status}</span>
              </div>
            )}
            {healthData?.storage && (
              <div className="health-stat">
                <span className="kpi-label">Storage Mode</span>
                <span className="health-stat-value">{healthData.storage}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {featurePages.length > 0 && (
        <div className="quick-nav-section">
          <h3 className="quick-nav-heading">Explore Modules</h3>
          <div className="quick-nav-grid">
            {featurePages.map((item) => (
              <button
                key={item.id}
                type="button"
                className="quick-nav-card"
                onClick={() => onNavigate?.(item.id)}
              >
                <span className="quick-nav-title">{item.label}</span>
                <span className="quick-nav-desc">{item.description}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
