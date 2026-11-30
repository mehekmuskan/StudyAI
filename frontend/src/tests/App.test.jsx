import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import App from '../App'

afterEach(() => vi.restoreAllMocks())

describe('App', () => {
  it('renders the StudyAI heading', () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: async () => ({ status: 'ok' }),
    })
    render(<App />)
    expect(screen.getByText('StudyAI')).toBeInTheDocument()
  })

  it('shows backend-connected after a successful health check', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      json: async () => ({ status: 'ok' }),
    })
    render(<App />)
    expect(await screen.findByText(/Backend connected/)).toBeInTheDocument()
  })

  it('shows unreachable when fetch fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network error'))
    render(<App />)
    expect(await screen.findByText(/Backend unreachable/)).toBeInTheDocument()
  })
})
