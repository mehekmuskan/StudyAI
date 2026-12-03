/**
 * Reusable empty state component when no items or generated outputs exist yet.
 */
export default function EmptyState({ title, description, actionLabel, onAction }) {
  return (
    <div className="state-box state-box--empty">
      <div className="state-box-content">
        <p className="state-title">{title}</p>
        {description && <p className="state-message">{description}</p>}
      </div>
      {actionLabel && onAction && (
        <button type="button" className="btn btn--secondary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  )
}
