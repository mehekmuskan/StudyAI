import { useState } from 'react'
import ErrorState from './ErrorState'

/**
 * Form for entering exam date and optional study preferences to request an adaptive schedule.
 */
export default function ScheduleForm({
  onGenerate,
  isGenerating = false,
  backendReady = false,
  initialExamDate = '',
  initialDailyHours = '',
  initialGoal = '',
}) {
  const [examDate, setExamDate] = useState(initialExamDate)
  const [dailyHours, setDailyHours] = useState(initialDailyHours)
  const [studyGoal, setStudyGoal] = useState(initialGoal)
  const [formError, setFormError] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError(null)

    if (!examDate) {
      setFormError({
        title: 'Exam date required',
        message: 'Please choose your target exam date before generating a study schedule.',
      })
      return
    }

    if (dailyHours !== '') {
      const parsedHours = Number(dailyHours)
      if (Number.isNaN(parsedHours) || parsedHours <= 0 || parsedHours > 16) {
        setFormError({
          title: 'Invalid study hours',
          message: 'Daily study hours must be between 0.5 and 16.',
        })
        return
      }
    }

    if (!onGenerate) {
      setFormError({
        title: 'Backend endpoint not available',
        message:
          'Adaptive schedule generation cannot run yet because no schedule endpoint is defined in API_CONTRACT.md.',
      })
      return
    }

    try {
      await onGenerate({
        examDate,
        dailyHours: dailyHours === '' ? undefined : Number(dailyHours),
        preferences: studyGoal.trim() || undefined,
      })
    } catch (err) {
      setFormError({
        title: 'Unable to generate schedule',
        code: err?.code,
        message: err?.message || 'Failed to generate your study schedule.',
      })
    }
  }

  return (
    <form className="upload-form" onSubmit={handleSubmit} noValidate>
      <div className="upload-form-header">
        <div>
          <h3 className="section-heading">Plan Your Revision</h3>
          <p className="section-subtext">
            Enter your target exam date and optional study preferences to build a personalised plan.
          </p>
        </div>
        {!backendReady && (
          <span className="status-tag status-tag--pending">Awaiting Backend Endpoint</span>
        )}
      </div>

      {formError && (
        <ErrorState
          title={formError.title}
          code={formError.code}
          message={formError.message}
          onDismiss={() => setFormError(null)}
        />
      )}

      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="schedule-exam-date" className="form-label">
            Exam Date
          </label>
          <input
            id="schedule-exam-date"
            type="date"
            className="form-input"
            value={examDate}
            onChange={(e) => setExamDate(e.target.value)}
            disabled={isGenerating}
          />
        </div>

        <div className="form-field">
          <label htmlFor="schedule-daily-hours" className="form-label">
            Daily Study Hours <span className="form-optional">(optional)</span>
          </label>
          <input
            id="schedule-daily-hours"
            type="number"
            min="0.5"
            max="16"
            step="0.5"
            className="form-input"
            placeholder="e.g. 2.5"
            value={dailyHours}
            onChange={(e) => setDailyHours(e.target.value)}
            disabled={isGenerating}
          />
        </div>
      </div>

      <div className="form-field">
        <label htmlFor="schedule-goal" className="form-label">
          Study Preferences / Focus <span className="form-optional">(optional)</span>
        </label>
        <input
          id="schedule-goal"
          type="text"
          className="form-input"
          placeholder="e.g. Prioritise weak topics and practice quizzes"
          value={studyGoal}
          onChange={(e) => setStudyGoal(e.target.value)}
          disabled={isGenerating}
        />
      </div>

      <div className="upload-form-footer">
        <button type="submit" className="btn btn--primary" disabled={isGenerating}>
          {isGenerating ? 'Generating Schedule…' : 'Generate Adaptive Schedule'}
        </button>
      </div>
    </form>
  )
}
