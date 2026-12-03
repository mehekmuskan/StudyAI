import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import Analytics from '../pages/Analytics'

const SAMPLE_ANALYTICS = {
  overallScore: 78,
  quizAverage: 82,
  quizzesCompleted: 6,
  scheduleAdherence: 85,
  progressOverTime: [
    { label: 'Week 1', score: 65, attempts: 2 },
    { label: 'Week 2', score: 78, attempts: 2 },
    { label: 'Week 3', score: 86, attempts: 2 },
  ],
  topicPerformance: [
    { id: 't1', topic: 'Cell Biology', subject: 'Biology', accuracy: 88, attempts: 4 },
    { id: 't2', topic: 'Organic Chemistry', subject: 'Chemistry', accuracy: 52, attempts: 3 },
  ],
  weakTopics: [
    {
      id: 'w1',
      topic: 'Organic Chemistry',
      accuracy: 52,
      recommendation: 'Review reaction mechanisms and complete a short practice quiz.',
    },
  ],
}

describe('Analytics page', () => {
  it('renders heading, pending integration notice, and empty state by default', () => {
    render(<Analytics />)

    expect(screen.getByRole('heading', { level: 2, name: 'Analytics' })).toBeInTheDocument()
    expect(screen.getByText(/Backend integration pending/i)).toBeInTheDocument()
    expect(screen.getByText('No analytics data available yet')).toBeInTheDocument()
  })

  it('shows loading state and renders analytics cards, trends, topics, and weak topics on success', async () => {
    let resolveLoad
    const loadAnalytics = vi.fn(
      () =>
        new Promise((resolve) => {
          resolveLoad = resolve
        })
    )
    const onNavigate = vi.fn()

    render(<Analytics loadAnalytics={loadAnalytics} onNavigate={onNavigate} />)
    expect(screen.getByRole('status')).toHaveTextContent(/Loading performance analytics/i)

    resolveLoad(SAMPLE_ANALYTICS)

    const kpiGrid = await screen.findByLabelText('Performance overview metrics')
    expect(within(kpiGrid).getByText('Overall Performance')).toBeInTheDocument()
    expect(within(kpiGrid).getByText('78%')).toBeInTheDocument()
    expect(within(kpiGrid).getByText('82%')).toBeInTheDocument()
    expect(within(kpiGrid).getByText('Based on 6 completed quizzes')).toBeInTheDocument()
    expect(within(kpiGrid).getByText('85%')).toBeInTheDocument()

    // Progress over time
    const trendList = screen.getByRole('list', { name: /Progress over time/i })
    expect(within(trendList).getByText('Week 1')).toBeInTheDocument()
    expect(within(trendList).getByText('65%')).toBeInTheDocument()
    expect(within(trendList).getByText('Week 3')).toBeInTheDocument()

    // Topic-wise table
    const table = screen.getByRole('table')
    expect(within(table).getByText('Cell Biology')).toBeInTheDocument()
    expect(within(table).getByText('Strong')).toBeInTheDocument()
    expect(within(table).getByText('Needs Review')).toBeInTheDocument()

    // Weak topics and navigation action
    expect(
      screen.getByText('Review reaction mechanisms and complete a short practice quiz.')
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Practice Weak Topics in Quiz/i }))
    expect(onNavigate).toHaveBeenCalledWith('quiz')
  })

  it('shows empty state when backend returns empty analytics data', async () => {
    const loadAnalytics = vi.fn().mockResolvedValue({
      progressOverTime: [],
      topicPerformance: [],
      weakTopics: [],
    })

    render(<Analytics loadAnalytics={loadAnalytics} />)

    expect(await screen.findByText('No analytics data available yet')).toBeInTheDocument()
  })

  it('shows error state and retries when loadAnalytics fails', async () => {
    const loadAnalytics = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error('Analytics unavailable'), { code: 'INTERNAL_ERROR' })
      )
      .mockResolvedValueOnce(SAMPLE_ANALYTICS)

    render(<Analytics loadAnalytics={loadAnalytics} />)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Analytics unavailable')
    expect(alert).toHaveTextContent('INTERNAL_ERROR')

    fireEvent.click(screen.getByRole('button', { name: /Try Again/i }))
    await waitFor(() => {
      expect(screen.getByText('Overall Performance')).toBeInTheDocument()
    })
    expect(loadAnalytics).toHaveBeenCalledTimes(2)
  })
})
