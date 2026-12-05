import { useState, useEffect, useCallback } from 'react'
import {
  adaptSchedule,
  ApiError,
  createSchedule,
  deleteStudyMaterial,
  evaluateQuiz,
  fetchAnalytics,
  fetchHealth,
  fetchMaterials,
  fetchSchedules,
  generateFlashcards,
  generateQuiz,
  generateSummary,
  loginUser,
  normalizeMaterial,
  registerUser,
  setUnauthorizedHandler,
  updateFlashcardMastery,
  updateScheduleTask,
  uploadStudyMaterial,
} from './utils/api'
import Navbar from './components/Navbar'
import Dashboard from './pages/Dashboard'
import StudyMaterial from './pages/StudyMaterial'
import AIContent from './pages/AIContent'
import Quiz from './pages/Quiz'
import AdaptiveSchedule from './pages/AdaptiveSchedule'
import Analytics from './pages/Analytics'

const NAV_ITEMS = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'Overview of your study workspace and module shortcuts.',
  },
  {
    id: 'study-material',
    label: 'Study Material',
    description: 'Upload documents or paste notes for structured processing.',
  },
  {
    id: 'ai-content',
    label: 'AI Content',
    description: 'Generate structured summaries and active-recall flashcards.',
  },
  {
    id: 'quiz',
    label: 'Quiz',
    description: 'Practise with generated quizzes and review answer feedback.',
  },
  {
    id: 'adaptive-schedule',
    label: 'Adaptive Schedule',
    description: 'Plan revision sessions around deadlines and weak topics.',
  },
  {
    id: 'analytics',
    label: 'Analytics',
    description: 'Track topic mastery, quiz scores, and study consistency.',
  },
]

const PAGE_COMPONENTS = {
  dashboard: Dashboard,
  'study-material': StudyMaterial,
  'ai-content': AIContent,
  quiz: Quiz,
  'adaptive-schedule': AdaptiveSchedule,
  analytics: Analytics,
}

const TOKEN_STORAGE_KEY = 'studyai_token'
const USER_STORAGE_KEY = 'studyai_user'

function readStoredAuth() {
  try {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY) || ''
    const rawUser = localStorage.getItem(USER_STORAGE_KEY)
    const user = rawUser ? JSON.parse(rawUser) : null
    return { token, user }
  } catch {
    return { token: '', user: null }
  }
}

