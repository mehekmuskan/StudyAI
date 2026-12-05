import { useState, useEffect, useCallback } from 'react'
import UploadMaterial from '../components/UploadMaterial'
import StudyMaterialCard from '../components/StudyMaterialCard'
import LoadingState from '../components/LoadingState'
import EmptyState from '../components/EmptyState'
import ErrorState from '../components/ErrorState'

function getMaterialId(item) {
  return item?.id ?? item?.materialId ?? item?.title
}

/**
 * Study Material workspace page: upload/paste notes, manage saved materials, and open in AI Content.
 * Ready to connect to backend endpoints once defined in API_CONTRACT.md.
 */
export default function StudyMaterial({
  materials: controlledMaterials,
  selectedMaterialId = null,
  onSelectMaterial,
  onOpenAIContent,
  loadMaterials,
  uploadMaterial,
  deleteMaterial,
  isDemoMode = false,
}) {
  const [materials, setMaterials] = useState(controlledMaterials ?? [])
  const [localSelectedId, setLocalSelectedId] = useState(null)
  const [isLoading, setIsLoading] = useState(Boolean(loadMaterials))
  const [isUploading, setIsUploading] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [actionError, setActionError] = useState(null)
  const [successMessage, setSuccessMessage] = useState(null)

  useEffect(() => {
    if (controlledMaterials !== undefined) {
      setMaterials(controlledMaterials)
    }
  }, [controlledMaterials])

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

  const effectiveSelectedId =
    selectedMaterialId != null && selectedMaterialId !== '' ? selectedMaterialId : localSelectedId

  const selectedMaterial =
    materials.find((item) => getMaterialId(item) === effectiveSelectedId) ?? null

  const handleSelect = (material) => {
    const id = getMaterialId(material)
    if (onSelectMaterial) {
      onSelectMaterial(material)
    } else {
      setLocalSelectedId(id)
    }
  }

  const handleUpload = uploadMaterial
    ? async (payload) => {
        setIsUploading(true)
        setActionError(null)
        setSuccessMessage(null)
        try {
          const created = await uploadMaterial(payload)
          if (created) {
            if (controlledMaterials === undefined) {
              setMaterials((prev) => [created, ...prev])
            }
            setSuccessMessage({
              title: isDemoMode ? 'Added to local demo library' : 'Study material uploaded',
              message:
                created.processingNote ||
                `"${created.title || payload.title}" is ready to select or open in AI Content.`,
            })
          }
          return created
        } finally {
          setIsUploading(false)
        }
      }
    : undefined

  const handleDelete = async (material) => {
    const id = getMaterialId(material)
    setDeletingId(id)
    setActionError(null)
    setSuccessMessage(null)
    try {
      if (deleteMaterial) {
        await deleteMaterial(id, material)
      }
      if (controlledMaterials === undefined) {
        setMaterials((prev) => prev.filter((item) => getMaterialId(item) !== id))
      }
      if (effectiveSelectedId === id) {
        if (onSelectMaterial) {
          onSelectMaterial(null)
        } else {
          setLocalSelectedId(null)
        }
      }
      setSuccessMessage({
        title: 'Study material deleted',
        message: `"${material.title || material.name || 'Material'}" has been removed.`,
      })
    } catch (err) {
      setActionError({
        title: 'Unable to delete study material',
        code: err?.code,
        message: err?.message || 'Failed to remove the selected study material.',
      })
      throw err
    } finally {
      setDeletingId(null)
    }
  }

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

      {isDemoMode ? (
        <div className="integration-banner" role="note">
          <strong>Local Demo Mode (Backend Pending):</strong> Backend <code>/api/materials</code>{' '}
          endpoints are not implemented yet. Materials added here are kept temporarily in browser
          memory—TXT and MD files show a local preview, while PDF text extraction requires backend
          processing.
        </div>
      ) : (
        !backendReady && (
          <div className="integration-banner" role="note">
            <strong>Backend integration pending:</strong> No study-material endpoints are defined in{' '}
            <code>API_CONTRACT.md</code> yet. This interface is ready to connect via{' '}
            <code>apiFetch</code> once the backend routes are added.
          </div>
        )
      )}

      {successMessage && (
        <div className="state-box state-box--success" role="status" aria-live="polite">
          <div className="state-box-content">
            <p className="state-title">{successMessage.title}</p>
            {successMessage.message && <p className="state-message">{successMessage.message}</p>}
          </div>
          <div className="state-actions">
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setSuccessMessage(null)}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="page-card">
        <UploadMaterial
          onUpload={handleUpload}
          isSubmitting={isUploading}
          backendReady={Boolean(uploadMaterial)}
          isDemoMode={isDemoMode}
        />
        {isUploading && (
          <div className="upload-progress-region">
            <LoadingState
              title="Processing study material…"
              message={
                isDemoMode
                  ? 'Validating input and saving to your local demo workspace.'
                  : 'Uploading and processing your study material.'
              }
            />
          </div>
        )}
      </div>

      <div className="page-card">
        <div className="section-header-row">
          <div>
            <h3 className="section-heading">Saved Study Materials</h3>
            <p className="section-subtext">
              Select a material to review its details or open it in AI Content.
            </p>
          </div>
          <div className="section-header-actions">
            {selectedMaterial && onOpenAIContent && (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => onOpenAIContent(selectedMaterial)}
              >
                Open Selected in AI Content
              </button>
            )}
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
        </div>

        {actionError && (
          <div className="section-alert-spacing">
            <ErrorState
              title={actionError.title}
              code={actionError.code}
              message={actionError.message}
              onDismiss={() => setActionError(null)}
            />
          </div>
        )}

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
                ? 'Upload a PDF, TXT, or MD document or paste your notes above to get started.'
                : 'Materials loaded from the backend will appear here once the study-material API endpoint is available.'
            }
          />
        ) : (
          <div className="materials-grid">
            {materials.map((item) => {
              const id = getMaterialId(item)
              return (
                <StudyMaterialCard
                  key={id}
                  material={item}
                  isSelected={effectiveSelectedId != null && id === effectiveSelectedId}
                  isDeleting={deletingId === id}
                  onSelect={handleSelect}
                  onOpenAIContent={onOpenAIContent}
                  onDelete={handleDelete}
                />
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}
