export function buildDemoAnalytics(quizAttempts = [], schedule = null) {
  const attempts = Array.isArray(quizAttempts) ? quizAttempts : []

  const getPercentage = (attempt) => {
    if (typeof attempt.percentage === 'number') return attempt.percentage

    const score = Number(attempt.score)
    const total = Number(attempt.total)

    return total > 0 ? Math.round((score / total) * 100) : 0
  }

  const averageScore = attempts.length
    ? Math.round(
        attempts.reduce((sum, attempt) => sum + getPercentage(attempt), 0) /
          attempts.length
      )
    : null

  const topics = attempts.map((attempt, index) => ({
    id: `demo-topic-${index + 1}`,
    topic: attempt.topic || attempt.quizTitle || `Quiz ${index + 1}`,
    accuracy: getPercentage(attempt),
    attempts: 1,
  }))

  const weakTopics = topics
    .filter((topic) => topic.accuracy < 60)
    .map((topic) => ({
      topic: topic.topic,
      accuracy: topic.accuracy,
      recommendation: 'Review your study material and practise more questions.',
    }))

  const progressOverTime = attempts.map((attempt, index) => ({
    label: `Quiz ${index + 1}`,
    score: getPercentage(attempt),
    attempts: 1,
  }))

  const days = Array.isArray(schedule?.days) ? schedule.days : []
  const tasks = days.flatMap((day) => day.tasks || [])
  const completedTasks = tasks.filter(
    (task) => task.completed || task.status === 'completed'
  ).length

  return {
    overallScore: averageScore,
    quizAverage: averageScore,
    quizzesCompleted: attempts.length,
    progressOverTime,
    topicPerformance: topics,
    weakTopics,
    studySessionsCompleted: completedTasks,
    scheduleAdherence: tasks.length
      ? Math.round((completedTasks / tasks.length) * 100)
      : null,
    isDemo: true,
  }
}
