/**
 * Displays backend-returned quiz results, score summary, and per-question feedback.
 */
export default function QuizResult({ result, questions = [], answers = {}, onRetry, onBackToStart }) {
  const itemResults = result?.results || result?.evaluations || result?.items || []
  const score = result?.score
  const total = result?.total ?? (questions.length > 0 ? questions.length : undefined)
  const percentage =
    result?.percentage ??
    (typeof score === 'number' && typeof total === 'number' && total > 0
      ? Math.round((score / total) * 100)
      : undefined)

  return (
    <div className="page-card quiz-result-card">
      <div className="quiz-result-header">
        <div>
          <span className="page-badge">Quiz Completed</span>
          <h3 className="section-heading">Results Summary</h3>
          {result?.feedback && <p className="section-subtext">{result.feedback}</p>}
        </div>

        {typeof score === 'number' && (
          <div className="quiz-score-box" aria-label="Quiz score">
            <span className="quiz-score-value">
              {score}
              {typeof total === 'number' ? ` / ${total}` : ''}
            </span>
            {typeof percentage === 'number' && (
              <span className="quiz-score-percent">{percentage}%</span>
            )}
          </div>
        )}
      </div>

      {itemResults.length > 0 && (
        <div className="quiz-breakdown">
          <h4 className="planned-heading">Question Feedback</h4>
          <ul className="quiz-breakdown-list">
            {itemResults.map((item, idx) => {
              const q = questions.find((x) => x.id && x.id === item.questionId) ?? questions[idx]
              const qId = item.questionId ?? q?.id ?? idx
              const prompt = item.prompt || q?.prompt || q?.question || `Question ${idx + 1}`
              const userAnswer = item.userAnswer ?? item.answer ?? answers[qId]
              const isCorrect = item.correct ?? item.isCorrect

              return (
                <li
                  key={qId}
                  className={`quiz-breakdown-item${
                    isCorrect === true
                      ? ' quiz-breakdown-item--correct'
                      : isCorrect === false
                        ? ' quiz-breakdown-item--incorrect'
                        : ''
                  }`}
                >
                  <div className="quiz-breakdown-top">
                    <span className="quiz-breakdown-prompt">{prompt}</span>
                    {typeof isCorrect === 'boolean' && (
                      <span
                        className={`result-badge ${
                          isCorrect ? 'result-badge--correct' : 'result-badge--incorrect'
                        }`}
                      >
                        {isCorrect ? 'Correct' : 'Incorrect'}
                      </span>
                    )}
                  </div>

                  {userAnswer != null && String(userAnswer) !== '' && (
                    <p className="quiz-breakdown-detail">
                      <strong>Your answer:</strong> {String(userAnswer)}
                    </p>
                  )}

                  {item.correctAnswer != null && (
                    <p className="quiz-breakdown-detail">
                      <strong>Expected answer:</strong> {String(item.correctAnswer)}
                    </p>
                  )}

                  {item.explanation && (
                    <p className="quiz-breakdown-explanation">{item.explanation}</p>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}

      <div className="quiz-result-actions">
        {onRetry && (
          <button type="button" className="btn btn--primary" onClick={onRetry}>
            Retry Quiz
          </button>
        )}
        {onBackToStart && (
          <button type="button" className="btn btn--secondary" onClick={onBackToStart}>
            Back to Quizzes
          </button>
        )}
      </div>
    </div>
  )
}
