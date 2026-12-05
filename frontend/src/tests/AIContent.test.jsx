import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import AIContent from '../pages/AIContent'

const SAMPLE_MATERIALS = [
  { id: 'mat-1', title: 'Operating Systems Ch 1', subject: 'CS' },
]

describe('AIContent page', () => {
  it('renders Summary and Flashcards tabs and empty state by default', () => {
    render(<AIContent />)

    expect(screen.getByRole('heading', { level: 2, name: 'AI Content' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Summary' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: 'Flashcards' })).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByText('No summary generated yet')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: 'Flashcards' }))
    expect(screen.getByText('No flashcards generated yet')).toBeInTheDocument()
  })

  it('shows pending backend error when generating without wired AI endpoint', () => {
    render(<AIContent />)

    fireEvent.click(screen.getByRole('button', { name: /Generate Summary/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/Select a study material/i)
  })

  it('displays loading state and renders generated summary content', async () => {
    let resolveSummary
    const generateSummary = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveSummary = resolve
        })
    )

    render(
      <AIContent
        materials={SAMPLE_MATERIALS}
        selectedMaterialId="mat-1"
        generateSummary={generateSummary}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Generate Summary/i }))
    expect(screen.getByRole('status')).toHaveTextContent(/Generating summary/i)

    resolveSummary({
      title: 'OS Overview',
      style: 'Concise',
      content: 'An operating system manages hardware resources and provides services for programs.',
      keyPoints: ['Process scheduling', 'Memory management'],
    })

    expect(await screen.findByText('OS Overview')).toBeInTheDocument()
    expect(
      screen.getByText(/An operating system manages hardware resources/i)
    ).toBeInTheDocument()
    expect(screen.getByText('Process scheduling')).toBeInTheDocument()
  })

  it('generates flashcards and flips between front and back', async () => {
    const generateFlashcards = vi.fn().mockResolvedValue([
      {
        id: 'fc-1',
        front: 'What is a process?',
        back: 'A program in execution.',
        topic: 'Processes',
      },
    ])

    render(
      <AIContent
        materials={SAMPLE_MATERIALS}
        selectedMaterialId="mat-1"
        generateFlashcards={generateFlashcards}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Generate Flashcards/i }))

    expect(await screen.findByText('What is a process?')).toBeInTheDocument()
    expect(screen.getByText('Question')).toBeInTheDocument()

    const flipBtn = screen.getByRole('button', { name: 'Show Answer' })
    fireEvent.click(flipBtn)

    expect(screen.getByText('Answer')).toBeInTheDocument()
    expect(screen.getByText('A program in execution.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Show Question' }))
    expect(screen.getByText('What is a process?')).toBeInTheDocument()
  })

  it('displays error state and allows retrying when AI request fails', async () => {
    const generateSummary = vi
      .fn()
      .mockRejectedValueOnce(Object.assign(new Error('Upstream AI error'), { code: 'INTERNAL_ERROR' }))
      .mockResolvedValueOnce('Recovered summary output.')

    render(
      <AIContent
        materials={SAMPLE_MATERIALS}
        selectedMaterialId="mat-1"
        generateSummary={generateSummary}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Generate Summary/i }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Upstream AI error')
    expect(alert).toHaveTextContent('INTERNAL_ERROR')

    fireEvent.click(screen.getByRole('button', { name: /Try Again/i }))
    expect(await screen.findByText('Recovered summary output.')).toBeInTheDocument()
    expect(generateSummary).toHaveBeenCalledTimes(2)
  })
})
