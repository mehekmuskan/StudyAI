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
    expect(screen.getByRole('status')).toHaveTextContent(/Study material uploaded/i)
    expect(uploadMaterial).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Thermodynamics Ch 2',
        subject: 'Physics',
        mode: 'text',
      })
    )
  })

  it('validates unsupported file types and oversized files', () => {
    render(<StudyMaterial uploadMaterial={vi.fn()} />)

    const fileInput = screen.getByLabelText(/Study Document/i)

    fireEvent.change(screen.getByLabelText(/Title/i), {
      target: { value: 'Invalid Doc' },
    })
    const badFile = new File(['hello'], 'slides.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })
    fireEvent.change(fileInput, { target: { files: [badFile] } })
    fireEvent.click(screen.getByRole('button', { name: /Upload Study Material/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Unsupported file type/i)

    const oversizedFile = new File(['x'], 'huge.pdf', { type: 'application/pdf' })
    Object.defineProperty(oversizedFile, 'size', { value: 11 * 1024 * 1024 })
    fireEvent.change(fileInput, { target: { files: [oversizedFile] } })
    fireEvent.click(screen.getByRole('button', { name: /Upload Study Material/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/exceeds the 10 MB/i)
  })

  it('uploads valid PDF/TXT/MD files and resets the file input after submission', async () => {
    const uploadMaterial = vi.fn().mockResolvedValue({
      id: 'mat-4',
      title: 'Algorithms Lecture 1',
      subject: 'CS',
      type: 'md',
      fileName: 'lecture1.md',
      fileSize: 24,
      createdAt: '2026-12-01T10:00:00Z',
    })

    render(<StudyMaterial uploadMaterial={uploadMaterial} />)

    const fileInput = screen.getByLabelText(/Study Document/i)
    const mdFile = new File(['# Big-O Notation\nBasics'], 'lecture1.md', {
      type: 'text/markdown',
    })

    fireEvent.change(screen.getByLabelText(/Title/i), {
      target: { value: 'Algorithms Lecture 1' },
    })
    fireEvent.change(screen.getByLabelText(/Subject/i), {
      target: { value: 'CS' },
    })
    fireEvent.change(fileInput, { target: { files: [mdFile] } })
    expect(screen.getByText(/Selected file: lecture1\.md/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Upload Study Material/i }))

    expect(await screen.findByText('Algorithms Lecture 1')).toBeInTheDocument()
    expect(screen.getByText('lecture1.md')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(/Study material uploaded/i)
    expect(fileInput.value).toBe('')
    expect(screen.queryByText(/Selected file:/i)).not.toBeInTheDocument()
  })

  it('supports selecting a material, opening in AI Content, and deleting with confirmation', async () => {
    const onSelectMaterial = vi.fn()
    const onOpenAIContent = vi.fn()
    const deleteMaterial = vi.fn().mockResolvedValue(null)

    render(
      <StudyMaterial
        materials={[
          {
            id: 'mat-5',
            title: 'Quantum Mechanics',
            subject: 'Physics',
            type: 'pdf',
            fileName: 'quantum.pdf',
            createdAt: '2026-12-02T10:00:00Z',
          },
        ]}
        onSelectMaterial={onSelectMaterial}
        onOpenAIContent={onOpenAIContent}
        deleteMaterial={deleteMaterial}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: 'Select Material' }))
    expect(onSelectMaterial).toHaveBeenCalledWith(expect.objectContaining({ id: 'mat-5' }))

    fireEvent.click(screen.getByRole('button', { name: 'Open in AI Content' }))
    expect(onOpenAIContent).toHaveBeenCalledWith(expect.objectContaining({ id: 'mat-5' }))

    // Open delete confirmation and cancel first
    fireEvent.click(screen.getByRole('button', { name: 'Delete Quantum Mechanics' }))
    expect(screen.getByText('Delete this study material?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByText('Delete this study material?')).not.toBeInTheDocument()
    expect(deleteMaterial).not.toHaveBeenCalled()

    // Confirm delete
    fireEvent.click(screen.getByRole('button', { name: 'Delete Quantum Mechanics' }))
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }))

        expect(deleteMaterial).toHaveBeenCalledWith('mat-5', expect.objectContaining({ id: 'mat-5' }))
    expect(await screen.findByRole('status')).toHaveTextContent(/Study material deleted/i)
  })
})