function writeStoredAuth(token, user) {
  try {
    if (token && user) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token)
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user))
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
      localStorage.removeItem(USER_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

/**
 * Root component - integration shell connecting React modules to Flask REST APIs.
 */
export default function App() {
  const initialAuth = readStoredAuth()
  const [authToken, setAuthToken] = useState(initialAuth.token)
  const [currentUser, setCurrentUser] = useState(initialAuth.user)
  const [apiStatus, setApiStatus] = useState('checking...')
  const [healthData, setHealthData] = useState(null)
  const [healthError, setHealthError] = useState(null)
  const [activePage, setActivePage] = useState('dashboard')
  const [selectedMaterial, setSelectedMaterial] = useState(null)
  const [materials, setMaterials] = useState([])
  const [materialsLoaded, setMaterialsLoaded] = useState(false)
  const [activeSchedule, setActiveSchedule] = useState(null)

  const checkHealth = useCallback(async () => {
    setApiStatus('checking...')
    setHealthError(null)
    try {
      const data = await fetchHealth()
      setHealthData(data ?? null)
      if (data?.status === 'ok') {
        setApiStatus('Backend connected')
      } else {
        setApiStatus('Unexpected response')
        setHealthError('Health endpoint returned an invalid status payload.')
      }
    } catch (err) {
      setHealthData(null)
      if (err instanceof ApiError) {
        setApiStatus('Unexpected response')
        setHealthError(err.message || 'Server returned a non-success health envelope.')
      } else {
        setApiStatus('Backend unreachable')
        setHealthError('Could not connect to the Flask API server.')
      }
    }
  }, [])

  useEffect(() => {
    checkHealth()
  }, [checkHealth])

  const handleLogout = useCallback(() => {
    setAuthToken('')
    setCurrentUser(null)
    writeStoredAuth('', null)
    setMaterials([])
    setMaterialsLoaded(false)
    setSelectedMaterial(null)
    setActiveSchedule(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(handleLogout)
    return () => setUnauthorizedHandler(null)
  }, [handleLogout])

  const handleLogin = useCallback(async ({ email, password }) => {
    const result = await loginUser({ email, password })
    setAuthToken(result.token)
    setCurrentUser(result.user)
    writeStoredAuth(result.token, result.user)
    setMaterials([])
    setMaterialsLoaded(false)
    setSelectedMaterial(null)
    setActiveSchedule(null)
    return result
  }, [])

  const handleRegister = useCallback(async ({ name, email, password }) => {
    const result = await registerUser({ name, email, password })
    setAuthToken(result.token)
    setCurrentUser(result.user)
    writeStoredAuth(result.token, result.user)
    setMaterials([])
    setMaterialsLoaded(false)
    setSelectedMaterial(null)
    setActiveSchedule(null)
    return result
  }, [])

  const apiOptions = authToken ? { token: authToken } : {}

  const handleLoadMaterials = useCallback(async () => {
    const data = await fetchMaterials(authToken ? { token: authToken } : {})
    const rawList = Array.isArray(data) ? data : data?.materials ?? []
    const normalized = rawList.map(normalizeMaterial)
    setMaterials(normalized)
    setMaterialsLoaded(true)
    return normalized
  }, [authToken])

  useEffect(() => {
    if (
      !materialsLoaded &&
      (activePage === 'ai-content' || activePage === 'quiz')
    ) {
      handleLoadMaterials().catch(() => {
        // Silent background preload; pages remain usable with pasted text
      })
    }
  }, [activePage, materialsLoaded, handleLoadMaterials])

  const handleUploadMaterial = useCallback(
    async (payload) => {
      const created = normalizeMaterial(
        await uploadStudyMaterial(payload, authToken ? { token: authToken } : {})
      )
      setMaterials((prev) => [created, ...prev])
      setMaterialsLoaded(true)
      return created
    },
    [authToken]
  )

  const handleDeleteMaterial = useCallback(
    async (materialId) => {
      await deleteStudyMaterial(materialId, authToken ? { token: authToken } : {})
      setMaterials((prev) =>
        prev.filter((item) => (item.id ?? item.materialId ?? item.title) !== materialId)
      )
      setSelectedMaterial((prev) => (prev?.id === materialId ? null : prev))
    },
    [authToken]
  )

  const handleOpenAIContent = (material) => {
    setSelectedMaterial(material)
    setActivePage('ai-content')
  }

  const handleLoadSchedule = useCallback(async () => {
    const schedules = await fetchSchedules(authToken ? { token: authToken } : {})
    const latest = schedules[0] ?? null
    setActiveSchedule(latest)
    return latest
  }, [authToken])

  const handleGenerateSchedule = useCallback(
    async (params) => {
      const created = await createSchedule(params, authToken ? { token: authToken } : {})
      setActiveSchedule(created)
      return created
    },
    [authToken]
  )

  const handleToggleScheduleTask = useCallback(
    async (task, nextCompleted) => {
      const scheduleId =
        activeSchedule?.scheduleId ?? activeSchedule?.schedule_id ?? activeSchedule?.id
      if (!scheduleId || !task?.id) return null
      const updated = await updateScheduleTask(
        {
          scheduleId,
          taskId: task.id,
          status: nextCompleted ? 'completed' : 'pending',
        },
        authToken ? { token: authToken } : {}
      )
      setActiveSchedule(updated)
      return updated
    },
    [activeSchedule, authToken]
  )

  const handleAdaptSchedule = useCallback(
    async (scheduleId) => {
      const adapted = await adaptSchedule(scheduleId, authToken ? { token: authToken } : {})
      setActiveSchedule(adapted)
      return adapted
    },
    [authToken]
  )

  const handleLoadAnalytics = useCallback(
    () => fetchAnalytics(authToken ? { token: authToken } : {}),
    [authToken]
  )

  const studyMaterialProps =
    activePage === 'study-material'
      ? {
          materials,
          loadMaterials: handleLoadMaterials,
          uploadMaterial: handleUploadMaterial,
          deleteMaterial: handleDeleteMaterial,
          isDemoMode: false,
        }
      : {}

  const aiContentProps =
    activePage === 'ai-content'
      ? {
          materials,
          generateSummary: (materialId, style) =>
            generateSummary({ materialId, style }, apiOptions),
          generateFlashcards: (materialId) =>
            generateFlashcards({ materialId }, apiOptions),
          updateCardMastery: (params) => updateFlashcardMastery(params, apiOptions),
        }
      : {}

  const quizProps =
    activePage === 'quiz'
      ? {
          materials,
          generateAiQuiz: (params) => generateQuiz(params, apiOptions),
          submitQuiz: (params) => evaluateQuiz(params, apiOptions),
        }
      : {}

  const scheduleProps =
    activePage === 'adaptive-schedule'
      ? {
          materials,
          loadSchedule: handleLoadSchedule,
          generateSchedule: handleGenerateSchedule,
          toggleTaskStatus: handleToggleScheduleTask,
          onAdaptSchedule: handleAdaptSchedule,
          initialSchedule: activeSchedule,
          onScheduleChange: setActiveSchedule,
        }
      : {}

  const analyticsProps =
    activePage === 'analytics'
      ? {
          loadAnalytics: handleLoadAnalytics,
        }
      : {}

  const dashboardProps =
    activePage === 'dashboard'
      ? {
          currentUser,
          onLogin: handleLogin,
          onRegister: handleRegister,
          onLogout: handleLogout,
        }
      : {}

  const ActivePageComponent = PAGE_COMPONENTS[activePage] ?? Dashboard

  return (
    <div className="app-shell">
      <Navbar
        items={NAV_ITEMS}
        activePage={activePage}
        onNavigate={setActivePage}
        apiStatus={apiStatus}
        currentUser={currentUser}
      />
      <main className="main-content">
        <ActivePageComponent
          navItems={NAV_ITEMS}
          onNavigate={setActivePage}
          apiStatus={apiStatus}
          healthData={healthData}
          healthError={healthError}
          onRetryHealth={checkHealth}
          selectedMaterial={selectedMaterial}
          selectedMaterialId={selectedMaterial?.id ?? ''}
          onSelectMaterial={setSelectedMaterial}
          onOpenAIContent={handleOpenAIContent}
          {...dashboardProps}
          {...studyMaterialProps}
          {...aiContentProps}
          {...quizProps}
          {...scheduleProps}
          {...analyticsProps}
        />
      </main>
    </div>
  )
}
