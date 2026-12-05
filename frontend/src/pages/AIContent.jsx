import { useState, useEffect, useMemo } from 'react'
import SummaryCard from '../components/SummaryCard'
import Flashcard from '../components/Flashcard'
import LoadingState from '../components/LoadingState'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'

function getMaterialText(material) {
  if (!material) return ''

  return [
    material.content,
    material.extractedText,
    material.extracted_text,
    material.text,
    material.excerpt,
  ]
    .filter((value) => typeof value === 'string')
    .join('\n')
    .trim()
}

function splitSentences(text) {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 15)
}

function createDemoSummary(material, text) {
  const sentences = splitSentences(text)

  return {
    title: `${material.title || 'Study Material'} - Summary`,
    style: 'DEMO',
    materialTitle: material.title,
    content: sentences.slice(0, 5).join(' '),
    keyPoints: sentences.slice(0, 5),
    isDemo: true,
  }
}

function createDemoFlashcards(text) {
  const sentences = splitSentences(text)

  return sentences.slice(0, 10).map((sentence, index) => ({
    id: `demo-card-${index}`,
    front: `Explain the following concept (Question ${index + 1})`,
    back: sentence,
    topic: 'Demo Practice',
    hint: 'Recall the main idea from your study material.',
  }))
}

export default function AIContent({
  materials = [],
  selectedMaterial = null,
  selectedMaterialId = '',
  onSelectMaterial,
  onNavigate,
  generateSummary,
  generateFlashcards,
  updateCardMastery,
  initialSummary = null,
  initialFlashcards = [],
}) {
  const [activeTab, setActiveTab] = useState('summary')
  const [summaryStyle, setSummaryStyle] = useState('concise_overview')
  const [currentMaterialId, setCurrentMaterialId] = useState(
    selectedMaterialId || selectedMaterial?.id || ''
  )
  const [summary, setSummary] = useState(initialSummary)
  const [flashcards, setFlashcards] = useState(initialFlashcards)
  const [flashcardDeckId, setFlashcardDeckId] = useState(null)
  const [updatingMastery, setUpdatingMastery] = useState(false)
  const [currentCardIndex, setCurrentCardIndex] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (selectedMaterialId) {
      setCurrentMaterialId(selectedMaterialId)
    }
  }, [selectedMaterialId])

  const availableMaterials = useMemo(() => {
    if (!selectedMaterial) return materials

    const exists = materials.some(
      (material) => material.id === selectedMaterial.id
    )

    return exists ? materials : [selectedMaterial, ...materials]
  }, [materials, selectedMaterial])

  const currentMaterial = availableMaterials.find(
    (material) => String(material.id ?? material.title) === String(currentMaterialId)
  ) ?? null

  const handleMaterialChange = (event) => {
    const nextId = event.target.value

    setCurrentMaterialId(nextId)
    setSummary(null)
    setFlashcards([])
    setCurrentCardIndex(0)
    setError(null)

    const found = availableMaterials.find(
      (material) => String(material.id ?? material.title) === nextId
    ) ?? null

    onSelectMaterial?.(found)
  }

  const runAction = async (type) => {
    setActiveTab(type)
    setError(null)

    if (!currentMaterial) {
      setError({
        title: 'Select a study material',
        message: 'Please select a study material before generating content.',
      })
      return
    }

    const text = getMaterialText(currentMaterial)

    if (!text && !(type === 'summary' ? generateSummary : generateFlashcards)) {
      setError({
        title: 'No readable text available',
        message:
          'This material does not contain extracted text. PDF text extraction requires backend processing.',
      })
      return
    }

    setIsLoading(true)

    try {
      if (type === 'summary') {
        const result = generateSummary
          ? await generateSummary(currentMaterialId, summaryStyle)
          : createDemoSummary(currentMaterial, text)

        setSummary(result)
      } else {
        const result = generateFlashcards
          ? await generateFlashcards(currentMaterialId)
          : createDemoFlashcards(text)

        const cards = Array.isArray(result)
          ? result
          : result?.flashcards ?? result?.cards ?? []

        setFlashcardDeckId(result?.deckId ?? result?.deck_id ?? null)
        setFlashcards(cards)
        setCurrentCardIndex(0)
      }
    } catch (err) {
      setError({
        title: `Unable to generate ${type}`,
        code: err?.code,
        message: err?.message || 'An unexpected error occurred.',
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleUpdateMastery = async (card, masteryStatus) => {
    if (!updateCardMastery || !flashcardDeckId || !card?.id) return
    setUpdatingMastery(true)
    setError(null)
    try {
      const updated = await updateCardMastery({
        deckId: flashcardDeckId,
        cardId: card.id,
        masteryStatus,
      })
      const nextCard = updated?.card
      setFlashcards((prev) =>
        prev.map((item) =>
          item.id === card.id
            ? { ...item, ...(nextCard || {}), mastery_status: masteryStatus }
            : item
        )
      )
    } catch (err) {
      setError({
        title: 'Unable to update card mastery',
        code: err?.code,
        message: err?.message || 'Failed to update flashcard mastery status.',
      })
    } finally {
      setUpdatingMastery(false)
    }
  }

  const backendReady = Boolean(generateSummary || generateFlashcards)
  const currentCard = flashcards[currentCardIndex]

  return (
    <section className="page-section" aria-labelledby="page-heading">
      <header className="page-header">
        <span className="page-badge">Workspace Module</span>
        <h2 id="page-heading" className="page-title">
          AI Content
        </h2>
        <p className="page-subtitle">
          Turn your study materials into summaries and interactive flashcards.
        </p>
      </header>

      {!backendReady && (
        <div className="integration-banner" role="note">
          <strong>Demo mode:</strong> Without backend AI endpoints, sample
          summaries and flashcards are generated from available study text.
          Real AI generation requires backend integration.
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
                  ? 'No study materials available'
                  : 'Select a study material...'}
              </option>

              {availableMaterials.map((item) => (
                <option
                  key={item.id ?? item.title}
                  value={item.id ?? item.title}
                >
                  {item.title || item.name}
                  {item.subject ? ` - ${item.subject}` : ''}
                </option>
              ))}
            </select>
          </div>

          {generateSummary && (
            <div className="form-field">
              <label htmlFor="ai-summary-style" className="form-label">
                Summary Style
              </label>
              <select
                id="ai-summary-style"
                className="form-select"
                value={summaryStyle}
                onChange={(e) => setSummaryStyle(e.target.value)}
                disabled={isLoading}
              >
                <option value="concise_overview">Concise Overview</option>
                <option value="bullet_points">Bullet Points</option>
                <option value="concept_breakdown">Concept Breakdown</option>
              </select>
            </div>
          )}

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
            onClick={() => {
              setActiveTab('summary')
              setError(null)
            }}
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
            onClick={() => {
              setActiveTab('flashcards')
              setError(null)
            }}
          >
          Flashcards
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
              title={`Generating ${activeTab}...`}
              message="Preparing your study content."
            />
          ) : error ? (
            <ErrorState
              title={error.title}
              code={error.code}
              message={error.message}
              onRetry={() => runAction(activeTab)}
              onDismiss={() => setError(null)}
            />
          ) : activeTab === 'summary' ? (
            summary ? (
              <SummaryCard summary={summary} />
            ) : (
              <EmptyState
                title="No summary generated yet"
                description="Select a study material and click Generate Summary."
                actionLabel={!availableMaterials.length ? 'Go to Study Material' : undefined}
                onAction={() => onNavigate?.('study-material')}
              />
            )
          ) : currentCard ? (
            <div className="flashcard-workspace">
              <Flashcard
                card={currentCard}
                index={currentCardIndex}
                total={flashcards.length}
              />

              <div className="ai-action-buttons" style={{ marginTop: '1rem' }}>
                <button
                  type="button"
                  className="btn btn--secondary"
                  disabled={currentCardIndex === 0}
                  onClick={() => setCurrentCardIndex((index) => index - 1)}
                >
                  Previous
                </button>

                <span className="flashcard-counter" aria-live="polite">
                  {currentCardIndex + 1} of {flashcards.length}
                </span>

                <button
                  type="button"
                  className="btn btn--primary"
                  disabled={currentCardIndex === flashcards.length - 1}
                  onClick={() => setCurrentCardIndex((index) => index + 1)}
                >
                  Next
                </button>
              </div>

              {updateCardMastery && flashcardDeckId && currentCard?.id && (
                <div className="ai-action-buttons" style={{ marginTop: '0.75rem' }}>
                  {[
                    { id: 'need_review', label: 'Need Review' },
                    { id: 'familiar', label: 'Familiar' },
                    { id: 'mastered', label: 'Mastered' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`btn ${
                        currentCard.mastery_status === opt.id ? 'btn--primary' : 'btn--ghost'
                      }`}
                      disabled={updatingMastery}
                      onClick={() => handleUpdateMastery(currentCard, opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <EmptyState
              title="No flashcards generated yet"
              description="Select a study material and click Generate Flashcards."
              actionLabel={!availableMaterials.length ? 'Go to Study Material' : undefined}
              onAction={() => onNavigate?.('study-material')}
            />
          )}
        </div>
      </div>
    </section>
  )
}