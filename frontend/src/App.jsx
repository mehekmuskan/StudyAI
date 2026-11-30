import { useState, useEffect } from 'react'

/**
 * Root component – thin integration shell.
 * Teammates: add your feature components inside <main> below.
 */
export default function App() {
  const [apiStatus, setApiStatus] = useState('checking…')

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setApiStatus(d.success && d.data?.status === 'ok' ? '✅ Backend connected' : '⚠️ Unexpected response'))
      .catch(() => setApiStatus('❌ Backend unreachable'))
  }, [])

  return (
    <div style={{ fontFamily: 'sans-serif', padding: '2rem' }}>
      <h1>StudyAI</h1>
      <p>AI-powered personalised learning platform.</p>
      <p><strong>API:</strong> {apiStatus}</p>
      <hr />
      {/* Teammates: mount feature components here */}
    </div>
  )
}
