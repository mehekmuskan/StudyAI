import { useState, useEffect, useCallback, useMemo } from 'react'
import ScheduleForm from '../components/ScheduleForm'
import ScheduleDay from '../components/ScheduleDay'
import LoadingState from '../components/LoadingState'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'
import { createDemoSchedule } from '../utils/demoSchedule'

function normalizeDays(schedule) {
  if (!schedule) return []
  if (Array.isArray(schedule)) return schedule
  return schedule.days ?? schedule.schedule ?? []
}

/**
 * Adaptive Schedule workspace page: exam date input, day-by-day study plan, and task progress.
 * Ready to connect to backend endpoints once defined in API_CONTRACT.md.
 */
export default function AdaptiveSchedule({
  loadSchedule,
  generateSchedule,
  toggleTaskStatus,
  onAdaptSchedule,
  initialSchedule = null,
  materials = [],
  onScheduleChange,
}) {
  const [schedule, setSchedule] = useState(initialSchedule)
  const [isLoading, setIsLoading] = useState(Boolean(loadSchedule))
  const [isGenerating, setIsGenerating] = useState(false)
  const [updatingTaskId, setUpdatingTaskId] = useState(null)
  const [error, setError] = useState(null)

  const fetchSchedule = useCallback(async () => {
    if (!loadSchedule) return
    setIsLoading(true)
    setError(null)
    try {
      const data = await loadSchedule()
      setSchedule(data)
    } catch (err) {
      setError({
        title: 'Unable to load study schedule',
        code: err?.code,
        message: err?.message || 'Failed to load schedule from the server.',
      })
    } finally {
      setIsLoading(false)
    }
  }, [loadSchedule])

  useEffect(() => {
    if (loadSchedule) {
      fetchSchedule()
    }
  }, [loadSchedule, fetchSchedule])

  const handleGenerate = async (params) => {
    setIsGenerating(true)
    setError(null)
    try {
      const created = generateSchedule
        ? await generateSchedule(params)
        : createDemoSchedule({ ...params, materials })
      setSchedule(created)
      onScheduleChange?.(created)
    } catch (err) {
      setError({
        title: 'Unable to generate study schedule',
        message: err?.message || 'Failed to generate your study schedule.',
      })
      throw err
    } finally {
      setIsGenerating(false)
    }
  }

  const handleToggleTask = async (task) => {
    const nextCompleted = !(task.completed || task.status === 'completed')
    setUpdatingTaskId(task.id ?? null)
    setError(null)

    try {
      let nextSchedule

      if (toggleTaskStatus) {
        const updated = await toggleTaskStatus(task, nextCompleted)
        if (updated && (updated.days || Array.isArray(updated))) {
          nextSchedule = updated
        }
      }

      if (!nextSchedule) {
        const currentDays = normalizeDays(schedule)
        const nextDays = currentDays.map((day) => ({
          ...day,
          tasks: (day.tasks ?? []).map((t) =>
            t.id === task.id
              ? {
                  ...t,
                  completed: nextCompleted,
                  status: nextCompleted ? 'completed' : 'upcoming',
                }
              : t
          ),
        }))
        nextSchedule = Array.isArray(schedule)
          ? nextDays
          : { ...schedule, days: nextDays }
      }

      setSchedule(nextSchedule)
      onScheduleChange?.(nextSchedule)
    } catch (err) {
      setError({
        title: 'Unable to update task',
        code: err?.code,
        message: err?.message || 'Failed to update study task status.',
      })
    } finally {
      setUpdatingTaskId(null)
    }
  }

  const handleAdapt = async () => {
    const scheduleId = schedule?.scheduleId ?? schedule?.schedule_id ?? schedule?.id
    if (!onAdaptSchedule || !scheduleId) return
    setIsGenerating(true)
    setError(null)
    try {
      const adapted = await onAdaptSchedule(scheduleId)
      if (adapted) {
        setSchedule(adapted)
        onScheduleChange?.(adapted)
      }
    } catch (err) {
      setError({
        title: 'Unable to adapt schedule',
        code: err?.code,
        message: err?.message || 'Failed to adapt your study schedule.',
      })
    } finally {
      setIsGenerating(false)
    }
  }

  const days = useMemo(() => normalizeDays(schedule), [schedule])

  const progressStats = useMemo(() => {
    const allTasks = days.flatMap((d) => d.tasks ?? [])
    const total = allTasks.length
    const completed = allTasks.filter((t) => t.completed || t.status === 'completed').length
    const upcomingTask = allTasks.find((t) => !t.completed && t.status !== 'completed') ?? null
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0
    return { total, completed, upcomingTask, percent }
  }, [days])

  const backendReady = Boolean(loadSchedule || generateSchedule)
  const demoMode = !loadSchedule && !generateSchedule

  return (
    <section className="page-section" aria-labelledby="page-heading">
      <header className="page-header">
        <span className="page-badge">Workspace Module</span>
        <h2 id="page-heading" className="page-title">
          Adaptive Schedule
        </h2>
        <p className="page-subtitle">
          Build a personalised day-by-day study plan tailored to your exam date and topic progress.
        </p>
      </header>

      {demoMode && (
        <div className="integration-banner" role="note">
          <strong>Demo mode:</strong> Your study schedule is generated locally.
          Schedule persistence and AI-based adaptation will be added during backend integration.
        </div>
      )}

      <div className="page-card">
        <ScheduleForm
          onGenerate={handleGenerate}
          isGenerating={isGenerating}
          backendReady={true}
        />
      </div>

      {isLoading || isGenerating ? (
        <div className="page-card">
          <LoadingState
            title={isGenerating ? 'Generating adaptive schedule...' : 'Loading study schedule...'}
            message="Organising your upcoming revision sessions."
          />
        </div>
      ) : error ? (
        <div className="page-card">
          <ErrorState
            title={error.title}
            code={error.code}
            message={error.message}
            onRetry={loadSchedule ? fetchSchedule : undefined}
            onDismiss={() => setError(null)}
          />
        </div>
      ) : days.length === 0 ? (
        <div className="page-card">
          <EmptyState
            title="No study schedule yet"
            description={
              backendReady
                ? 'Enter your exam date above to generate a personalised day-by-day revision schedule.'
                : 'Your day-by-day study schedule and upcoming tasks will appear here once the schedule API endpoint is implemented.'
            }
          />
        </div>
      ) : (
        <>
          <div className="page-card schedule-summary-card">
            <div className="section-header-row">
              <div>
                <h3 className="section-heading">Schedule Progress</h3>
                {schedule?.examDate && (
                  <p className="section-subtext">Target exam date: {schedule.examDate}</p>
                )}
              </div>
              <span className="meta-pill">
                {progressStats.completed} / {progressStats.total} tasks completed ({progressStats.percent}%)
              </span>
              {onAdaptSchedule && (schedule?.scheduleId || schedule?.schedule_id) && (
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={handleAdapt}
                  disabled={isGenerating}
                >
                  Adapt to Weak Topics
                </button>
              )}
            </div>

            <div
              className="progress-track"
              role="progressbar"
              aria-label="Schedule completion"
              aria-valuemin={0}
              aria-valuemax={Math.max(progressStats.total, 1)}
              aria-valuenow={progressStats.completed}
            >
              <div className="progress-fill" style={{ width: `${progressStats.percent}%` }} />
            </div>

            {progressStats.upcomingTask && (
              <p className="upcoming-highlight">
                <strong>Next upcoming task:</strong>{' '}
                {progressStats.upcomingTask.title || progressStats.upcomingTask.topic}
              </p>
            )}
          </div>

          <div className="schedule-days-grid">
            {days.map((day, index) => (
              <ScheduleDay
                key={day.id ?? day.date ?? index}
                day={day}
                dayIndex={index}
                onToggleTask={handleToggleTask}
                updatingTaskId={updatingTaskId}
              />
            ))}
          </div>
        </>
      )}
    </section>
  )
}
