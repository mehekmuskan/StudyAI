import { useState } from 'react'
import ErrorState from './ErrorState'

/**
 * Form component for submitting study notes or documents when a backend upload handler is wired.
 */
export default function UploadMaterial({
  onUpload,
  isSubmitting = false,
  backendReady = false,
}) {
  const [inputMode, setInputMode] = useState('file')
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [notesText, setNotesText] = useState('')
  const [formError, setFormError] = useState(null)

  const handleModeChange = (mode) => {
    setInputMode(mode)
    setFormError(null)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setFormError(null)

    const trimmedTitle = title.trim()
    if (!trimmedTitle) {
      setFormError({
        title: 'Missing required field',
        message: 'Please enter a title for your study material.',
      })
      return
    }

    if (inputMode === 'file' && !selectedFile) {
      setFormError({
        title: 'No file selected',
        message: 'Please choose a PDF, Markdown, or TXT file to upload, or switch to Paste Notes.',
      })
      return
    }

    if (inputMode === 'text' && !notesText.trim()) {
      setFormError({
        title: 'Missing study notes',
        message: 'Please paste your study notes before submitting.',
      })
      return
    }

    if (!onUpload) {
      setFormError({
        title: 'Backend endpoint not available',
        message:
          'Study material upload cannot be submitted yet because no upload endpoint is defined in API_CONTRACT.md.',
      })
      return
    }

    try {
      await onUpload({
        title: trimmedTitle,
        subject: subject.trim(),
        mode: inputMode,
        file: inputMode === 'file' ? selectedFile : null,
        content: inputMode === 'text' ? notesText.trim() : '',
      })
      setTitle('')
      setSubject('')
      setSelectedFile(null)
      setNotesText('')
    } catch (err) {
      setFormError({
        title: 'Upload failed',
        code: err?.code,
        message: err?.message || 'Unable to upload study material.',
      })
    }
  }

  return (
    <form className="upload-form" onSubmit={handleSubmit} noValidate>
      <div className="upload-form-header">
        <div>
          <h3 className="section-heading">Add Study Material</h3>
          <p className="section-subtext">
            Upload lecture slides or paste raw notes to prepare them for AI summaries and quizzes.
          </p>
        </div>
        {!backendReady && (
          <span className="status-tag status-tag--pending">Awaiting Backend Endpoint</span>
        )}
      </div>

      {formError && (
        <ErrorState
          title={formError.title}
          code={formError.code}
          message={formError.message}
          onDismiss={() => setFormError(null)}
        />
      )}

      <div className="form-grid">
        <div className="form-field">
          <label htmlFor="material-title" className="form-label">
            Title
          </label>
          <input
            id="material-title"
            type="text"
            className="form-input"
            placeholder="e.g. Week 4 Cellular Respiration Notes"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            disabled={isSubmitting}
          />
        </div>

        <div className="form-field">
          <label htmlFor="material-subject" className="form-label">
            Subject <span className="form-optional">(optional)</span>
          </label>
          <input
            id="material-subject"
            type="text"
            className="form-input"
            placeholder="e.g. Biology 101"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            disabled={isSubmitting}
          />
        </div>
      </div>

      <div className="mode-switch" role="group" aria-label="Material input mode">
        <button
          type="button"
          className={`mode-btn${inputMode === 'file' ? ' mode-btn--active' : ''}`}
          aria-pressed={inputMode === 'file'}
          onClick={() => handleModeChange('file')}
          disabled={isSubmitting}
        >
          Upload Document
        </button>
        <button
          type="button"
          className={`mode-btn${inputMode === 'text' ? ' mode-btn--active' : ''}`}
          aria-pressed={inputMode === 'text'}
          onClick={() => handleModeChange('text')}
          disabled={isSubmitting}
        >
          Paste Notes
        </button>
      </div>

      {inputMode === 'file' ? (
        <div className="form-field">
          <label htmlFor="material-file" className="form-label">
            Study Document (PDF, TXT, MD)
          </label>
          <input
            id="material-file"
            type="file"
            accept=".pdf,.txt,.md,text/plain,text/markdown,application/pdf"
            className="form-file-input"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
            disabled={isSubmitting}
          />
          {selectedFile && (
            <p className="file-selected-hint">Selected file: {selectedFile.name}</p>
          )}
        </div>
      ) : (
        <div className="form-field">
          <label htmlFor="material-notes" className="form-label">
            Study Notes
          </label>
          <textarea
            id="material-notes"
            rows={5}
            className="form-textarea"
            placeholder="Paste your lecture notes or textbook excerpt here..."
            value={notesText}
            onChange={(e) => setNotesText(e.target.value)}
            disabled={isSubmitting}
          />
        </div>
      )}

      <div className="upload-form-footer">
        <button type="submit" className="btn btn--primary" disabled={isSubmitting}>
          {isSubmitting ? 'Uploading…' : 'Upload Study Material'}
        </button>
      </div>
    </form>
  )
}
