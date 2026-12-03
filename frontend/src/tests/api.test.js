import { describe, it, expect, vi, afterEach } from 'vitest'
import { apiFetch, ApiError, fetchHealth, setUnauthorizedHandler } from '../utils/api'

afterEach(() => {
  setUnauthorizedHandler(null)
  vi.restoreAllMocks()
})

describe('apiFetch', () => {
  it('calls relative /api path and returns body.data on success', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 200,
      json: async () => ({ success: true, data: { status: 'ok' } }),
    })

    const data = await apiFetch('/health')

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({
        headers: { 'Content-Type': 'application/json' },
      })
    )
    expect(data).toEqual({ status: 'ok' })
  })

  it('throws ApiError with code and message on standard error envelope', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 422,
      json: async () => ({
        success: false,
        error: { code: 'MISSING_FIELDS', message: 'title is required' },
      }),
    })

    await expect(apiFetch('/example', { method: 'POST', body: '{}' })).rejects.toMatchObject({
      name: 'ApiError',
      code: 'MISSING_FIELDS',
      message: 'title is required',
      status: 422,
    })
  })

  it('does not force Content-Type header when body is FormData', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 201,
      json: async () => ({ success: true, data: { id: 'm1' } }),
    })

    const formData = new FormData()
    formData.append('title', 'Lecture 1')

    await apiFetch('/upload-test', { method: 'POST', body: formData })

    const [, options] = fetchSpy.mock.calls[0]
    expect(options.headers['Content-Type']).toBeUndefined()
  })

  it('throws ApiError with INVALID_RESPONSE when response is not valid JSON', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 502,
      json: async () => {
        throw new SyntaxError('Unexpected token')
      },
    })

    await expect(apiFetch('/broken')).rejects.toBeInstanceOf(ApiError)
  })

  it('throws ApiError with INVALID_RESPONSE when envelope omits boolean success', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 200,
      json: async () => ({ status: 'ok' }),
    })

    await expect(apiFetch('/invalid-shape')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_RESPONSE',
    })
  })

  it('attaches Bearer token and triggers unauthorized handler on 401', async () => {
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 401,
      json: async () => ({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Invalid token' },
      }),
    })

    await expect(apiFetch('/protected', { token: 'test-token' })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      status: 401,
    })

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/protected',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer test-token',
        }),
      })
    )
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('fetchHealth calls /api/health and returns service data', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      status: 200,
      json: async () => ({
        success: true,
        data: { service: 'StudyAI API', status: 'ok' },
      }),
    })

    const data = await fetchHealth()
    expect(fetchSpy).toHaveBeenCalledWith('/api/health', expect.any(Object))
    expect(data).toEqual({ service: 'StudyAI API', status: 'ok' })
  })
})
