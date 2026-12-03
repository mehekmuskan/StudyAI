import EmptyState from './EmptyState'

/**
 * Quiz selection and start screen component.
 */
export default function QuizStart({
  quizzes = [],
  selectedQuizId = '',
  onSelectQuiz,
  onStartQuiz,
  backendReady = false,
  isLoading = false,
}) {
  const selectedQuiz = quizzes.find((q) => (q.id ?? q.quizId ?? q.title) === selectedQuizId)

  const handleStart = () => {
    if (selectedQuiz) {
      onStartQuiz?.(selectedQuiz)
    } else {
      onStartQuiz?.(null)
    }
  }

  return (
    <div className="page-card quiz-start">
      <div className="section-header-row">
        <div>
          <h3 className="section-heading">Available Quizzes</h3>
          <p className="section-subtext">
            Choose a quiz prepared from your study materials to test your understanding.
          </p>
        </div>
        {!backendReady && (
          <span className="status-tag status-tag--pending">Awaiting Backend Endpoint</span>
        )}
      </div>

      {quizzes.length === 0 ? (
        <EmptyState
          title="No quizzes available yet"
          description={
            backendReady
              ? 'No quizzes have been generated yet. Generate one from your study materials once available.'
              : 'Quizzes fetched from the backend will appear here once quiz endpoints are added to API_CONTRACT.md.'
          }
          actionLabel={!backendReady ? 'Check Quiz Integration' : undefined}
          onAction={!backendReady ? handleStart : undefined}
        />
      ) : (
        <>
          <div className="materials-grid" role="radiogroup" aria-label="Available quizzes">
            {quizzes.map((quiz) => {
              const id = quiz.id ?? quiz.quizId ?? quiz.title
              const isSelected = id === selectedQuizId
              const questionCount = quiz.questionCount ?? quiz.questions?.length

              return (
                <article
                  key={id}
                  className={`material-card${isSelected ? ' material-card--selected' : ''}`}
                >
                  <div className="material-card-top">
                    <div className="material-card-heading">
                      <h4 className="material-card-title">{quiz.title || 'Untitled Quiz'}</h4>
                      {quiz.topic && <span className="meta-pill">{quiz.topic}</span>}
                    </div>
                    {quiz.difficulty && (
                      <span className="meta-badge">{String(quiz.difficulty).toUpperCase()}</span>
                    )}
                  </div>

                  {quiz.description && <p className="material-card-preview">{quiz.description}</p>}

                  {(questionCount != null || quiz.timeLimit) && (
                    <dl className="material-meta">
                      {questionCount != null && (
                        <div className="material-meta-item">
                          <dt>Questions</dt>
                          <dd>{questionCount}</dd>
                        </div>
                      )}
                      {quiz.timeLimit && (
                        <div className="material-meta-item">
                          <dt>Time Limit</dt>
                          <dd>{quiz.timeLimit}</dd>
                        </div>
                      )}
                    </dl>
                  )}

                  <div className="material-card-actions">
                    <button
                      type="button"
                      className={`btn ${isSelected ? 'btn--primary' : 'btn--secondary'}`}
                      aria-pressed={isSelected}
                      onClick={() => onSelectQuiz?.(id)}
                      disabled={isLoading}
                    >
                      {isSelected ? 'Selected' : 'Select Quiz'}
                    </button>
                  </div>
                </article>
              )
            })}
          </div>

          <div className="quiz-start-footer">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleStart}
              disabled={!selectedQuiz || isLoading}
            >
              Start Quiz
            </button>
          </div>
        </>
      )}
    </div>
  )
}
