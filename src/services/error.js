export class ApiError extends Error {
  constructor(message, { code = 'API_ERROR', status = 0, details = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.details = details
  }
}

export function normalizeError(error) {
  if (error instanceof ApiError) {
    return error
  }

  if (
    error instanceof Error &&
    typeof error.code === 'string' &&
    typeof error.status === 'number' &&
    !error.response
  ) {
    return new ApiError(error.message || 'Terjadi kesalahan. Silakan coba lagi.', {
      code: error.code,
      status: error.status,
      details: error.details ?? null,
    })
  }

  const response = error?.response

  if (!response) {
    return new ApiError('Tidak dapat terhubung ke server.', {
      code: 'NETWORK',
    })
  }

  const body = response.data
  const raw = body?.error ?? body ?? {}

  return new ApiError(
    raw.message || 'Terjadi kesalahan. Silakan coba lagi.',
    {
      code: raw.code || `HTTP_${response.status}`,
      status: response.status,
      details: raw.details ?? null,
    },
  )
}