import StudyTask from './StudyTask'

function formatScheduleDate(value) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

/**
 * Displays one day in the adaptive study schedule along with its tasks.
 */
export default function ScheduleDay({ day, dayIndex, onToggleTask, updatingTaskId = null }) {
  const tasks = day.tasks ?? []
  const completedCount = tasks.filter((t) => t.completed || t.status === 'completed').length
  const formattedDate = formatScheduleDate(day.date)
  const heading = day.label || formattedDate || `Day ${dayIndex + 1}`
  const hasUpcoming = tasks.some((t) => !t.completed && t.status !== 'completed')

  return (
    <article className="schedule-day-card">
      <header className="schedule-day-header">
        <div>
          <h4 className="schedule-day-title">{heading}</h4>
          {formattedDate && day.label && <p className="section-subtext">{formattedDate}</p>}
        </div>
        <div className="schedule-day-badges">
          {hasUpcoming && <span className="meta-pill">Upcoming</span>}
          <span className="meta-badge">
            {completedCount} / {tasks.length} done
          </span>
        </div>
      </header>

      {tasks.length === 0 ? (
        <p className="section-subtext">No study tasks scheduled for this day.</p>
      ) : (
        <ul className="study-task-list">
          {tasks.map((task, idx) => {
            const taskId = task.id ?? `${dayIndex}-${idx}-${task.title ?? task.topic}`
            return (
              <StudyTask
                key={taskId}
                task={task}
                onToggleComplete={onToggleTask ? (t) => onToggleTask(t, day) : undefined}
                isUpdating={updatingTaskId != null && updatingTaskId === task.id}
              />
            )
          })}
        </ul>
      )}
    </article>
  )
}
