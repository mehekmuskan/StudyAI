import ErrorState from './ErrorState'

const QUESTION_TYPE_LABELS = {
  mcq: 'Multiple Choice',
  multiple_choice: 'Multiple Choice',
  true_false: 'True / False',
  boolean: 'True / False',
  short_answer: 'Short Answer',
  text: 'Short Answer',
}

function resolveQuestionType(question) {
  const rawType = String(question?.type || '').toLowerCase()
  if (rawType in QUESTION_TYPE_LABELS) return rawType
  if (Array.isArray(question?.options) && question.options.length > 0) return 'mcq'
  return 'short_answer'
}

function getChoiceOptions(question, type) {
  if (Array.isArray(question?.options) && question.options.length > 0) {
    return question.options.map((opt, idx) =>
      typeof opt === 'string'
        ? { value: opt, label: opt }
        : {
            value: String(opt.value ?? opt.id ?? opt.label ?? opt.text ?? idx),
            label: opt.label ?? opt.text ?? opt.value ?? String(idx + 1),
          }
    )
  }
  if (type === 'true_false' || type === 'boolean') {
    return [
      { value: 'true', label: 'True' },
      { value: 'false', label: 'False' },
    ]
  }
  return []
}

/**
 * Renders an individual quiz question (MCQ, True/False, or Short Answer) and navigation controls.
 */
export default function QuizQuestion({
  question,
  questionIndex,
  answer = '',
  onAnswerChange,
  onPrevious,
  onNext,
  onSubmit,
  canGoPrevious = false,
  isLastQuestion = false,
  isSubmitting = false,
  validationError = null,
  onDismissError,
}) {
  const type = resolveQuestionType(question)
  const typeLabel = QUESTION_TYPE_LABELS[type] ?? 'Question'
  const options = getChoiceOptions(question, type)
  const promptText = question.prompt || question.question || question.text || ''
  const inputName = `quiz-question-${question.id ?? questionIndex}`

  return (
    <div className="page-card quiz-question-card">
      <div className="quiz-question-meta">
        <span className="meta-badge">{typeLabel}</span>
        {question.topic && <span className="meta-pill">{question.topic}</span>}
      </div>

      <h3 className="quiz-question-prompt">{promptText}</h3>

      {validationError && (
        <ErrorState
          title={validationError.title}
          code={validationError.code}
          message={validationError.message}
          onDismiss={onDismissError}
        />
      )}

      {type === 'short_answer' || type === 'text' ? (
        <div className="form-field">
          <label htmlFor={`${inputName}-input`} className="form-label">
            Your Answer
          </label>
          <textarea
            id={`${inputName}-input`}
            rows={4}
            className="form-textarea"
            placeholder="Write your answer here…"
            value={answer}
            onChange={(e) => onAnswerChange?.(e.target.value)}
            disabled={isSubmitting}
          />
        </div>
      ) : (
        <fieldset className="quiz-options" disabled={isSubmitting}>
          <legend className="sr-only">{promptText}</legend>
          {options.map((opt) => {
            const checked = String(answer) === opt.value
            return (
              <label
                key={opt.value}
                className={`quiz-option${checked ? ' quiz-option--selected' : ''}`}
              >
                <input
                  type="radio"
                  name={inputName}
                  value={opt.value}
                  checked={checked}
                  onChange={() => onAnswerChange?.(opt.value)}
                />
                <span>{opt.label}</span>
              </label>
            )
          })}
        </fieldset>
      )}

      <div className="quiz-nav-actions">
        <button
          type="button"
          className="btn btn--ghost"
          onClick={onPrevious}
          disabled={!canGoPrevious || isSubmitting}
        >
          Previous
        </button>

        {isLastQuestion ? (
          <button
            type="button"
            className="btn btn--primary"
            onClick={onSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? 'Submitting…' : 'Submit Quiz'}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            onClick={onNext}
            disabled={isSubmitting}
          >
            Next
          </button>
        )}
      </div>
    </div>
  )
}
