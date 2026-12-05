import { describe, it, expect, vi, afterEach } from 'vitest'
import {
  apiFetch,
  ApiError,
  deleteStudyMaterial,
  evaluateQuiz,
  fetchHealth,
  fetchMaterials,
  fetchQuiz,
  generateQuiz,
  setUnauthorizedHandler,
  uploadStudyMaterial,
} from '../utils/api'

afterEach(() => {
  setUnauthorizedHandler(null)
  vi.restoreAllMocks()
})

describe('apiFetch', () => {
  it('calls relative /api path and returns body.data on success', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 200,
      json: async () => ({ success: true, data: { status: 'ok' } }),
    })

    const data = await apiFetch('/health')

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({
        headers: { 'Content-Type': 'application/json' },
      })
    )
    expect(data).toEqual({ status: 'ok' })
  })

  it('throws ApiError with code and message on standard error envelope', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 422,
      json: async () => ({
        success: false,
        error: { code: 'MISSING_FIELDS', message: 'title is required' },
      }),
    })

    await expect(apiFetch('/example', { method: 'POST', body: '{}' })).rejects.toMatchObject({
      name: 'ApiError',
      code: 'MISSING_FIELDS',
      message: 'title is required',
      status: 422,
    })
  })

  it('does not force Content-Type header when body is FormData', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 201,
      json: async () => ({ success: true, data: { id: 'm1' } }),
    })

    const formData = new FormData()
    formData.append('title', 'Lecture 1')

    await apiFetch('/upload-test', { method: 'POST', body: formData })

    const [, options] = fetchSpy.mock.calls[0]
    expect(options.headers['Content-Type']).toBeUndefined()
  })

  it('throws ApiError with INVALID_RESPONSE when response is not valid JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 502,
      json: async () => {
        throw new SyntaxError('Unexpected token')
      },
    })

    await expect(apiFetch('/broken')).rejects.toBeInstanceOf(ApiError)
  })

  it('throws ApiError with INVALID_RESPONSE when envelope omits boolean success', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 200,
      json: async () => ({ status: 'ok' }),
    })

    await expect(apiFetch('/invalid-shape')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_RESPONSE',
    })
  })

  it('attaches Bearer token and triggers unauthorized handler on 401', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 401,
      json: async () => ({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid token' },
      }),
    })

    await expect(apiFetch('/protected', { token: 'test-token' })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      status: 401,
    })

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/protected',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer test-token',
        }),
      })
    )
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('fetchHealth calls /api/health and returns service data', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 200,
      json: async () => ({
        success: true,
        data: { service: 'StudyAI API', status: 'ok' },
      }),
    })

    const data = await fetchHealth()
    expect(fetchSpy).toHaveBeenCalledWith('/api/health', expect.any(Object))
    expect(data).toEqual({ service: 'StudyAI API', status: 'ok' })
  })

  it('fetchMaterials calls /api/materials', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 200,
      json: async () => ({
        success: true,
        data: [{ id: 'm1', title: 'Biology Notes' }],
      }),
    })

    const data = await fetchMaterials()
    expect(fetchSpy).toHaveBeenCalledWith('/api/materials', expect.any(Object))
    expect(data).toEqual([{ id: 'm1', title: 'Biology Notes' }])
  })

  it('uploadStudyMaterial sends FormData for file mode and JSON for text mode', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        status: 201,
        json: async () => ({ success: true, data: { id: 'm-file' } }),
      })
      .mockResolvedValueOnce({
        status: 201,
        json: async () => ({ success: true, data: { id: 'm-text' } }),
      })

    const file = new File(['notes'], 'notes.txt', { type: 'text/plain' })
    await uploadStudyMaterial({ title: 'File Notes', subject: 'Bio', mode: 'file', file })
    const [fileUrl, fileOpts] = fetchSpy.mock.calls[0]
    expect(fileUrl).toBe('/api/materials')
    expect(fileOpts.method).toBe('POST')
    expect(fileOpts.body).toBeInstanceOf(FormData)
    expect(fileOpts.headers['Content-Type']).toBeUndefined()

    await uploadStudyMaterial({
      title: 'Text Notes',
      subject: 'Bio',
      mode: 'text',
      content: 'Cell division notes',
    })
    const [textUrl, textOpts] = fetchSpy.mock.calls[1]
    expect(textUrl).toBe('/api/materials')
    expect(textOpts.method).toBe('POST')
    expect(textOpts.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(textOpts.body)).toEqual({
      title: 'Text Notes',
      subject: 'Bio',
      mode: 'text',
      content: 'Cell division notes',
    })
  })

  it('deleteStudyMaterial sends DELETE to /api/materials/:id', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 200,
      json: async () => ({ success: true, data: { deleted: true } }),
    })

    await deleteStudyMaterial('mat/1')
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/materials/mat%2F1',
      expect.objectContaining({ method: 'DELETE' })
    )
  })

  it('generateQuiz posts to /api/quiz/generate and normalizes quiz fields', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 201,
      json: async () => ({
        success: true,
        data: {
          quiz_id: 'q-123',
          question_type: 'mcq',
          num_questions: 1,
          questions: [
            { id: 'q1', question: 'What is ATP?', type: 'mcq', topic: 'Biology', options: ['A', 'B', 'C', 'D'] },
          ],
        },
      }),
    })

    const quiz = await generateQuiz({
      materialText: 'ATP is the energy currency of the cell.',
      questionType: 'mcq',
      numQuestions: 1,
    })

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/quiz/generate',
      expect.objectContaining({ method: 'POST' })
    )
    expect(quiz.id).toBe('q-123')
    expect(quiz.questions[0].prompt).toBe('What is ATP?')
  })

  it('evaluateQuiz posts to /api/quiz/evaluate and maps score/results fields', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 200,
      json: async () => ({
        success: true,
        data: {
          attempt_id: 'att-1',
          quiz_id: 'q-123',
          total_score: 1,
          total_questions: 1,
          percentage: 100,
          weak_topics: [],
          topic_performance: [],
          results: [
            {
              question_id: 'q1',
              question: 'What is ATP?',
              user_answer: 'A',
              correct_answer: 'A',
              is_correct: true,
              explanation: 'Energy carrier.',
            },
          ],
        },
      }),
    })

    const result = await evaluateQuiz({ quizId: 'q-123', answers: { q1: 'A' } })

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/quiz/evaluate',
      expect.objectContaining({ method: 'POST' })
    )
    expect(result.score).toBe(1)
    expect(result.total).toBe(1)
    expect(result.percentage).toBe(100)
    expect(result.results[0]).toMatchObject({
      questionId: 'q1',
      prompt: 'What is ATP?',
      userAnswer: 'A',
      correctAnswer: 'A',
      correct: true,
    })
  })

  it('fetchQuiz calls GET /api/quiz/:id', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 200,
      json: async () => ({
        success: true,
        data: { quiz_id: 'q-123', question_type: 'mcq', num_questions: 0, questions: [] },
      }),
    })

    const quiz = await fetchQuiz('q-123')
    expect(fetchSpy).toHaveBeenCalledWith('/api/quiz/q-123', expect.any(Object))
    expect(quiz.quizId).toBe('q-123')
  })
})
