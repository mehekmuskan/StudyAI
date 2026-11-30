import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import App from '../App'

afterEach(() => vi.restoreAllMocks())

// Helper: mock fetch with the real API envelope shape
const mockHealth = (overrides = {}) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    json: async () => ({ success: true, data: { status: 'ok', service: 'StudyAI API' }, ...overrides }),
  })

describe('App', () => {
  it('renders the StudyAI heading', () => {
    mockHealth()
    render(<App />)
    expect(screen.getByText('StudyAI')).toBeInTheDocument()
  })

  it('shows checking state before fetch resolves', () => {
    vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(() => {})) // never resolves
    render(<App />)
    expect(screen.getByText(/checking/)).toBeInTheDocument()
  })

  it('shows backend-connected after a successful health check', async () => {
    mockHealth()
    render(<App />)
    expect(await screen.findByText(/Backend connected/)).toBeInTheDocument()
  })

  it('shows unexpected response when success=false', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: async () => ({ success: false, error: { code: 'INTERNAL_ERROR', message: 'oops' } }),
    })
    render(<App />)
    expect(await screen.findByText(/Unexpected response/)).toBeInTheDocument()
  })

  it('shows unexpected response when data.status is not ok', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: async () => ({ success: true, data: { status: 'degraded' } }),
    })
    render(<App />)
    expect(await screen.findByText(/Unexpected response/)).toBeInTheDocument()
  })

  it('shows unreachable when fetch throws', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'))
    render(<App />)
    expect(await screen.findByText(/Backend unreachable/)).toBeInTheDocument()
  })
})
