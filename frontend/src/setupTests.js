import '@testing-library/jest-dom'

// Suppress React act() warnings in tests that assert intermediate states.
// These are cosmetic and do not affect correctness.
const _consoleError = console.error.bind(console)
console.error = (...args) => {
  if (typeof args[0] === 'string' && args[0].includes('not wrapped in act')) return
  _consoleError(...args)
}
