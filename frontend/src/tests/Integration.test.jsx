import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import App from '../App'

afterEach(() => vi.restoreAllMocks())

describe('Frontend-Backend integration shell', () => {
  it('displays live health metadata on Dashboard and allows refreshing after failure', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('Connection refused'))
      .mockResolvedValueOnce({
        status: 200,
        json: async () => ({
          success: true,
          data: { service: 'StudyAI API', status: 'ok' },
        }),
      })

    render(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not connect to the Flask API/i)

    fireEvent.click(screen.getByRole('button', { name: /Try Again/i }))

    await waitFor(() => {
      expect(screen.getByText('StudyAI API')).toBeInTheDocument()
    })
    expect(screen.getByText('Online')).toBeInTheDocument()
    expect(screen.getByText('ok')).toBeInTheDocument()
    expect(fetchSpy).toHaveBeenCalledTimes(2)
    expect(fetchSpy).toHaveBeenCalledWith('/api/health', expect.any(Object))
  })
})
