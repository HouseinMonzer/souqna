import i18n from './i18n'

const API_BASE = import.meta.env.VITE_API_URL || ''

// Error thrown for non-2xx responses; keeps the status and the JSON body for callers that need more than the message
export class ApiError extends Error {
  status: number
  data: Record<string, unknown> | null

  constructor(message: string, status: number, data: Record<string, unknown> | null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

export async function apiFetch<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (!headers.has('Content-Type') && options.body) headers.set('Content-Type', 'application/json')
  // Lets the server write emails in the language this person uses the site in
  if (i18n.language) headers.set('X-Lang', i18n.language.slice(0, 2))

  let response: Response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      credentials: 'include',
      ...options,
      headers,
    })
  } catch {
    throw new Error('Network error. Please check your connection and try again.')
  }

  const body = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(body?.message || body?.error || response.statusText || 'Request failed', response.status, body)
  }
  return body as T
}
