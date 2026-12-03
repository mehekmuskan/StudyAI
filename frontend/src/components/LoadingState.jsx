/**
 * Reusable accessible loading indicator for async module states.
 */
export default function LoadingState({
  title = 'Loading…',
  message = 'Please wait while we fetch your study content.',
}) {
  return (
    <div className="state-box state-box--loading" role="status" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <div className="state-box-content">
        <p className="state-title">{title}</p>
        {message && <p className="state-message">{message}</p>}
      </div>
    </div>
  )
}
