import { useState, useEffect, useMemo } from 'react'
import SummaryCard from '../components/SummaryCard'
import Flashcard from '../components/Flashcard'
import LoadingState from '../components/LoadingState'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'

function hasSummaryContent(summary) {
  if (!summary) return false
  if (typeof summary === 'string') return summary.trim().length > 0
  if (typeof summary !== 'object') return false
  const text = summary.content ?? summary.summary ?? summary.text
  const points = summary.keyPoints ?? summary.key_points
  return (
    (typeof text === 'string' && text.trim().length > 0) ||
    (Array.isArray(points) && points.length > 0)
  )
}

/**
 * AI Content workspace page: generate and review summaries and interactive flashcards.
 * Ready to connect to backend endpoints once defined in API_CONTRACT.md.
 */
export default function AIContent({
  materials = [],
  selectedMaterial = null,
  selectedMaterialId = '',
  onSelectMaterial,
  onNavigate,
  generateSummary,
  generateFlashcards,
  initialSummary = null,
  initialFlashcards = [],
}) {
  const [activeTab, setActiveTab] = useState('summary')
  const [currentMaterialId, setCurrentMaterialId] = useState(
    selectedMaterialId || selectedMaterial?.id || ''
  )
  const [summary, setSummary] = useState(initialSummary)
  const [flashcards, setFlashcards] = useState(initialFlashcards)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (selectedMaterialId) {
      setCurrentMaterialId(selectedMaterialId)
    }
  }, [selectedMaterialId])

  const availableMaterials = useMemo(() => {
    if (!selectedMaterial) return materials
    const exists = materials.some((m) => m.id === selectedMaterial.id)
    return exists ? materials : [selectedMaterial, ...materials]
  }, [materials, selectedMaterial])

  const backendReady = Boolean(generateSummary || generateFlashcards)

  const handleMaterialChange = (event) => {
    const nextId = event.target.value
    setCurrentMaterialId(nextId)
    setError(null)
    if (onSelectMaterial) {
      const found = availableMaterials.find((m) => m.id === nextId) ?? null
      onSelectMaterial(found)
    }
  }

  const runAction = async (type) => {
    setActiveTab(type)
    setError(null)

    const handler = type === 'summary' ? generateSummary : generateFlashcards

    if (availableMaterials.length > 0 && !currentMaterialId) {
      setError({
        title: 'Select a study material',
        message: 'Choose a study material first before generating AI study content.',
      })
      return
    }

    if (!handler) {
      setError({
        title: 'Backend endpoint not available',
        message: `AI ${type === 'summary' ? 'summary' : 'flashcard'} generation cannot run yet because no endpoint is defined in API_CONTRACT.md.`,
      })
      return
    }

    setIsLoading(true)
    try {
      const result = await handler(currentMaterialId)
      if (type === 'summary') {
        setSummary(hasSummaryContent(result) ? result : null)
      } else {
        setFlashcards(Array.isArray(result) ? result : result?.flashcards ?? result?.cards ?? [])
      }
    } catch (err) {
      setError({
        title: `Unable to generate ${type === 'summary' ? 'summary' : 'flashcards'}`,
        code: err?.code,
        message: err?.message || 'An unexpected error occurred while contacting the API.',
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <section className="page-section" aria-labelledby="page-heading">
      <header className="page-header">
        <span className="page-badge">Workspace Module</span>
        <h2 id="page-heading" className="page-title">
          AI Content
        </h2>
        <p className="page-subtitle">
          Turn your study materials into concise summaries and interactive active-recall flashcards.
        </p>
      </header>

      {!backendReady && (
        <div className="integration-banner" role="note">
          <strong>Backend integration pending:</strong> No AI summary or flashcard endpoints are defined in{' '}
          <code>API_CONTRACT.md</code> yet. UI sections and response handling are ready via{' '}
          <code>apiFetch</code>.
        </div>
      )}

      <div className="page-card ai-controls-card">
        <div className="ai-controls-grid">
          <div className="form-field">
            <label htmlFor="ai-material-select" className="form-label">
              Target Study Material
            </label>
            <select
              id="ai-material-select"
              className="form-select"
              value={currentMaterialId}
              onChange={handleMaterialChange}
              disabled={availableMaterials.length === 0 || isLoading}
            >
              <option value="">
                {availableMaterials.length === 0
                  ? 'No study materials available yet'
                  : 'Select a study material…'}
              </option>
              {availableMaterials.map((item) => (
                <option key={item.id ?? item.title} value={item.id ?? item.title}>
                  {item.title || item.name}
                  {item.subject ? ` — ${item.subject}` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="ai-action-buttons">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => runAction('summary')}
              disabled={isLoading}
            >
              Generate Summary
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => runAction('flashcards')}
              disabled={isLoading}
            >
              Generate Flashcards
            </button>
          </div>
        </div>
      </div>

      <div className="page-card">
        <div className="tabs-bar" role="tablist" aria-label="AI content sections">
          <button
            type="button"
            role="tab"
            id="tab-summary"
            aria-selected={activeTab === 'summary'}
            aria-controls="panel-summary"
            className={`tab-btn${activeTab === 'summary' ? ' tab-btn--active' : ''}`}
            onClick={() => setActiveTab('summary')}
          >
            Summary
          </button>
          <button
            type="button"
            role="tab"
            id="tab-flashcards"
            aria-selected={activeTab === 'flashcards'}
            aria-controls="panel-flashcards"
            className={`tab-btn${activeTab === 'flashcards' ? ' tab-btn--active' : ''}`}
            onClick={() => setActiveTab('flashcards')}
          >
            Flashcards{flashcards.length > 0 ? ` (${flashcards.length})` : ''}
          </button>
        </div>

        <div
          role="tabpanel"
          id={activeTab === 'summary' ? 'panel-summary' : 'panel-flashcards'}
          aria-labelledby={activeTab === 'summary' ? 'tab-summary' : 'tab-flashcards'}
          className="tab-panel"
        >
          {isLoading ? (
            <LoadingState
              title={
                activeTab === 'summary'
                  ? 'Generating summary…'
                  : 'Generating flashcards…'
              }
              message="Preparing your AI study aid."
            />
          ) : error ? (
            <ErrorState
              title={error.title}
              code={error.code}
              message={error.message}
              onRetry={
                (activeTab === 'summary' && generateSummary) ||
                (activeTab === 'flashcards' && generateFlashcards)
                  ? () => runAction(activeTab)
                  : undefined
              }
              onDismiss={() => setError(null)}
            />
          ) : activeTab === 'summary' ? (
            summary ? (
              <SummaryCard summary={summary} />
            ) : (
              <EmptyState
                title="No summary generated yet"
                description="Select a study material and choose Generate Summary once the summary endpoint is connected."
                actionLabel={
                  availableMaterials.length === 0 && onNavigate
                    ? 'Go to Study Material'
                    : undefined
                }
                onAction={
                  availableMaterials.length === 0 && onNavigate
                    ? () => onNavigate('study-material')
                    : undefined
                }
              />
            )
          ) : flashcards.length > 0 ? (
            <div className="flashcards-grid">
              {flashcards.map((card, index) => (
                <Flashcard
                  key={card.id ?? `${index}-${card.front ?? card.question}`}
                  card={card}
                  index={index}
                  total={flashcards.length}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No flashcards generated yet"
              description="Select a study material and choose Generate Flashcards to practise active recall."
              actionLabel={
                availableMaterials.length === 0 && onNavigate
                  ? 'Go to Study Material'
                  : undefined
              }
              onAction={
                availableMaterials.length === 0 && onNavigate
                  ? () => onNavigate('study-material')
                  : undefined
              }
            />
          )}
        </div>
      </div>
    </section>
  )
}
