import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import Quiz from '../pages/Quiz'

const SAMPLE_QUIZ = {
  id: 'quiz-1',
  title: 'Biology Foundations',
  topic: 'Cell Biology',
  difficulty: 'medium',
  questions: [
    {
      id: 'q1',
      type: 'mcq',
      prompt: 'Which organelle produces ATP?',
      options: ['Nucleus', 'Mitochondria', 'Ribosome'],
    },
    {
      id: 'q2',
      type: 'true_false',
      prompt: 'Plant cells have cell walls.',
    },
    {
      id: 'q3',
      type: 'short_answer',
      prompt: 'Briefly define osmosis.',
    },
  ],
}

describe('Quiz page', () => {
  it('renders heading, pending integration notice, and empty state by default', () => {
    render(<Quiz />)

    expect(screen.getByRole('heading', { level: 2, name: 'Quiz' })).toBeInTheDocument()
    expect(screen.getByText(/Backend integration pending/i)).toBeInTheDocument()
    expect(screen.getByText('No quizzes available yet')).toBeInTheDocument()
  })

  it('shows loading state and renders available quizzes from loadQuizzes', async () => {
    let resolveLoad
    const loadQuizzes = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve
        })
    )

    render(<Quiz loadQuizzes={loadQuizzes} />)
    expect(screen.getByRole('status')).toHaveTextContent(/Loading quizzes/i)

    resolveLoad([SAMPLE_QUIZ])

    expect(await screen.findByText('Biology Foundations')).toBeInTheDocument()
    expect(screen.getByText('Cell Biology')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start Quiz' })).toBeEnabled()
  })

  it('supports MCQ, True/False, Short Answer navigation, validation, submission, and retry', async () => {
    const submitQuiz = vi.fn().mockResolvedValue({
      score: 2,
      total: 3,
      feedback: 'Good effort!',
      results: [
        {
          questionId: 'q1',
          correct: true,
          userAnswer: 'Mitochondria',
          explanation: 'Mitochondria generate cellular ATP.',
        },
        {
          questionId: 'q2',
          correct: true,
          userAnswer: 'true',
        },
        {
          questionId: 'q3',
          correct: false,
          userAnswer: 'Water movement',
          correctAnswer: 'Diffusion of water across a semipermeable membrane.',
        },
      ],
    })

    render(<Quiz quizzes={[SAMPLE_QUIZ]} submitQuiz={submitQuiz} />)

    fireEvent.click(screen.getByRole('button', { name: 'Start Quiz' }))

    // Question 1: MCQ
    expect(screen.getByText('Question 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    fireEvent.click(screen.getByLabelText('Mitochondria'))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    // Question 2: True/False (skip first to test validation)
    expect(screen.getByText('Question 2 of 3')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))

    // Question 3: Short Answer
    expect(screen.getByText('Question 3 of 3')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Your Answer/i), {
      target: { value: 'Water movement' },
    })

    // Prevent invalid submission when Question 2 is unanswered
    fireEvent.click(screen.getByRole('button', { name: 'Submit Quiz' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Question 2/i)
    expect(submitQuiz).not.toHaveBeenCalled()

    // Go back, answer Question 2, return and submit
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
    fireEvent.click(screen.getByLabelText('True'))
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit Quiz' }))

    expect(await screen.findByText('Results Summary')).toBeInTheDocument()
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
    expect(screen.getByText('67%')).toBeInTheDocument()
    expect(screen.getByText('Mitochondria generate cellular ATP.')).toBeInTheDocument()
    expect(submitQuiz).toHaveBeenCalledWith({
      quizId: 'quiz-1',
      answers: {
        q1: 'Mitochondria',
        q2: 'true',
        q3: 'Water movement',
      },
    })

    // Retry resets to Question 1
    fireEvent.click(screen.getByRole('button', { name: 'Retry Quiz' }))
    expect(screen.getByText('Question 1 of 3')).toBeInTheDocument()
  })

  it('shows error state and retries when loadQuizzes fails', async () => {
    const loadQuizzes = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('Quiz service down'), { code: 'INTERNAL_ERROR' }))
      .mockResolvedValueOnce([SAMPLE_QUIZ])

    render(<Quiz loadQuizzes={loadQuizzes} />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Quiz service down')
    expect(alert).toHaveTextContent('INTERNAL_ERROR')

    fireEvent.click(screen.getByRole('button', { name: /Try Again/i }))
    await waitFor(() => {
      expect(screen.getByText('Biology Foundations')).toBeInTheDocument()
    })
  })

  it('validates study text and generates an AI quiz when generateAiQuiz is provided', async () => {
    const generateAiQuiz = vi.fn().mockResolvedValue({
      ...SAMPLE_QUIZ,
      id: 'ai-quiz-1',
      title: 'AI Generated Quiz',
    })

    render(<Quiz generateAiQuiz={generateAiQuiz} submitQuiz={vi.fn()} />)

    fireEvent.change(screen.getByLabelText(/Study Material Text/i), {
      target: { value: 'Too short' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Generate AI Quiz' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 30 characters/i)
    expect(generateAiQuiz).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText(/Study Material Text/i), {
      target: { value: 'Mitochondria produce ATP through cellular respiration inside eukaryotic cells.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Generate AI Quiz' }))

    await waitFor(() => {
      expect(generateAiQuiz).toHaveBeenCalledWith({
        materialText: 'Mitochondria produce ATP through cellular respiration inside eukaryotic cells.',
        questionType: 'mcq',
        numQuestions: 3,
        title: 'AI Generated Quiz',
        topic: undefined,
      })
    })
    expect(await screen.findByText('Question 1 of 3')).toBeInTheDocument()
  })
})
