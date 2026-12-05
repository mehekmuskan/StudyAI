/**
 * Error raised when an API request fails or returns a non-success envelope.
 */
export class ApiError extends Error {
  constructor(message, { code = 'API_ERROR', status = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

let unauthorizedHandler = null

/**
 * Registers a global callback invoked when the backend responds with 401 UNAUTHORIZED.
 */
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null
}

/**
 * Shared API fetch wrapper adhering to API_CONTRACT.md.
 * Uses relative /api paths in development (proxied by Vite) or VITE_API_BASE_URL in production.
 */
export async function apiFetch(path, options = {}) {
  const { token, headers: customHeaders, ...fetchOptions } = options
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? ''
  const isFormData = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...customHeaders,
  }

  const res = await fetch(`${baseUrl}/api${normalizedPath}`, {
    ...fetchOptions,
    headers,
  })

  let body
  try {
    body = await res.json()
  } catch {
    throw new ApiError('Server returned an invalid response.', {
      code: 'INVALID_RESPONSE',
      status: res.status ?? null,
    })
  }

  if (!body || typeof body !== 'object' || typeof body.success !== 'boolean') {
    throw new ApiError('Server returned an unexpected response format.', {
      code: 'INVALID_RESPONSE',
      status: res.status ?? null,
    })
  }

  if (!body.success) {
    const code = body.error?.code ?? 'API_ERROR'
    if ((res.status === 401 || code === 'UNAUTHORIZED') && unauthorizedHandler) {
      unauthorizedHandler()
    }
    throw new ApiError(body.error?.message ?? 'API error', {
      code,
      status: res.status ?? null,
    })
  }

  return body.data
}

/**
 * Calls GET /api/health as defined in API_CONTRACT.md.
 */
export function fetchHealth() {
  return apiFetch('/health')
}

/**
 * Fetches saved study materials from GET /api/materials.
 */
export function fetchMaterials(options = {}) {
  return apiFetch('/materials', options)
}

/**
 * Uploads a study document (FormData) or pasted notes (JSON) to POST /api/materials.
 */
export function uploadStudyMaterial(payload, options = {}) {
  if (payload?.mode === 'file' && payload.file) {
    const formData = new FormData()
    formData.append('title', payload.title)
    if (payload.subject) {
      formData.append('subject', payload.subject)
    }
    formData.append('mode', 'file')
    formData.append('file', payload.file)

    return apiFetch('/materials', {
      ...options,
      method: 'POST',
      body: formData,
    })
  }

  return apiFetch('/materials', {
    ...options,
    method: 'POST',
    body: JSON.stringify({
      title: payload?.title ?? '',
      subject: payload?.subject ?? '',
      mode: 'text',
      content: payload?.content ?? '',
    }),
  })
}

/**
 * Deletes a study material by ID via DELETE /api/materials/:id.
 */
export function deleteStudyMaterial(materialId, options = {}) {
  return apiFetch(`/materials/${encodeURIComponent(materialId)}`, {
    ...options,
    method: 'DELETE',
  })
}

function normalizeQuizPayload(data, meta = {}) {
  if (!data || typeof data !== 'object') return data
  const quizId = data.quiz_id ?? data.quizId ?? data.id
  const questionType = data.question_type ?? data.questionType ?? meta.questionType ?? 'mcq'
  const questions = Array.isArray(data.questions)
    ? data.questions.map((q) => ({
        ...q,
        prompt: q.prompt ?? q.question ?? '',
      }))
    : []

  return {
    ...data,
    id: quizId,
    quizId,
    title: data.title ?? meta.title ?? 'AI Practice Quiz',
    topic: data.topic ?? meta.topic ?? questionType.replace('_', ' ').toUpperCase(),
    questionType,
    questionCount: data.num_questions ?? questions.length,
    questions,
  }
}

function normalizeQuizEvaluation(data) {
  if (!data || typeof data !== 'object') return data
  const score = data.total_score ?? data.score ?? 0
  const total = data.total_questions ?? data.total ?? 0
  const percentage =
    typeof data.percentage === 'number'
      ? Math.round(data.percentage)
      : total > 0
        ? Math.round((score / total) * 100)
        : 0

  const weakTopics = Array.isArray(data.weak_topics) ? data.weak_topics : []
  const results = Array.isArray(data.results)
    ? data.results.map((item) => ({
        ...item,
        questionId: item.questionId ?? item.question_id,
        prompt: item.prompt ?? item.question,
        userAnswer: item.userAnswer ?? item.user_answer,
        correctAnswer: item.correctAnswer ?? item.correct_answer,
        correct: item.correct ?? item.isCorrect ?? item.is_correct,
        isCorrect: item.isCorrect ?? item.is_correct,
      }))
    : []

  const feedback =
    data.feedback ??
    (weakTopics.length > 0
      ? `Review suggested for: ${weakTopics.join(', ')}.`
      : percentage === 100
        ? 'Excellent! You answered every question correctly.'
        : 'Quiz evaluated. Review the question breakdown below.')

  return {
    ...data,
    score,
    total,
    percentage,
    feedback,
    weakTopics,
    topicPerformance: data.topic_performance ?? data.topicPerformance ?? [],
    results,
  }
}

/**
 * Generates an AI quiz from study text via POST /api/quiz/generate.
 */
export async function generateQuiz(
  { materialText, questionType = 'mcq', numQuestions = 3, title, topic },
  options = {}
) {
  const data = await apiFetch('/quiz/generate', {
    ...options,
    method: 'POST',
    body: JSON.stringify({
      material_text: materialText,
      question_type: questionType,
      num_questions: Number(numQuestions),
    }),
  })
  return normalizeQuizPayload(data, { title, topic, questionType })
}

/**
 * Evaluates submitted quiz answers via POST /api/quiz/evaluate.
 */
export async function evaluateQuiz({ quizId, answers }, options = {}) {
  const data = await apiFetch('/quiz/evaluate', {
    ...options,
    method: 'POST',
    body: JSON.stringify({
      quiz_id: quizId,
      answers,
    }),
  })
  return normalizeQuizEvaluation(data)
}

/**
 * Retrieves a public quiz by ID via GET /api/quiz/:id.
 */
export async function fetchQuiz(quizId, options = {}) {
  const data = await apiFetch(`/quiz/${encodeURIComponent(quizId)}`, options)
  return normalizeQuizPayload(data)
}
