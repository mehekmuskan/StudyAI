import { useState, useEffect, useCallback } from 'react'
import { ApiError, evaluateQuiz, fetchHealth, generateQuiz } from './utils/api'
import Navbar from './components/Navbar'
import Dashboard from './pages/Dashboard'
import StudyMaterial from './pages/StudyMaterial'
import AIContent from './pages/AIContent'
import Quiz from './pages/Quiz'
import AdaptiveSchedule from './pages/AdaptiveSchedule'
import Analytics from './pages/Analytics'
import { buildDemoAnalytics } from './utils/demoAnalytics'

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

function buildExcerpt(text, maxLength = 180) {
  const normalized = String(text || '').replace(/\s+/g, ' ').trim()
  if (!normalized) return ''
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength)}...` : normalized
}

async function createLocalDemoMaterial(payload) {
  const id = `demo-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  const createdAt = new Date().toISOString()

  if (payload.mode === 'text') {
    return {
      id,
      title: payload.title,
      subject: payload.subject || '',
      type: 'text',
      fileName: null,
      fileSize: null,
      excerpt: buildExcerpt(payload.content),
      content: payload.content,
      createdAt,
      isDemo: true,
      processingNote: 'Stored locally in demo mode (pasted notes).',
    }
  }

  const file = payload.file
  const fileName = file?.name || 'document'
  const extMatch = fileName.toLowerCase().match(/\.(pdf|txt|md)$/)
  const fileType = extMatch ? extMatch[1] : 'file'

  let excerpt = ''
  let rawText = ''
  let processingNote = 'Stored locally in demo mode.'

  if (fileType === 'pdf') {
    // PDF text extraction requires backend processing; store metadata honestly in demo mode.
    processingNote =
      'Stored locally in demo mode (metadata only - PDF text extraction requires backend processing).'
  } else if (file && typeof file.text === 'function') {
    try {
      rawText = await file.text()
      excerpt = buildExcerpt(rawText)
      processingNote = 'Stored locally in demo mode (plain-text preview).'
    } catch {
      processingNote = 'Stored locally in demo mode (file metadata).'
    }
  }

  return {
    id,
    title: payload.title,
    subject: payload.subject || '',
    type: fileType,
    fileName,
    fileSize: typeof file?.size === 'number' ? file.size : null,
    excerpt,
    content: rawText,
    createdAt,
    isDemo: true,
    processingNote,
  }
}

/**
 * Root component - thin integration shell.
 * Preserves backend health check and manages top-level page navigation.
 */
export default function App() {
  const [apiStatus, setApiStatus] = useState('checking...')
  const [healthData, setHealthData] = useState(null)
  const [healthError, setHealthError] = useState(null)
  const [activePage, setActivePage] = useState('dashboard')
  const [selectedMaterial, setSelectedMaterial] = useState(null)
  // Temporary Milestone 2.1 local demo store until /api/materials backend routes are implemented.
  const [demoMaterials, setDemoMaterials] = useState([])
  const [demoSchedule, setDemoSchedule] = useState(null)
  const [quizAttempts, setQuizAttempts] = useState([])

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

  const handleOpenAIContent = (material) => {
    setSelectedMaterial(material)
    setActivePage('ai-content')
  }

  const handleQuizComplete = (attempt) => {
    setQuizAttempts((prev) => [...prev, attempt])
  }

  // Temporary local demo handlers for Milestone 2.1; replace with uploadStudyMaterial / deleteStudyMaterial from ./utils/api when backend /api/materials exists.
  const handleUploadMaterial = async (payload) => {
    const created = await createLocalDemoMaterial(payload)
    setDemoMaterials((prev) => [created, ...prev])
    return created
  }

  const handleDeleteMaterial = async (materialId) => {
    setDemoMaterials((prev) =>
      prev.filter((item) => (item.id ?? item.materialId ?? item.title) !== materialId)
    )
    setSelectedMaterial((prev) => (prev?.id === materialId ? null : prev))
  }

  const studyMaterialProps =
    activePage === 'study-material'
      ? {
          materials: demoMaterials,
          uploadMaterial: handleUploadMaterial,
          deleteMaterial: handleDeleteMaterial,
          isDemoMode: true,
        }
      : {}

  const quizProps = activePage === 'quiz'
    ? {
        materials: demoMaterials,
        generateAiQuiz: generateQuiz,
        submitQuiz: evaluateQuiz,
        onQuizComplete: handleQuizComplete,
      }
    : {}

  const analyticsProps = activePage === 'analytics'
    ? {
        initialAnalytics: buildDemoAnalytics(quizAttempts, demoSchedule),
      }
    : {}

  const scheduleProps = activePage === 'adaptive-schedule'
    ? {
        materials: demoMaterials,
        initialSchedule: demoSchedule,
        onScheduleChange: setDemoSchedule,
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
          {...studyMaterialProps}
          {...quizProps}
          {...analyticsProps}
          {...scheduleProps}
        />
      </main>
    </div>
  )
}
