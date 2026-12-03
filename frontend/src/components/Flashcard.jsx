import { useState } from 'react'

/**
 * Interactive flashcard with front (question) and back (answer) flip/reveal toggle.
 */
export default function Flashcard({ card, index, total }) {
  const [isFlipped, setIsFlipped] = useState(false)

  const frontText = card.front ?? card.question ?? ''
  const backText = card.back ?? card.answer ?? ''
  const topic = card.topic ?? card.tag ?? null
  const hint = card.hint ?? null

  return (
    <article className={`flashcard${isFlipped ? ' flashcard--flipped' : ''}`}>
      <div className="flashcard-top">
        <span className="flashcard-side-label">
          {isFlipped ? 'Answer' : 'Question'}
        </span>
        <div className="flashcard-meta">
          {topic && <span className="meta-pill">{topic}</span>}
          {typeof index === 'number' && typeof total === 'number' && (
            <span className="flashcard-counter">
              {index + 1} / {total}
            </span>
          )}
        </div>
      </div>

      <div className="flashcard-body">
        <p className="flashcard-text">{isFlipped ? backText : frontText}</p>
        {!isFlipped && hint && <p className="flashcard-hint">Hint: {hint}</p>}
      </div>

      <div className="flashcard-footer">
        <button
          type="button"
          className="btn btn--secondary flashcard-flip-btn"
          aria-pressed={isFlipped}
          onClick={() => setIsFlipped((prev) => !prev)}
        >
          {isFlipped ? 'Show Question' : 'Show Answer'}
        </button>
      </div>
    </article>
  )
}
