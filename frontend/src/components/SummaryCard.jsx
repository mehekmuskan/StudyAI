/**
 * Displays an AI-generated summary for a selected study material.
 */
export default function SummaryCard({ summary }) {
  const isStringSummary = typeof summary === 'string'
  const content = isStringSummary ? summary : summary.content || summary.summary || summary.text
  const title = isStringSummary ? 'Generated Summary' : summary.title || 'Generated Summary'
  const style = isStringSummary ? null : summary.style
  const keyPoints = isStringSummary ? [] : summary.keyPoints || summary.key_points || []
  const materialTitle = isStringSummary ? null : summary.materialTitle

  return (
    <article className="summary-card">
      <header className="summary-card-header">
        <div>
          <h3 className="section-heading">{title}</h3>
          {materialTitle && <p className="section-subtext">Source: {materialTitle}</p>}
        </div>
        {style && <span className="meta-badge">{style}</span>}
      </header>

      {content && <p className="summary-body">{content}</p>}

      {keyPoints.length > 0 && (
        <div className="summary-keypoints">
          <h4 className="summary-keypoints-heading">Key Takeaways</h4>
          <ul className="planned-list">
            {keyPoints.map((point, idx) => (
              <li key={`${idx}-${point}`}>{point}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  )
}
