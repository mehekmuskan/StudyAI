import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import AdaptiveSchedule from '../pages/AdaptiveSchedule'

const SAMPLE_SCHEDULE = {
  examDate: '2026-12-20',
  days: [
    {
      id: 'day-1',
      date: '2026-12-10',
      label: 'Day 1',
      tasks: [
        {
          id: 't1',
          title: 'Review Cell Division',
          subject: 'Biology',
          durationMinutes: 45,
          completed: true,
          status: 'completed',
        },
        {
          id: 't2',
          title: 'Practice Genetics Quiz',
          subject: 'Biology',
          durationMinutes: 30,
          completed: false,
          status: 'upcoming',
        },
      ],
    },
  ],
}

describe('AdaptiveSchedule page', () => {
  it('renders heading, form inputs, demo notice, and empty state by default', () => {
    render(<AdaptiveSchedule />)

    expect(screen.getByRole('heading', { level: 2, name: 'Adaptive Schedule' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Exam Date/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/Daily Study Hours/i)).toBeInTheDocument()
    expect(screen.getByText(/Demo mode/i)).toBeInTheDocument()
    expect(screen.getByText('No study schedule yet')).toBeInTheDocument()
  })

  it('validates missing exam date and generates a local demo schedule', async () => {
    render(<AdaptiveSchedule />)

    fireEvent.change(screen.getByLabelText(/Exam Date/i), {
      target: { value: '' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Generate Adaptive Schedule/i }))
    expect(screen.getByRole('alert')).toHaveTextContent(/target exam date/i)

    fireEvent.change(screen.getByLabelText(/Exam Date/i), {
      target: { value: '2026-12-20' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Generate Adaptive Schedule/i }))

    expect(await screen.findByText('Schedule Progress')).toBeInTheDocument()
    expect(screen.getByText('Day 1')).toBeInTheDocument()
  })

  it('generates and displays day-by-day schedule, task progress, and task toggling', async () => {
    const generateSchedule = vi.fn().mockResolvedValue(SAMPLE_SCHEDULE)
    const toggleTaskStatus = vi.fn().mockResolvedValue(null)

    render(
      <AdaptiveSchedule
        generateSchedule={generateSchedule}
        toggleTaskStatus={toggleTaskStatus}
      />
    )

    fireEvent.change(screen.getByLabelText(/Exam Date/i), {
      target: { value: '2026-12-20' },
    })
    fireEvent.change(screen.getByLabelText(/Daily Study Hours/i), {
      target: { value: '2' },
    })
    fireEvent.change(screen.getByLabelText(/Study Preferences/i), {
      target: { value: 'Focus on weak topics' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Generate Adaptive Schedule/i }))

    expect(await screen.findByText('Schedule Progress')).toBeInTheDocument()
    expect(screen.getByText('1 / 2 tasks completed (50%)')).toBeInTheDocument()
    expect(screen.getByText(/Next upcoming task:/i)).toBeInTheDocument()
    expect(screen.getByText('Day 1')).toBeInTheDocument()

    const taskList = screen.getByRole('list')
    expect(within(taskList).getByText('Review Cell Division')).toBeInTheDocument()
    expect(within(taskList).getByText('Practice Genetics Quiz')).toBeInTheDocument()

    expect(generateSchedule).toHaveBeenCalledWith({
      examDate: '2026-12-20',
      dailyHours: 2,
      preferences: 'Focus on weak topics',
    })

    fireEvent.click(screen.getByRole('button', { name: 'Mark Completed' }))
    await waitFor(() => {
      expect(screen.getByText('2 / 2 tasks completed (100%)')).toBeInTheDocument()
    })
    expect(toggleTaskStatus).toHaveBeenCalledWith(
      expect.objectContaining({ id: 't2' }),
      true
    )
  })

  it('shows loading and error states with retry when loadSchedule fails', async () => {
    let rejectFirst
    const loadSchedule = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((_, reject) => {
            rejectFirst = reject
          })
      )
      .mockResolvedValueOnce(SAMPLE_SCHEDULE)

    render(<AdaptiveSchedule loadSchedule={loadSchedule} />)
    expect(screen.getByRole('status')).toHaveTextContent(/Loading study schedule/i)

    rejectFirst(Object.assign(new Error('Schedule fetch error'), { code: 'INTERNAL_ERROR' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Schedule fetch error')
    expect(alert).toHaveTextContent('INTERNAL_ERROR')

    fireEvent.click(screen.getByRole('button', { name: /Try Again/i }))
    expect(await screen.findByText('Day 1')).toBeInTheDocument()
    expect(loadSchedule).toHaveBeenCalledTimes(2)
  })
})
