/**
 * Displays a single daily study task with topic metadata and completion status.
 */
export default function StudyTask({ task, onToggleComplete, isUpdating = false }) {
  const isCompleted = Boolean(task.completed || task.status === 'completed')
  const title = task.title || task.topic || 'Study Task'
  const duration = task.duration ?? (task.durationMinutes ? `${task.durationMinutes} min` : null)

  return (
    <li className={`study-task${isCompleted ? ' study-task--completed' : ''}`}>
      <div className="study-task-main">
        <div className="study-task-header">
          <span className="study-task-title">{title}</span>
          <span
            className={`task-status-badge ${
              isCompleted ? 'task-status-badge--done' : 'task-status-badge--upcoming'
            }`}
          >
            {isCompleted ? 'Completed' : 'Upcoming'}
          </span>
        </div>

        {(task.subject || task.topic || duration || task.priority) && (
          <div className="study-task-meta">
            {task.subject && <span className="meta-pill">{task.subject}</span>}
            {task.topic && task.topic !== title && <span className="meta-pill">{task.topic}</span>}
            {duration && <span className="meta-badge">{duration}</span>}
            {task.priority && (
              <span className="meta-badge">{String(task.priority).toUpperCase()}</span>
            )}
          </div>
        )}

        {(task.description || task.notes) && (
          <p className="study-task-notes">{task.description || task.notes}</p>
        )}
      </div>

      {onToggleComplete && (
        <button
          type="button"
          className={`btn ${isCompleted ? 'btn--ghost' : 'btn--secondary'}`}
          aria-pressed={isCompleted}
          onClick={() => onToggleComplete(task)}
          disabled={isUpdating}
        >
          {isCompleted ? 'Mark Upcoming' : 'Mark Completed'}
        </button>
      )}
    </li>
  )
}
