import { useState, useEffect, useCallback } from 'react'
import { ApiError, fetchHealth } from './utils/api'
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

/**
 * Root component – thin integration shell.
 * Preserves backend health check and manages top-level page navigation.
 */
export default function App() {
  const [apiStatus, setApiStatus] = useState('checking…')
  const [healthData, setHealthData] = useState(null)
  const [healthError, setHealthError] = useState(null)
  const [activePage, setActivePage] = useState('dashboard')
  const [selectedMaterial, setSelectedMaterial] = useState(null)

  const checkHealth = useCallback(async () => {
    setApiStatus('checking…')
    setHealthError(null)
    try {
      const data = await fetchHealth()
      setHealthData(data ?? null)
      if (data?.status === 'ok') {
        setApiStatus('✅ Backend connected')
      } else {
        setApiStatus('⚠️ Unexpected response')
        setHealthError('Health endpoint returned an invalid status payload.')
      }
    } catch (err) {
      setHealthData(null)
      if (err instanceof ApiError) {
        setApiStatus('⚠️ Unexpected response')
        setHealthError(err.message || 'Server returned a non-success health envelope.')
      } else {
        setApiStatus('❌ Backend unreachable')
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
        />
      </main>
    </div>
  )
}
