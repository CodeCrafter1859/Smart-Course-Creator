const origin = import.meta.env.VITE_API_ORIGIN
if (!origin) throw new Error('Set VITE_API_ORIGIN in backend/.env')
const base = new URL('/api/v1/auth/', origin)
// A phone reaching the dev server over Wi-Fi must use the PC's host for the API.
if (import.meta.env.DEV && typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)) {
  base.hostname = window.location.hostname
}

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function request<T>(path: string, method: 'GET' | 'POST', body?: Record<string, string>, access?: string): Promise<T> {
  const response = await fetch(new URL(path, base), {
    method,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(access && { Authorization: `Bearer ${access}` }),
    },
    body: body && JSON.stringify(body),
  })
  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => null)
  if (!response.ok) {
    const fallback: Record<number, string> = {
      400: 'This link is invalid or has expired.', 401: 'Please sign in again.',
      403: 'Access denied.', 409: 'Email already registered.', 422: 'Please check the information you entered.',
      429: 'Too many attempts. Try again later.',
    }
    throw new ApiError(response.status, typeof data?.detail === 'string' ? data.detail : fallback[response.status] || 'Request failed. Please try again.')
  }
  if (!data) throw new Error('The server returned an unexpected response.')
  return data as T
}
