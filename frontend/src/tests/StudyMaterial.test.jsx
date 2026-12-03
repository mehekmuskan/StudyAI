import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import StudyMaterial from '../pages/StudyMaterial'

describe('StudyMaterial page', () => {
  it('renders heading, upload form, pending notice, and empty state without backend handlers', () => {
    render(<StudyMaterial />)

    expect(screen.getByRole('heading', { level: 2, name: 'Study Material' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Title/i)).toBeInTheDocument()
    expect(screen.getByText(/Backend integration pending/i)).toBeInTheDocument()
    expect(screen.getByText('No study materials yet')).toBeInTheDocument()
  })

  it('shows validation error when submitting without a title', () => {
    render(<StudyMaterial />)

    fireEvent.click(screen.getByRole('button', { name: /Upload Study Material/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Please enter a title/i)
  })

  it('shows loading state and renders material cards when loadMaterials resolves', async () => {
    let resolveLoad
    const loadMaterials = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve
        })
    )

    render(<StudyMaterial loadMaterials={loadMaterials} />)
    expect(screen.getByRole('status')).toHaveTextContent(/Loading study materials/i)

    resolveLoad([
      {
        id: 'mat-1',
        title: 'Cell Biology Notes',
        subject: 'Biology',
        type: 'pdf',
        fileName: 'cells.pdf',
        createdAt: '2026-11-15T10:00:00Z',
      },
    ])

    expect(await screen.findByText('Cell Biology Notes')).toBeInTheDocument()
    expect(screen.getByText('Biology')).toBeInTheDocument()
    expect(screen.getByText('PDF')).toBeInTheDocument()
    expect(screen.getByText('cells.pdf')).toBeInTheDocument()
  })

  it('shows error state and retries loading when loadMaterials rejects', async () => {
    const loadMaterials = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce([{ id: 'mat-2', title: 'Linear Algebra', type: 'txt' }])

    render(<StudyMaterial loadMaterials={loadMaterials} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable')

    fireEvent.click(screen.getByRole('button', { name: /Try Again/i }))
    await waitFor(() => {
      expect(screen.getByText('Linear Algebra')).toBeInTheDocument()
    })
    expect(loadMaterials).toHaveBeenCalledTimes(2)
  })

  it('submits pasted study notes via uploadMaterial and adds the new material card', async () => {
    const uploadMaterial = vi.fn().mockResolvedValue({
      id: 'mat-3',
      title: 'Thermodynamics Ch 2',
      subject: 'Physics',
      type: 'text',
    })

    render(<StudyMaterial uploadMaterial={uploadMaterial} />)

    fireEvent.click(screen.getByRole('button', { name: /Paste Notes/i }))
    fireEvent.change(screen.getByLabelText(/Title/i), {
      target: { value: 'Thermodynamics Ch 2' },
    })
    fireEvent.change(screen.getByLabelText(/Subject/i), {
      target: { value: 'Physics' },
    })
    fireEvent.change(screen.getByLabelText(/Study Notes/i), {
      target: { value: 'First law of thermodynamics states energy is conserved.' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Upload Study Material/i }))

    expect(await screen.findByText('Thermodynamics Ch 2')).toBeInTheDocument()
    expect(uploadMaterial).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Thermodynamics Ch 2',
        subject: 'Physics',
        mode: 'text',
      })
    )
  })
})
