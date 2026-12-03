import { useState, useEffect, useCallback } from 'react'
import UploadMaterial from '../components/UploadMaterial'
import StudyMaterialCard from '../components/StudyMaterialCard'
import LoadingState from '../components/LoadingState'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'

/**
 * Study Material workspace page: upload/paste notes and view available materials.
 * Ready to connect to backend endpoints once defined in API_CONTRACT.md.
 */
export default function StudyMaterial({
  materials: initialMaterials = [],
  selectedMaterialId = null,
  onSelectMaterial,
  onOpenAIContent,
  loadMaterials,
  uploadMaterial,
}) {
  const [materials, setMaterials] = useState(initialMaterials)
  const [isLoading, setIsLoading] = useState(Boolean(loadMaterials))
  const [isUploading, setIsUploading] = useState(false)
  const [loadError, setLoadError] = useState(null)

  const fetchMaterials = useCallback(async () => {
    if (!loadMaterials) return
    setIsLoading(true)
    setLoadError(null)
    try {
      const data = await loadMaterials()
      setMaterials(Array.isArray(data) ? data : data?.materials ?? [])
    } catch (err) {
      setLoadError({
        title: 'Unable to load study materials',
        code: err?.code,
        message: err?.message || 'Failed to retrieve study materials from the server.',
      })
    } finally {
      setIsLoading(false)
    }
  }, [loadMaterials])

  useEffect(() => {
    if (loadMaterials) {
      fetchMaterials()
    }
  }, [loadMaterials, fetchMaterials])

  const handleUpload = uploadMaterial
    ? async (payload) => {
        setIsUploading(true)
        try {
          const created = await uploadMaterial(payload)
          if (created) {
            setMaterials((prev) => [created, ...prev])
          }
        } finally {
          setIsUploading(false)
        }
      }
    : undefined

  const backendReady = Boolean(loadMaterials || uploadMaterial)

  return (
    <section className="page-section" aria-labelledby="page-heading">
      <header className="page-header">
        <span className="page-badge">Workspace Module</span>
        <h2 id="page-heading" className="page-title">
          Study Material
        </h2>
        <p className="page-subtitle">
          Upload documents or paste lecture notes to prepare them for AI summaries, flashcards, and quizzes.
        </p>
      </header>

      {!backendReady && (
        <div className="integration-banner" role="note">
          <strong>Backend integration pending:</strong> No study-material endpoints are defined in{' '}
          <code>API_CONTRACT.md</code> yet. This interface is ready to connect via{' '}
          <code>apiFetch</code> once the backend routes are added.
        </div>
      )}

      <div className="page-card">
        <UploadMaterial
          onUpload={handleUpload}
          isSubmitting={isUploading}
          backendReady={Boolean(uploadMaterial)}
        />
      </div>

      <div className="page-card">
        <div className="section-header-row">
          <div>
            <h3 className="section-heading">Saved Study Materials</h3>
            <p className="section-subtext">
              Select a material to review its details or generate AI study aids.
            </p>
          </div>
          {loadMaterials && (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={fetchMaterials}
              disabled={isLoading}
            >
              Refresh
            </button>
          )}
        </div>

        {isLoading ? (
          <LoadingState
            title="Loading study materials…"
            message="Fetching your uploaded notes and documents."
          />
        ) : loadError ? (
          <ErrorState
            title={loadError.title}
            code={loadError.code}
            message={loadError.message}
            onRetry={loadMaterials ? fetchMaterials : undefined}
          />
        ) : materials.length === 0 ? (
          <EmptyState
            title="No study materials yet"
            description={
              backendReady
                ? 'Upload a document or paste your notes above to get started.'
                : 'Materials loaded from the backend will appear here once the study-material API endpoint is available.'
            }
          />
        ) : (
          <div className="materials-grid">
            {materials.map((item) => {
              const id = item.id ?? item.materialId ?? item.title
              return (
                <StudyMaterialCard
                  key={id}
                  material={item}
                  isSelected={selectedMaterialId != null && id === selectedMaterialId}
                  onSelect={onSelectMaterial}
                  onOpenAIContent={onOpenAIContent}
                />
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
