import { useState } from 'react'

/**
 * Persistent responsive navigation sidebar/topbar for StudyAI.
 */
export default function Navbar({ items, activePage, onNavigate, apiStatus, currentUser = null }) {
  const [menuOpen, setMenuOpen] = useState(false)

  const handleSelect = (pageId) => {
    onNavigate(pageId)
    setMenuOpen(false)
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <div className="brand">
          <h1 className="brand-title">StudyAI</h1>
          <p className="brand-subtitle">AI-powered personalised learning platform.</p>
        </div>

        <button
          type="button"
          className="nav-toggle"
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          aria-label="Toggle navigation menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>
      </div>

      <nav
        id="primary-navigation"
        className={`nav-links${menuOpen ? ' nav-links--open' : ''}`}
        aria-label="Primary navigation"
      >
        {items.map((item) => {
          const isActive = item.id === activePage
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-link${isActive ? ' nav-link--active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => handleSelect(item.id)}
            >
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="sidebar-footer">
        {currentUser && (
          <p className="api-status" style={{ marginBottom: '0.35rem' }}>
            <strong>User:</strong> {currentUser.name || currentUser.email}
          </p>
        )}
        <p className="api-status">
          <strong>API:</strong> {apiStatus}
        </p>
      </div>
    </aside>
  )
}
