import { ApiError, request } from './client'

export type Profile = { id: string; email: string; email_verified: boolean; theme: string }
type Session = { user: Profile; access_token: string }
type Fields = Record<string, string>
const endpoints = {
  signup: 'signup', resend: 'verification/resend', forgot: 'password/forgot',
  'verify-email': 'verify-email', 'reset-password': 'password/reset',
} as const
let session: Session | undefined
let refreshing: Promise<Session> | undefined
const cookieLock = 'course-session-refresh'

// HTTP LAN origins lack Web Locks. Still serialize cookie changes within the tab.
let pending: Promise<void> = Promise.resolve()
function withCookieLock<T>(operation: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request(cookieLock, operation)
  const result = pending.then(operation)
  pending = result.then(() => {}, () => {})
  return result
}

export function submitAuth(action: keyof typeof endpoints, fields: Fields) {
  return request<{ message: string }>(endpoints[action], 'POST', fields)
}

export async function login(fields: Fields) {
  return withCookieLock(async () => {
    session = await request<Session>('login', 'POST', fields)
    return session.user
  })
}

function refresh() {
  refreshing ??= withCookieLock(async () => {
    try {
      session = await request<Session>('refresh', 'POST', {})
      return session
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) session = undefined
      throw error
    }
  }).finally(() => { refreshing = undefined })
  return refreshing
}

async function authorized<T>(send: (access: string) => Promise<T>) {
  const current = session ?? await refresh()
  try {
    return await send(current.access_token)
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error
    const next = session && session !== current ? session : await refresh()
    if (next.user.id !== current.user.id) throw new ApiError(401, 'Your account changed. Please sign in again.')
    return send(next.access_token)
  }
}

export function loadProfile() {
  return authorized(access => request<Profile>('me', 'GET', undefined, access))
}

export function changePassword(fields: Fields) {
  return authorized(access => request<{ message: string }>('password/change', 'POST', fields, access))
}

export function signOut() {
  return withCookieLock(async () => {
    await request<void>('logout', 'POST', {})
    session = undefined
  })
}
