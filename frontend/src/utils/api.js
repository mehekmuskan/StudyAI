/**
 * Error raised when an API request fails or returns a non-success envelope.
 */
export class ApiError extends Error {
  constructor(message, { code = 'API_ERROR', status = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

let unauthorizedHandler = null

/**
 * Registers a global callback invoked when the backend responds with 401 UNAUTHORIZED.
 */
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = typeof handler === 'function' ? handler : null
}

/**
 * Shared API fetch wrapper adhering to API_CONTRACT.md.
 * Uses relative /api paths in development (proxied by Vite) or VITE_API_BASE_URL in production.
 */
export async function apiFetch(path, options = {}) {
  const { token, headers: customHeaders, ...fetchOptions } = options
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const baseUrl = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? ''
  const isFormData = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...customHeaders,
  }

  const res = await fetch(`${baseUrl}/api${normalizedPath}`, {
    ...fetchOptions,
    headers,
  })

  let body
  try {
    body = await res.json()
  } catch {
    throw new ApiError('Server returned an invalid response.', {
      code: 'INVALID_RESPONSE',
      status: res.status ?? null,
    })
  }

  if (!body || typeof body !== 'object' || typeof body.success !== 'boolean') {
    throw new ApiError('Server returned an unexpected response format.', {
      code: 'INVALID_RESPONSE',
      status: res.status ?? null,
    })
  }

  if (!body.success) {
    const code = body.error?.code ?? 'API_ERROR'
    if ((res.status === 401 || code === 'UNAUTHORIZED') && unauthorizedHandler) {
      unauthorizedHandler()
    }
    throw new ApiError(body.error?.message ?? 'API error', {
      code,
      status: res.status ?? null,
    })
  }

  return body.data
}

/**
 * Calls GET /api/health as defined in API_CONTRACT.md.
 */
export function fetchHealth() {
  return apiFetch('/health')
}

/**
 * Fetches saved study materials from GET /api/materials.
 */
export function fetchMaterials(options = {}) {
  return apiFetch('/materials', options)
}

/**
 * Uploads a study document (FormData) or pasted notes (JSON) to POST /api/materials.
 */
export function uploadStudyMaterial(payload, options = {}) {
  if (payload?.mode === 'file' && payload.file) {
    const formData = new FormData()
    formData.append('title', payload.title)
    if (payload.subject) {
      formData.append('subject', payload.subject)
    }
    formData.append('mode', 'file')
    formData.append('file', payload.file)

    return apiFetch('/materials', {
      ...options,
      method: 'POST',
      body: formData,
    })
  }

  return apiFetch('/materials', {
    ...options,
    method: 'POST',
    body: JSON.stringify({
      title: payload?.title ?? '',
      subject: payload?.subject ?? '',
      mode: 'text',
      content: payload?.content ?? '',
    }),
  })
}

/**
 * Deletes a study material by ID via DELETE /api/materials/:id.
 */
export function deleteStudyMaterial(materialId, options = {}) {
  return apiFetch(`/materials/${encodeURIComponent(materialId)}`, {
    ...options,
    method: 'DELETE',
  })
}
