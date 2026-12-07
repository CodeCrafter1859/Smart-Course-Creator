import { ApiError, request, sendRequest } from './client'

export type Profile = { id: string; email: string; full_name: string | null; email_verified: boolean; theme: string }
type Session = { user: Profile; access_token: string }
type Fields = Record<string, string>
const endpoints = {
  signup: 'signup', resend: 'verification/resend', forgot: 'password/forgot',
  'verify-email': 'verify-email', 'reset-password': 'password/reset',
} as const
let session: Session | undefined
let refreshing: Promise<Session> | undefined
const cookieLock = 'course-session-refresh'

export async function submitAuth(action: keyof typeof endpoints, fields: Fields) {
  if (action === 'signup') {
    const fullName = fields.full_name?.trim()
    if (!fullName) throw new Error('Enter your full name.')
    if (Array.from(fullName).length > 200) throw new Error('Full name must be 200 characters or fewer.')
    fields = { ...fields, full_name: fullName }
  }
  return request<{ message: string }>(endpoints[action], 'POST', fields)
}

export async function login(fields: Fields) {
  return navigator.locks.request(cookieLock, async () => {
    session = await request<Session>('login', 'POST', fields)
    return session.user
  })
}

function refresh() {
  refreshing ??= navigator.locks.request(cookieLock, async () => {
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

export async function authorized<T>(send: (access: string) => Promise<T>) {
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

function clearSession() {
  session = undefined
}

export function deleteAccount(currentPassword: string) {
  return authorized(access => navigator.locks.request(cookieLock, async () => {
    const response = await sendRequest('delete-account', 'DELETE', { current_password: currentPassword }, access)
    if (response.status !== 204) throw new Error('Deletion was not confirmed.')
    clearSession()
  }))
}

export function signOut() {
  return navigator.locks.request(cookieLock, async () => {
    await request<void>('logout', 'POST', {})
    clearSession()
  })
}
