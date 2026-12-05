function formatLocalDate(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function createDemoSchedule({
  examDate,
  dailyHours = 2,
  preferences = '',
  materials = [],
}) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const targetDate = new Date(`${examDate}T00:00:00`)

  if (Number.isNaN(targetDate.getTime())) {
    throw new Error('Please enter a valid exam date.')
  }

  if (targetDate < today) {
    throw new Error('Exam date cannot be in the past.')
  }

  const totalDays = Math.min(
    Math.floor((targetDate - today) / 86400000) + 1,
    14
  )

  const topics = materials.length
    ? materials.map((material) => ({
        title: material.title || 'Study Material',
        subject: material.subject || 'General Revision',
      }))
    : [{
        title: 'Core Concepts',
        subject: 'General Revision',
      }]

  const totalMinutes = Math.round(dailyHours * 60)

  const days = Array.from({ length: totalDays }, (_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() + index)

    const topic = topics[index % topics.length]
    const reviewMinutes = Math.round(totalMinutes * 0.6)
    const practiceMinutes = totalMinutes - reviewMinutes

    return {
      id: `demo-day-${index + 1}`,
      date: formatLocalDate(date),
      label: `Day ${index + 1}`,
      tasks: [
        {
          id: `demo-task-${index + 1}-1`,
          title: `Review: ${topic.title}`,
          subject: topic.subject,
          duration: `${reviewMinutes} min`,
          priority: index >= totalDays - 3 ? 'high' : 'medium',
          notes: 'Revise important concepts and make short notes.',
          completed: false,
          status: 'upcoming',
        },
        {
          id: `demo-task-${index + 1}-2`,
          title: `Practice questions: ${topic.title}`,
          subject: topic.subject,
          duration: `${practiceMinutes} min`,
          priority: 'medium',
          notes: preferences || 'Solve practice questions and review mistakes.',
          completed: false,
          status: 'upcoming',
        },
      ],
    }
  })

  return {
    examDate,
    days,
    isDemo: true,
    note: totalDays === 14
      ? 'Showing the next 14 days of your revision plan.'
      : 'Your revision plan runs until your exam date.',
  }
}
