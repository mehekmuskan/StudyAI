import { useState } from 'react'

function formatDate(value) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

function formatFileSize(bytes) {
  if (typeof bytes !== 'number' || Number.isNaN(bytes) || bytes < 0) return null
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

/**
 * Displays a single study material item with available metadata, selection, AI shortcut, and delete confirmation.
 */
export default function StudyMaterialCard({
  material,
  isSelected = false,
  isDeleting = false,
  onSelect,
  onOpenAIContent,
  onDelete,
}) {
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  const title = material.title || material.name || 'Untitled Material'
  const materialType = material.type || material.fileType || material.sourceType || null
  const formattedDate = formatDate(material.createdAt || material.uploadedAt || material.updatedAt)
  const formattedSize = formatFileSize(material.fileSize)

  const handleConfirmDelete = async () => {
    if (!onDelete) return
    try {
      await onDelete(material)
      setConfirmingDelete(false)
    } catch {
      // Keep confirmation closed or allow parent ErrorState to display the failure
      setConfirmingDelete(false)
    }
  }

  return (
    <article className={`material-card${isSelected ? ' material-card--selected' : ''}`}>
      <div className="material-card-top">
        <div className="material-card-heading">
          <h4 className="material-card-title">{title}</h4>
          {material.subject && <span className="meta-pill">{material.subject}</span>}
        </div>
        {materialType && <span className="meta-badge">{String(materialType).toUpperCase()}</span>}
      </div>

      {(material.fileName || formattedSize || formattedDate) && (
        <dl className="material-meta">
          {material.fileName && (
            <div className="material-meta-item">
              <dt>File</dt>
              <dd>{material.fileName}</dd>
            </div>
          )}
          {formattedSize && (
            <div className="material-meta-item">
              <dt>Size</dt>
              <dd>{formattedSize}</dd>
            </div>
          )}
          {formattedDate && (
            <div className="material-meta-item">
              <dt>Added</dt>
              <dd>{formattedDate}</dd>
            </div>
          )}
        </dl>
      )}

      {(material.description || material.excerpt) && (
        <p className="material-card-preview">{material.description || material.excerpt}</p>
      )}

      {material.processingNote && (
        <p className="material-status-note">{material.processingNote}</p>
      )}

      {confirmingDelete ? (
        <div className="material-delete-confirm" role="group" aria-label={`Confirm delete ${title}`}>
          <p className="material-delete-prompt">Delete this study material?</p>
          <div className="material-delete-actions">
            <button
              type="button"
              className="btn btn--danger"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
            >
              {isDeleting ? 'Deleting…' : 'Confirm Delete'}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setConfirmingDelete(false)}
              disabled={isDeleting}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="material-card-actions">
          {onSelect && (
            <button
              type="button"
              className={`btn ${isSelected ? 'btn--primary' : 'btn--secondary'}`}
              aria-pressed={isSelected}
              onClick={() => onSelect(material)}
              disabled={isDeleting}
            >
              {isSelected ? 'Selected' : 'Select Material'}
            </button>
          )}
          {onOpenAIContent && (
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => onOpenAIContent(material)}
              disabled={isDeleting}
            >
              Open in AI Content
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              className="btn btn--ghost btn--danger-text"
              aria-label={`Delete ${title}`}
              onClick={() => setConfirmingDelete(true)}
              disabled={isDeleting}
            >
              Delete
            </button>
          )}
        </div>
      )}
    </article>
  )
}
