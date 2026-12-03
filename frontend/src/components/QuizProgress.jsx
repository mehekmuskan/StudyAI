/**
 * Displays current quiz question position and overall progress bar.
 */
export default function QuizProgress({ currentIndex, totalQuestions, answeredCount }) {
  const safeTotal = Math.max(totalQuestions, 1)
  const currentNumber = Math.min(currentIndex + 1, safeTotal)
  const percent = Math.round((currentNumber / safeTotal) * 100)

  return (
    <div className="quiz-progress">
      <div className="quiz-progress-header">
        <span className="quiz-progress-label">
          Question {currentNumber} of {totalQuestions}
        </span>
        <span className="quiz-progress-answered">
          Answered: {answeredCount} / {totalQuestions}
        </span>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label="Quiz progress"
        aria-valuemin={0}
        aria-valuemax={totalQuestions}
        aria-valuenow={currentNumber}
      >
        <div className="progress-fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  )
}
