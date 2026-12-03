import { useState, useEffect, useCallback } from 'react'
import QuizStart from '../components/QuizStart'
import QuizProgress from '../components/QuizProgress'
import QuizQuestion from '../components/QuizQuestion'
import QuizResult from '../components/QuizResult'
import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'

/**
 * Quiz workspace page supporting start screen, question-by-question flow, validation, and results.
 * Ready to connect to backend endpoints once defined in API_CONTRACT.md.
 */
export default function Quiz({
  quizzes: initialQuizzes = [],
  loadQuizzes,
  submitQuiz,
  initialActiveQuiz = null,
}) {
  const [quizzes, setQuizzes] = useState(initialQuizzes)
  const [selectedQuizId, setSelectedQuizId] = useState(
    initialQuizzes[0]?.id ?? initialQuizzes[0]?.quizId ?? ''
  )
  const [activeQuiz, setActiveQuiz] = useState(initialActiveQuiz)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [quizResult, setQuizResult] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(loadQuizzes))
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [questionError, setQuestionError] = useState(null)

  const fetchQuizzes = useCallback(async () => {
    if (!loadQuizzes) return
    setIsLoading(true)
    setError(null)
    try {
      const data = await loadQuizzes()
      const list = Array.isArray(data) ? data : data?.quizzes ?? []
      setQuizzes(list)
      if (list.length > 0) {
        setSelectedQuizId((prev) => prev || list[0].id || list[0].quizId || list[0].title)
      }
    } catch (err) {
      setError({
        title: 'Unable to load quizzes',
        code: err?.code,
        message: err?.message || 'Failed to fetch available quizzes from the server.',
      })
    } finally {
      setIsLoading(false)
    }
  }, [loadQuizzes])

  useEffect(() => {
    if (loadQuizzes) {
      fetchQuizzes()
    }
  }, [loadQuizzes, fetchQuizzes])

  const questions = activeQuiz?.questions ?? []
  const currentQuestion = questions[currentIndex]

  const getQuestionKey = (q, idx) => q?.id ?? idx

  const answeredCount = questions.filter((q, idx) => {
    const val = answers[getQuestionKey(q, idx)]
    return val !== undefined && val !== null && String(val).trim() !== ''
  }).length

  const handleStartQuiz = (quiz) => {
    setError(null)
    setQuestionError(null)

    if (!quiz) {
      setError({
        title: 'Backend endpoint not available',
        message:
          'Quizzes cannot be fetched or generated yet because no quiz endpoints are defined in API_CONTRACT.md.',
      })
      return
    }

    if (!Array.isArray(quiz.questions) || quiz.questions.length === 0) {
      setError({
        title: 'Quiz has no questions',
        message: 'The selected quiz does not contain any questions yet.',
      })
      return
    }

    setActiveQuiz(quiz)
    setCurrentIndex(0)
    setAnswers({})
    setQuizResult(null)
  }

  const handleAnswerChange = (value) => {
    if (!currentQuestion) return
    const key = getQuestionKey(currentQuestion, currentIndex)
    setAnswers((prev) => ({ ...prev, [key]: value }))
    setQuestionError(null)
  }

  const handleSubmitQuiz = async () => {
    setQuestionError(null)

    const unansweredNumbers = questions
      .map((q, idx) => {
        if (q.required === false) return null
        const val = answers[getQuestionKey(q, idx)]
        return val === undefined || val === null || String(val).trim() === '' ? idx + 1 : null
      })
      .filter(Boolean)

    if (unansweredNumbers.length > 0) {
      setQuestionError({
        title: 'Incomplete quiz',
        message: `Please answer all required questions before submitting (remaining: Question ${unansweredNumbers.join(', ')}).`,
      })
      return
    }

    if (!submitQuiz) {
      setQuestionError({
        title: 'Backend endpoint not available',
        message:
          'Quiz answers cannot be evaluated yet because no quiz submission endpoint is defined in API_CONTRACT.md.',
      })
      return
    }

    setIsSubmitting(true)
    try {
      const result = await submitQuiz({
        quizId: activeQuiz.id ?? activeQuiz.quizId,
        answers,
      })
      if (!result || typeof result !== 'object') {
        setQuestionError({
          title: 'Unexpected quiz result',
          message: 'The server returned an invalid quiz evaluation response.',
        })
        return
      }
      setQuizResult(result)
    } catch (err) {
      setQuestionError({
        title: 'Submission failed',
        code: err?.code,
        message: err?.message || 'Unable to submit quiz answers.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRetry = () => {
    setCurrentIndex(0)
    setAnswers({})
    setQuizResult(null)
    setQuestionError(null)
  }

  const handleBackToStart = () => {
    setActiveQuiz(null)
    setCurrentIndex(0)
    setAnswers({})
    setQuizResult(null)
    setQuestionError(null)
  }

  const backendReady = Boolean(loadQuizzes || submitQuiz)

  return (
    <section className="page-section" aria-labelledby="page-heading">
      <header className="page-header">
        <span className="page-badge">Workspace Module</span>
        <h2 id="page-heading" className="page-title">
          Quiz
        </h2>
        <p className="page-subtitle">
          Practise with multiple-choice, true/false, and short-answer questions generated from your materials.
        </p>
      </header>

      {!backendReady && (
        <div className="integration-banner" role="note">
          <strong>Backend integration pending:</strong> No quiz endpoints are defined in{' '}
          <code>API_CONTRACT.md</code> yet. Quiz navigation, input types, validation, and result
          views are ready to connect via <code>apiFetch</code>.
        </div>
      )}

      {isLoading ? (
        <div className="page-card">
          <LoadingState title="Loading quizzes…" message="Checking for available quizzes." />
        </div>
      ) : error ? (
        <div className="page-card">
          <ErrorState
            title={error.title}
            code={error.code}
            message={error.message}
            onRetry={loadQuizzes ? fetchQuizzes : undefined}
            onDismiss={() => setError(null)}
          />
        </div>
      ) : quizResult ? (
        <QuizResult
          result={quizResult}
          questions={questions}
          answers={answers}
          onRetry={handleRetry}
          onBackToStart={handleBackToStart}
        />
      ) : activeQuiz && currentQuestion ? (
        <>
          <div className="page-card">
            <div className="section-header-row">
              <div>
                <h3 className="section-heading">{activeQuiz.title || 'Practice Quiz'}</h3>
                {activeQuiz.topic && <p className="section-subtext">{activeQuiz.topic}</p>}
              </div>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleBackToStart}
                disabled={isSubmitting}
              >
                Exit Quiz
              </button>
            </div>
            <QuizProgress
              currentIndex={currentIndex}
              totalQuestions={questions.length}
              answeredCount={answeredCount}
            />
          </div>

          {isSubmitting ? (
            <div className="page-card">
              <LoadingState
                title="Submitting answers…"
                message="Evaluating your responses and preparing feedback."
              />
            </div>
          ) : (
            <QuizQuestion
              question={currentQuestion}
              questionIndex={currentIndex}
              answer={answers[getQuestionKey(currentQuestion, currentIndex)] ?? ''}
              onAnswerChange={handleAnswerChange}
              onPrevious={() => {
                setQuestionError(null)
                setCurrentIndex((i) => Math.max(0, i - 1))
              }}
              onNext={() => {
                setQuestionError(null)
                setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
              }}
              onSubmit={handleSubmitQuiz}
              canGoPrevious={currentIndex > 0}
              isLastQuestion={currentIndex === questions.length - 1}
              isSubmitting={isSubmitting}
              validationError={questionError}
              onDismissError={() => setQuestionError(null)}
            />
          )}
        </>
      ) : (
        <QuizStart
          quizzes={quizzes}
          selectedQuizId={selectedQuizId}
          onSelectQuiz={setSelectedQuizId}
          onStartQuiz={handleStartQuiz}
          backendReady={backendReady}
          isLoading={isLoading}
        />
      )}
    </section>
  )
}
