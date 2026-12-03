/**
 * Reusable layout shell for placeholder workspace pages before feature integration.
 */
export default function PagePlaceholder({ title, subtitle, description, plannedFeatures, children }) {
  return (
    <section className="page-section" aria-labelledby="page-heading">
      <header className="page-header">
        <span className="page-badge">Workspace Module</span>
        <h2 id="page-heading" className="page-title">
          {title}
        </h2>
        <p className="page-subtitle">{subtitle}</p>
      </header>

      <div className="page-card">
        <p className="page-description">{description}</p>

        {plannedFeatures?.length > 0 && (
          <div className="planned-block">
            <h3 className="planned-heading">Planned in this section</h3>
            <ul className="planned-list">
              {plannedFeatures.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {children}
    </section>
  )
}
