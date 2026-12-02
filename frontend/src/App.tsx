import { useEffect, useState, type FormEvent } from 'react'

import { SignupPage } from './SignupPage'

const base = (import.meta.env.VITE_API_ORIGIN || 'http://localhost:8000') + '/api/v1/auth'
const screens = {
  login: 'Sign in', signup: 'Create account', forgot: 'Forgot password', resend: 'Resend verification email',
  'verify-email': 'Verify email', 'reset-password': 'Reset password', change: 'Change password',
} as const
type Screen = keyof typeof screens
type Session = { access_token: string, user: { email: string } }

async function post(path: string, body?: Record<string, string>, access?: string) {
  const response = await fetch(base + '/' + path, {
    method: 'POST', credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(access && { Authorization: 'Bearer ' + access }) },
    body: JSON.stringify(body ?? {}),
  })
  if (response.status === 204) return {}
  const result = await response.json()
  if (!response.ok) throw new Error(result.detail || 'Request failed')
  return result
}

const route = location.pathname.slice(1)
const linkToken = new URLSearchParams(location.search).get('token') || ''
if (linkToken) history.replaceState(null, '', location.pathname)
const initialScreen: Screen = route === 'signup' || route === 'verify-email' || route === 'reset-password' ? route : 'login'
function refresh(): Promise<Session> {
  return navigator.locks.request('course-session-refresh', () => post('refresh'))
}
let restore: Promise<Session> | undefined

export default function App() {
  const [screen, setScreen] = useState<Screen>(initialScreen)
  const [session, setSession] = useState<Session | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(initialScreen === 'login')
  useEffect(() => {
    if (initialScreen !== 'login') return
    let active = true
    restore ??= refresh()
    restore.then(value => { if (active) setSession(value) }).catch(() => {})
      .finally(() => { restore = undefined; if (active) setBusy(false) })
    return () => { active = false }
  }, [])

  function navigate(next: Screen) {
    history.replaceState(null, '', next === 'signup' ? '/signup' : '/')
    setScreen(next)
    setMessage('')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const body = Object.fromEntries(new FormData(form)) as Record<string, string>
    const path = { login: 'login', signup: 'signup', forgot: 'password/forgot', resend: 'verification/resend', change: 'password/change',
      'verify-email': 'verify-email', 'reset-password': 'password/reset' }[screen]
    setBusy(true)
    try {
      if (screen === 'verify-email' || screen === 'reset-password') body.token = linkToken
      let current = session
      if (screen === 'change') {
        current = await refresh() as Session
        setSession(current)
      }
      const result = await post(path, body, current?.access_token)
      if (screen === 'login') setSession(result)
      setMessage(result.message || '')
      history.replaceState(null, '', '/')
      setScreen('login')
      form.reset()
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Request failed')
    } finally { setBusy(false) }
  }

  async function logout() {
    setBusy(true)
    try { await post('logout'); setSession(null); navigate('login') }
    catch { setMessage('Sign out failed. Please try again.') }
    finally { setBusy(false) }
  }

  if (!session && screen === 'signup') {
    return <SignupPage onSubmit={submit} onSignIn={() => navigate('login')} busy={busy} message={message} />
  }

  return <main><h1>{session && screen !== 'change' ? 'Your account' : screens[screen]}</h1>
    {session && <p>{session.user.email}</p>}
    {(!session || screen === 'change') && <form key={screen} onSubmit={submit}>
      {['login','forgot','resend'].includes(screen) && <label>Email <input name="email" type="email" required autoComplete="email" /></label>}
      {['login','signup','change'].includes(screen) && <label>{screen === 'change' ? 'Current password' : 'Password'}
        <input type="password" name={screen === 'change' ? 'current_password' : 'password'} required
          minLength={screen === 'signup' ? 12 : 1} maxLength={256} autoComplete={screen === 'signup' ? 'new-password' : 'current-password'} /></label>}
      {['reset-password','change'].includes(screen) && <label>New password
        <input type="password" name="new_password" required minLength={12} maxLength={256} autoComplete="new-password" /></label>}
      <button disabled={busy}>{screens[screen]}</button>
    </form>}
    <p role="status">{message}</p>
    <nav>{session ? <><button disabled={busy} onClick={() => navigate('change')}>Change password</button>
      <button disabled={busy} onClick={logout}>Sign out</button></> :
      (['login','signup','forgot','resend'] as const).filter(value => value !== screen).map(value =>
        <button key={value} disabled={busy} onClick={() => navigate(value)}>{screens[value]}</button>)}</nav>
  </main>
}
