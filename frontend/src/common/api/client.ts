const origin = import.meta.env.VITE_API_ORIGIN
if (!origin) throw new Error('Set VITE_API_ORIGIN in backend/.env')
const base = new URL('/api/v1/auth/', origin)

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

type Method = 'GET' | 'POST' | 'PATCH' | 'DELETE'
type Body = Record<string, string | null> | Blob

export async function sendRequest(path: string, method: Method, body?: Body, access?: string) {
  const url = new URL(path, base)
  if (url.origin !== base.origin) throw new Error('Invalid API URL.')
  const binary = body instanceof Blob
  const response = await fetch(url, {
    redirect: 'error',
    method,
    credentials: 'include',
    cache: 'no-store',
    headers: {
      ...(body && { 'Content-Type': binary ? body.type : 'application/json' }),
      ...(access && { Authorization: `Bearer ${access}` }),
    },
    body: binary ? body : body && JSON.stringify(body),
  })
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    const fallback: Record<number, string> = {
      400: 'This link is invalid or has expired.', 401: 'Please sign in again.',
      403: 'Access denied.', 409: 'Email already registered.', 422: 'Please check the information you entered.',
      429: 'Too many attempts. Try again later.',
    }
    throw new ApiError(response.status, typeof data?.detail === 'string' ? data.detail : fallback[response.status] || 'Request failed. Please try again.')
  }
  return response
}

export async function request<T>(path: string, method: Method, body?: Body, access?: string): Promise<T> {
  const response = await sendRequest(path, method, body, access)
  if (response.status === 204) return undefined as T
  const data = await response.json()
  if (!data) throw new Error('The server returned an unexpected response.')
  return data as T
}
