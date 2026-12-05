/**
 * Displays an AI-generated summary for a selected study material.
 */
export default function SummaryCard({ summary }) {
  const isStringSummary = typeof summary === 'string'
  const content = isStringSummary ? summary : summary.content || summary.summary || summary.text
  const title = isStringSummary ? 'Generated Summary' : summary.title || 'Generated Summary'
  const style = isStringSummary ? null : summary.style
  const keyPoints = isStringSummary ? [] : summary.keyPoints || summary.key_points || []
  const concepts = isStringSummary ? [] : summary.concepts || []
  const takeaways = isStringSummary ? [] : summary.takeaways || []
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

      {concepts.length > 0 && (
        <div className="summary-keypoints">
          <h4 className="summary-keypoints-heading">Key Concepts</h4>
          <ul className="planned-list">
            {concepts.map((c, idx) => (
              <li key={`${idx}-${c.term}`}>
                <strong>{c.term}</strong>
                {c.definition ? `: ${c.definition}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}

      {takeaways.length > 0 && (
        <div className="summary-keypoints">
          <h4 className="summary-keypoints-heading">Exam Takeaways</h4>
          <ul className="planned-list">
            {takeaways.map((t, idx) => (
              <li key={`${idx}-${t}`}>{t}</li>
            ))}
          </ul>
        </div>
      )}
    </article>
  )
}
