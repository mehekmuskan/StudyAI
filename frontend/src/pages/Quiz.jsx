import { useState, useEffect, useCallback, useMemo } from 'react'
import QuizStart from '../components/QuizStart'
import QuizProgress from '../components/QuizProgress'
import QuizQuestion from '../components/QuizQuestion'
import QuizResult from '../components/QuizResult'
import LoadingState from '../components/LoadingState'
import ErrorState from '../components/ErrorState'


// Creates simple local practice questions from readable study material.
// This is demo generation, not an AI-generated quiz.
function generateDemoQuizzes(materials = []) {
  return materials.flatMap((material) => {
    const sourceText =
      material.content ||
      material.extractedText ||
      material.extracted_text ||
      material.text ||
      material.excerpt ||
      ''

    const sentences = [...new Set(
      String(sourceText)
        .replace(/\s+/g, ' ')
        .split(/(?<=[.!?])\s+/)
        .map((sentence) => sentence.trim())
        .filter((sentence) => sentence.length >= 25 && sentence.length <= 220)
    )]

    if (sentences.length < 4) return []

    const distractors = [
      'The Moon is made entirely of cheese.',
      'A triangle has four sides.',
      'The Sun revolves around the Earth.',
    ]

    const questions = sentences.slice(0, 5).map((correct, index) => ({
      id: `demo-question-${index + 1}`,
      type: 'mcq',
      prompt: 'Which statement is supported by your study material?',
      options: [correct, ...distractors],
      correctAnswer: correct,
      explanation: `Your study material states: ${correct}`,
    }))

    return [{
      id: `demo-quiz-${material.id || material.title}`,
      title: `${material.title || 'Study Material'} - Practice Quiz`,
      topic: material.subject || 'General Revision',
      difficulty: 'medium',
      description: 'Practice questions created locally from your uploaded notes.',
      questions,
      isDemo: true,
    }]
  })
}

/**
 * Quiz workspace page supporting start screen, question-by-question flow, validation, and results.
 * Ready to connect to backend endpoints once defined in API_CONTRACT.md.
 */
