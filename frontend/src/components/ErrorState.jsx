/**
 * Reusable error state banner for failed API requests or validation issues.
 */
export default function ErrorState({
  title = 'Something went wrong',
  message,
  code,
  onRetry,
  onDismiss,
}) {
  return (
    <div className="state-box state-box--error" role="alert">
      <div className="state-box-content">
        <p className="state-title">
          {title}
          {code ? <span className="error-code"> ({code})</span> : null}
        </p>
        {message && <p className="state-message">{message}</p>}
      </div>
      {(onRetry || onDismiss) && (
        <div className="state-actions">
          {onRetry && (
            <button type="button" className="btn btn--secondary" onClick={onRetry}>
              Try Again
            </button>
          )}
          {onDismiss && (
            <button type="button" className="btn btn--ghost" onClick={onDismiss}>
              Dismiss
            </button>
          )}
        </div>
      )}
    </div>
  )
}
