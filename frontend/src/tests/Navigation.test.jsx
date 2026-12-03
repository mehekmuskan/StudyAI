import { render, screen, fireEvent, within } from '@testing-library/react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import App from '../App'

afterEach(() => vi.restoreAllMocks())

const mockHealth = () =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    json: async () => ({ success: true, data: { status: 'ok', service: 'StudyAI API' } }),
  })

describe('Application navigation', () => {
  it('renders all six primary navigation items and defaults to Dashboard', async () => {
    mockHealth()
    render(<App />)

    const nav = screen.getByRole('navigation', { name: /primary navigation/i })
    const expectedLabels = [
      'Dashboard',
      'Study Material',
      'AI Content',
      'Quiz',
      'Adaptive Schedule',
      'Analytics',
    ]

    for (const label of expectedLabels) {
      expect(within(nav).getByRole('button', { name: label })).toBeInTheDocument()
    }

    expect(within(nav).getByRole('button', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('heading', { level: 2, name: 'Dashboard' })).toBeInTheDocument()
    expect(await screen.findByText(/Backend connected/)).toBeInTheDocument()
  })

  it('switches pages and updates active navigation state when nav items are clicked', async () => {
    mockHealth()
    render(<App />)

    const nav = screen.getByRole('navigation', { name: /primary navigation/i })
    const targets = ['Study Material', 'AI Content', 'Quiz', 'Adaptive Schedule', 'Analytics', 'Dashboard']

    for (const label of targets) {
      const navButton = within(nav).getByRole('button', { name: label })
      fireEvent.click(navButton)

      expect(screen.getByRole('heading', { level: 2, name: label })).toBeInTheDocument()
      expect(navButton).toHaveAttribute('aria-current', 'page')
    }

    expect(await screen.findByText(/Backend connected/)).toBeInTheDocument()
  })

  it('navigates from Dashboard quick-access module cards', async () => {
    mockHealth()
    render(<App />)

    const main = screen.getByRole('main')
    fireEvent.click(within(main).getByRole('button', { name: /^Quiz\b/i }))

    expect(screen.getByRole('heading', { level: 2, name: 'Quiz' })).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: /primary navigation/i })
    expect(within(nav).getByRole('button', { name: 'Quiz' })).toHaveAttribute('aria-current', 'page')
    expect(await screen.findByText(/Backend connected/)).toBeInTheDocument()
  })

  it('toggles the responsive mobile navigation menu', async () => {
    mockHealth()
    render(<App />)

    const toggleButton = screen.getByRole('button', { name: /toggle navigation menu/i })
    const nav = screen.getByRole('navigation', { name: /primary navigation/i })

    expect(toggleButton).toHaveAttribute('aria-expanded', 'false')
    expect(nav).not.toHaveClass('nav-links--open')

    fireEvent.click(toggleButton)
    expect(toggleButton).toHaveAttribute('aria-expanded', 'true')
    expect(nav).toHaveClass('nav-links--open')

    fireEvent.click(within(nav).getByRole('button', { name: 'Analytics' }))
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false')
    expect(nav).not.toHaveClass('nav-links--open')
    expect(await screen.findByText(/Backend connected/)).toBeInTheDocument()
  })
})