export default function Quiz({
  quizzes: initialQuizzes = [],
  loadQuizzes,
  generateAiQuiz,
  submitQuiz,
  initialActiveQuiz = null,
  materials = [],
  onQuizComplete,
}) {
  const [quizzes, setQuizzes] = useState(initialQuizzes)
  const [generatedQuizzes, setGeneratedQuizzes] = useState([])
  const [selectedQuizId, setSelectedQuizId] = useState(
    initialQuizzes[0]?.id ?? initialQuizzes[0]?.quizId ?? ''
  )
  const [activeQuiz, setActiveQuiz] = useState(initialActiveQuiz)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [answers, setAnswers] = useState({})
  const [quizResult, setQuizResult] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(loadQuizzes))
  const [isGenerating, setIsGenerating] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [generateError, setGenerateError] = useState(null)
  const [questionError, setQuestionError] = useState(null)
  const [selectedMaterialId, setSelectedMaterialId] = useState('')
  const [materialText, setMaterialText] = useState('')
  const [questionType, setQuestionType] = useState('mcq')
  const [numQuestions, setNumQuestions] = useState(3)
  const demoQuizzes = useMemo(
    () => generateDemoQuizzes(materials),
    [materials]
  )

  const availableQuizzes = useMemo(() => {
    const base = loadQuizzes || initialQuizzes.length > 0 ? quizzes : demoQuizzes
    return [...generatedQuizzes, ...base]
  }, [loadQuizzes, initialQuizzes.length, quizzes, demoQuizzes, generatedQuizzes])

  useEffect(() => {
    if (availableQuizzes.length > 0) {
      const selectedExists = availableQuizzes.some(
        (quiz) => (quiz.id ?? quiz.quizId) === selectedQuizId
      )

      if (!selectedExists) {
        setSelectedQuizId(availableQuizzes[0].id ?? availableQuizzes[0].quizId)
      }
    }
  }, [availableQuizzes, selectedQuizId])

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

    if (activeQuiz?.isDemo) {
      const results = questions.map((question, index) => {
        const key = getQuestionKey(question, index)
        const userAnswer = answers[key]
        const correctAnswer = question.correctAnswer ?? ''
        const correct =
          String(userAnswer).trim().toLowerCase() ===
          String(correctAnswer).trim().toLowerCase()

        return {
          questionId: question.id ?? key,
          correct,
          userAnswer,
          correctAnswer,
          explanation: question.explanation || 'Compare your answer with the correct answer in your study material.',
        }
      })

      const score = results.filter((item) => item.correct).length
      const total = results.length

      const completedResult = {
        score,
        total,
        percentage: Math.round((score / total) * 100),
        feedback: score === total
          ? 'Excellent! You answered every question correctly.'
          : 'Good effort! Review the incorrect answers and try again.',
        results,
      }

      setQuizResult(completedResult)
      onQuizComplete?.({
        ...completedResult,
        quizTitle: activeQuiz?.title || 'Quiz',
        topic: activeQuiz?.topic || activeQuiz?.subject || 'General',
        completedAt: new Date().toISOString(),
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
      onQuizComplete?.({
        ...result,
        quizTitle: activeQuiz?.title || 'Quiz',
        topic: activeQuiz?.topic || activeQuiz?.subject || 'General',
        completedAt: new Date().toISOString(),
      })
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

  const handleSelectMaterialForAi = (event) => {
    const nextId = event.target.value
    setSelectedMaterialId(nextId)
    setGenerateError(null)
    const found = materials.find((m) => String(m.id ?? m.title) === nextId)
    if (found) {
      const text =
        found.content ||
        found.extractedText ||
        found.extracted_text ||
        found.text ||
        found.excerpt ||
        ''
      setMaterialText(text)
    }
  }

  const handleGenerateAiQuiz = async (event) => {
    event.preventDefault()
    if (!generateAiQuiz) return
    setGenerateError(null)

    const trimmedText = materialText.trim()
    if (trimmedText.length < 30) {
      setGenerateError({
        title: 'Study material too short',
        code: 'VALIDATION_ERROR',
        message: 'Please provide at least 30 characters of study material to generate an AI quiz.',
      })
      return
    }

    const selectedMat = materials.find((m) => String(m.id ?? m.title) === selectedMaterialId)
    setIsGenerating(true)
    try {
      const created = await generateAiQuiz({
        materialText: trimmedText,
        questionType,
        numQuestions,
        title: selectedMat ? `${selectedMat.title} - AI Quiz` : 'AI Generated Quiz',
        topic: selectedMat?.subject || undefined,
      })
      if (created && Array.isArray(created.questions) && created.questions.length > 0) {
        const createdId = created.id ?? created.quizId ?? created.quiz_id
        setGeneratedQuizzes((prev) => [created, ...prev])
        if (createdId) setSelectedQuizId(createdId)
        setActiveQuiz(created)
        setCurrentIndex(0)
        setAnswers({})
        setQuizResult(null)
      }
    } catch (err) {
      setGenerateError({
        title: 'AI quiz generation failed',
        code: err?.code,
        message: err?.message || 'Unable to generate quiz from the backend.',
      })
    } finally {
      setIsGenerating(false)
    }
  }

  const backendReady = Boolean(loadQuizzes || submitQuiz || generateAiQuiz)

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

      {!backendReady && availableQuizzes.some((quiz) => quiz.isDemo) && (
        <div className="integration-banner" role="note">
          <strong>Demo mode:</strong> Practice quizzes are generated locally from your uploaded study materials. Real AI quiz generation and backend storage will be connected later.
        </div>
      )}

      {!backendReady && !availableQuizzes.some((quiz) => quiz.isDemo) && (
        <div className="integration-banner" role="note">
          <strong>Backend integration pending:</strong> No quiz endpoints are defined in{' '}
          <code>API_CONTRACT.md</code> yet.
        </div>
      )}

      {isLoading ? (
        <div className="page-card">
          <LoadingState title="Loading quizzes..." message="Checking for available quizzes." />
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
                title="Submitting answers..."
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
        <>
          {generateAiQuiz && (
            <div className="page-card">
              <div className="section-header-row">
                <div>
                  <h3 className="section-heading">Generate AI Quiz</h3>
                  <p className="section-subtext">
                    Generate MCQ, True/False, or Short Answer questions via Groq AI and save to backend storage.
                  </p>
                </div>
              </div>

              {generateError && (
                <ErrorState
                  title={generateError.title}
                  code={generateError.code}
                  message={generateError.message}
                  onDismiss={() => setGenerateError(null)}
                />
              )}

              <form onSubmit={handleGenerateAiQuiz} className="upload-form">
                {materials.length > 0 && (
                  <div className="form-field">
                    <label htmlFor="quiz-material-select" className="form-label">
                      Use Uploaded Material (optional)
                    </label>
                    <select
                      id="quiz-material-select"
                      className="form-select"
                      value={selectedMaterialId}
                      onChange={handleSelectMaterialForAi}
                      disabled={isGenerating}
                    >
                      <option value="">Paste custom study notes below...</option>
                      {materials.map((item) => (
                        <option key={item.id ?? item.title} value={item.id ?? item.title}>
                          {item.title || item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-field">
                  <label htmlFor="quiz-material-text" className="form-label">
                    Study Material Text
                  </label>
                  <textarea
                    id="quiz-material-text"
                    rows={4}
                    className="form-textarea"
                    placeholder="Paste at least 30 characters of lecture notes or study content..."
                    value={materialText}
                    onChange={(e) => setMaterialText(e.target.value)}
                    disabled={isGenerating}
                  />
                </div>

                <div className="form-row">
                  <div className="form-field">
                    <label htmlFor="quiz-question-type" className="form-label">
                      Question Type
                    </label>
                    <select
                      id="quiz-question-type"
                      className="form-select"
                      value={questionType}
                      onChange={(e) => setQuestionType(e.target.value)}
                      disabled={isGenerating}
                    >
                      <option value="mcq">Multiple Choice (MCQ)</option>
                      <option value="true_false">True / False</option>
                      <option value="short_answer">Short Answer</option>
                    </select>
                  </div>

                  <div className="form-field">
                    <label htmlFor="quiz-num-questions" className="form-label">
                      Number of Questions
                    </label>
                    <input
                      id="quiz-num-questions"
                      type="number"
                      min={1}
                      max={20}
                      className="form-input"
                      value={numQuestions}
                      onChange={(e) => setNumQuestions(Number(e.target.value) || 1)}
                      disabled={isGenerating}
                    />
                  </div>
                </div>

                <div className="form-actions">
                  <button type="submit" className="btn btn--primary" disabled={isGenerating}>
                    {isGenerating ? 'Generating Quiz…' : 'Generate AI Quiz'}
                  </button>
                </div>
              </form>
            </div>
          )}

          <QuizStart
            quizzes={availableQuizzes}
            selectedQuizId={selectedQuizId}
            onSelectQuiz={setSelectedQuizId}
            onStartQuiz={handleStartQuiz}
            backendReady={backendReady}
            isLoading={isLoading}
          />
        </>
      )}
    </section>
  )
}
