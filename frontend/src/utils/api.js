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
      subject: payload?.subject?.trim() ? payload.subject.trim() : 'General',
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

export function normalizeMaterial(item) {
  if (!item || typeof item !== 'object') return item
  const id = item.id ?? item.material_id ?? item.materialId
  const content = item.content ?? ''
  const normalized = content.replace(/\s+/g, ' ').trim()
  const excerpt =
    item.excerpt ?? (normalized.length > 180 ? `${normalized.slice(0, 180)}...` : normalized)

  return {
    ...item,
    id,
    materialId: item.material_id ?? id,
    type: item.type ?? item.source_type ?? 'text',
    sourceType: item.source_type ?? item.type ?? 'text',
    fileName: item.fileName ?? item.filename ?? null,
    createdAt: item.createdAt ?? item.created_at ?? null,
    excerpt,
  }
}

export async function generateSummary(
  { materialId, materialText, style = 'concise_overview' },
  options = {}
) {
  const payload = { style }
  if (materialId) payload.material_id = materialId
  if (materialText) payload.material_text = materialText

  const data = await apiFetch('/summarizer/generate', {
    ...options,
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return {
    ...data,
    id: data.summary_id ?? data.id,
    content: data.overview ?? data.content ?? '',
    keyPoints: data.key_points ?? data.keyPoints ?? [],
  }
}

export async function fetchSummary(targetId, options = {}) {
  const data = await apiFetch(`/summarizer/${encodeURIComponent(targetId)}`, options)
  return {
    ...data,
    id: data.summary_id ?? data.id,
    content: data.overview ?? data.content ?? '',
    keyPoints: data.key_points ?? data.keyPoints ?? [],
  }
}

export async function generateFlashcards(
  { materialId, materialText, numCards = 5, title },
  options = {}
) {
  const payload = { num_cards: Number(numCards) }
  if (materialId) payload.material_id = materialId
  if (materialText) payload.material_text = materialText
  if (title) payload.title = title

  const data = await apiFetch('/flashcards/generate', {
    ...options,
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return {
    ...data,
    id: data.deck_id ?? data.id,
    deckId: data.deck_id ?? data.id,
    cards: Array.isArray(data.cards) ? data.cards : [],
  }
}

export function updateFlashcardMastery({ deckId, cardId, masteryStatus }, options = {}) {
  return apiFetch(
    `/flashcards/${encodeURIComponent(deckId)}/cards/${encodeURIComponent(cardId)}`,
    {
      ...options,
      method: 'PATCH',
      body: JSON.stringify({ mastery_status: masteryStatus }),
    }
  )
}

export function normalizeSchedule(data) {
  if (!data || typeof data !== 'object') return null
  if (!data.schedule_id && !Array.isArray(data.tasks) && !Array.isArray(data.days)) {
    return null
  }
  if (Array.isArray(data.days)) return data

  const scheduleId = data.schedule_id ?? data.scheduleId ?? data.id
  const grouped = new Map()
  for (const t of data.tasks ?? []) {
    const dayKey = t.date || 'Unscheduled'
    if (!grouped.has(dayKey)) {
      grouped.set(dayKey, [])
    }
    grouped.get(dayKey).push({
      ...t,
      title: t.task ?? t.title ?? t.topic ?? 'Study Task',
      duration: t.duration_hours != null ? `${t.duration_hours}h` : t.duration,
      completed: t.status === 'completed',
    })
  }

  const days = Array.from(grouped.entries()).map(([dateStr, tasks], index) => ({
    id: `${scheduleId || 'sch'}-${dateStr}-${index}`,
    date: dateStr,
    tasks,
  }))

  return {
    ...data,
    id: scheduleId,
    scheduleId,
    examDate: data.exam_date ?? data.examDate,
    dailyHours: data.daily_hours ?? data.dailyHours,
    days,
  }
}

export async function fetchSchedules(options = {}) {
  const data = await apiFetch('/schedule', options)
  const list = Array.isArray(data) ? data : data?.schedules ?? []
  return list.map(normalizeSchedule).filter(Boolean)
}

export async function createSchedule(
  { examDate, dailyHours, preferences, goal, topics },
  options = {}
) {
  const resolvedGoal = (goal || preferences || '').trim() || 'Exam Revision Plan'
  const payload = {
    goal: resolvedGoal.length >= 2 ? resolvedGoal : 'Exam Revision Plan',
    exam_date: examDate,
    daily_hours: dailyHours != null ? Number(dailyHours) : 2,
  }
  if (Array.isArray(topics) && topics.length > 0) {
    payload.topics = topics
  }
  const data = await apiFetch('/schedule/generate', {
    ...options,
    method: 'POST',
    body: JSON.stringify(payload),
  })
  return normalizeSchedule(data)
}

export async function updateScheduleTask({ scheduleId, taskId, status }, options = {}) {
  const data = await apiFetch(
    `/schedule/${encodeURIComponent(scheduleId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      ...options,
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  )
  return normalizeSchedule(data)
}

export async function adaptSchedule(scheduleId, options = {}) {
  const data = await apiFetch(`/schedule/${encodeURIComponent(scheduleId)}/adapt`, {
    ...options,
    method: 'POST',
  })
  return normalizeSchedule(data)
}

export function normalizeAnalytics(data) {
  if (!data || typeof data !== 'object' || !data.overview) return null

  const attemptsCount = data.overview.total_quizzes_taken ?? 0
  const totalTasks = data.schedule_progress?.total_tasks ?? 0
  const totalMaterials = data.overview.total_materials ?? 0
  const totalDecks = data.overview.total_flashcard_decks ?? 0
  const hasActivity =
    attemptsCount > 0 ||
    totalTasks > 0 ||
    totalMaterials > 0 ||
    totalDecks > 0 ||
    (data.recent_activity?.length ?? 0) > 0

  if (!hasActivity) return {}

  const quizAverage = attemptsCount > 0 ? data.overview.average_quiz_percentage : null
  const scheduleAdherence =
    totalTasks > 0 ? data.schedule_progress?.adherence_percentage : null
  const masteryPct =
    (data.flashcard_mastery?.total_cards ?? 0) > 0
      ? data.flashcard_mastery.mastery_percentage
      : null

  const defaultRecommendation =
    data.recommendations?.[0] || 'Review your study material and practise more questions.'

  return {
    ...data,
    overallScore: quizAverage ?? scheduleAdherence ?? masteryPct,
    quizAverage,
    quizzesCompleted: attemptsCount,
    studySessionsCompleted: data.schedule_progress?.completed_tasks ?? 0,
    scheduleAdherence,
    progressOverTime: (data.quiz_performance?.score_trend ?? []).map((entry, idx) => ({
      label: `Quiz ${idx + 1}`,
      score: entry.percentage ?? 0,
      attempts: 1,
    })),
    topicPerformance: (data.topic_accuracy ?? []).map((tp) => ({
      topic: tp.topic,
      accuracy: tp.percentage ?? 0,
      attempts: tp.total ?? 0,
    })),
    weakTopics: (data.weak_topics ?? []).map((topic) => ({
      topic,
      recommendation: defaultRecommendation,
    })),
  }
}

export async function fetchAnalytics(options = {}) {
  const data = await apiFetch('/analytics', options)
  return normalizeAnalytics(data)
}

export function registerUser({ name, email, password }, options = {}) {
  return apiFetch('/auth/register', {
    ...options,
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  })
}

export function loginUser({ email, password }, options = {}) {
  return apiFetch('/auth/login', {
    ...options,
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function fetchCurrentUser(token, options = {}) {
  return apiFetch('/auth/me', { ...options, token })
}
