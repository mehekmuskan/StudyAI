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

/**
 * Displays a single study material item with available metadata and actions.
 */
export default function StudyMaterialCard({
  material,
  isSelected = false,
  onSelect,
  onOpenAIContent,
}) {
  const title = material.title || material.name || 'Untitled Material'
  const materialType = material.type || material.fileType || material.sourceType || null
  const formattedDate = formatDate(material.createdAt || material.uploadedAt || material.updatedAt)

  return (
    <article className={`material-card${isSelected ? ' material-card--selected' : ''}`}>
      <div className="material-card-top">
        <div className="material-card-heading">
          <h4 className="material-card-title">{title}</h4>
          {material.subject && <span className="meta-pill">{material.subject}</span>}
        </div>
        {materialType && <span className="meta-badge">{String(materialType).toUpperCase()}</span>}
      </div>

      {(material.fileName || formattedDate) && (
        <dl className="material-meta">
          {material.fileName && (
            <div className="material-meta-item">
              <dt>File</dt>
              <dd>{material.fileName}</dd>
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

      <div className="material-card-actions">
        {onSelect && (
          <button
            type="button"
            className={`btn ${isSelected ? 'btn--primary' : 'btn--secondary'}`}
            aria-pressed={isSelected}
            onClick={() => onSelect(material)}
          >
            {isSelected ? 'Selected' : 'Select Material'}
          </button>
        )}
        {onOpenAIContent && (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => onOpenAIContent(material)}
          >
            Open in AI Content
          </button>
        )}
      </div>
    </article>
  )
}
