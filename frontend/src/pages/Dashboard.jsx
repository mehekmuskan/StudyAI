import { useState } from 'react'
import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'

/**
 * Student home workspace overview showing live backend health, account auth, and module navigation.
 */
export default function Dashboard({
  navItems = [],
  onNavigate,
  apiStatus = 'checking…',
  healthData = null,
  healthError = null,
  onRetryHealth,
  currentUser = null,
  onLogin,
  onRegister,
  onLogout,
}) {
  const [authMode, setAuthMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState(null)

  const featurePages = navItems.filter((item) => item.id !== 'dashboard')
  const isChecking = apiStatus === 'checking…'
  const isHealthy = healthData?.status === 'ok'

  const handleAuthSubmit = async (event) => {
    event.preventDefault()
    setAuthError(null)
    setAuthLoading(true)
    try {
      if (authMode === 'register' && onRegister) {
        await onRegister({ name, email, password })
      } else if (onLogin) {
        await onLogin({ email, password })
      }
      setPassword('')
    } catch (err) {
      setAuthError({
        title: authMode === 'register' ? 'Registration failed' : 'Sign-in failed',
        code: err?.code,
        message: err?.message || 'Authentication request failed.',
      })
    } finally {
      setAuthLoading(false)
    }
  }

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

      {(onLogin || onRegister) && (
        <div className="page-card">
          <div className="section-header-row">
            <div>
              <h3 className="section-heading">Account &amp; Data Isolation</h3>
              <p className="section-subtext">
                {currentUser
                  ? `Signed in as ${currentUser.name} (${currentUser.email}). Your study data is scoped to your account.`
                  : 'Sign in or register to isolate your materials, quizzes, schedules, and analytics per account.'}
              </p>
            </div>
            {currentUser && onLogout && (
              <button type="button" className="btn btn--ghost" onClick={onLogout}>
                Sign Out
              </button>
            )}
          </div>

          {!currentUser && (
            <>
              <div className="tabs-bar" style={{ marginBottom: '1rem' }}>
                <button
                  type="button"
                  className={`tab-btn${authMode === 'login' ? ' tab-btn--active' : ''}`}
                  onClick={() => {
                    setAuthMode('login')
                    setAuthError(null)
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  className={`tab-btn${authMode === 'register' ? ' tab-btn--active' : ''}`}
                  onClick={() => {
                    setAuthMode('register')
                    setAuthError(null)
                  }}
                >
                  Register
                </button>
              </div>

              {authError && (
                <ErrorState
                  title={authError.title}
                  code={authError.code}
                  message={authError.message}
                  onDismiss={() => setAuthError(null)}
                />
              )}

              <form className="upload-form" onSubmit={handleAuthSubmit} noValidate>
                <div className="form-grid">
                  {authMode === 'register' && (
                    <div className="form-field">
                      <label htmlFor="auth-name" className="form-label">
                        Full Name
                      </label>
                      <input
                        id="auth-name"
                        type="text"
                        className="form-input"
                        placeholder="e.g. Ananya Sharma"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        disabled={authLoading}
                      />
                    </div>
                  )}
                  <div className="form-field">
                    <label htmlFor="auth-email" className="form-label">
                      Email
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      className="form-input"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={authLoading}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="auth-password" className="form-label">
                      Password
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      className="form-input"
                      placeholder={authMode === 'register' ? 'Minimum 6 characters' : 'Password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={authLoading}
                    />
                  </div>
                </div>
                <div className="upload-form-footer">
                  <button type="submit" className="btn btn--primary" disabled={authLoading}>
                    {authLoading
                      ? 'Please wait…'
                      : authMode === 'register'
                        ? 'Create Account'
                        : 'Sign In'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      )}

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
