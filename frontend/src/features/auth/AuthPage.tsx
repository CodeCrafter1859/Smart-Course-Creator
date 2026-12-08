import { useEffect, useRef, useState, type FormEvent } from 'react'
import { toast } from '../../components/toastStore'
import { KeyRound, Mail } from 'lucide-react'
import { changePassword, loadProfile, login, signOut, submitAuth, type Profile } from '../../common/api/auth'
import { ApiError } from '../../common/api/client'
import { DashboardPage } from '../dashboard/DashboardPage'
import { AuthLayout } from './AuthLayout'
import { fieldClass, inputClass, labelClass } from './fieldStyles'
import { SigninPage } from './signin/SigninPage'
import { SignupPage } from './signup/SignupPage'

const routes = {
  login: '/', signup: '/signup', settings: '/settings', dashboard: '/dashboard', profile: '/profile', change: '/change-password',
  forgot: '/forgot-password', resend: '/resend-verification', 'verify-email': '/verify-email',
  'reset-password': '/reset-password', check: '/check-email', recovery: '/reset-email-sent',
} as const
type Screen = keyof typeof routes

const titles = {
  change: 'Change password', forgot: 'Forgot password?',
  resend: 'Resend verification email', 'verify-email': 'Verify email',
  'reset-password': 'Reset password', check: 'Check your email', recovery: 'Check your email',
}
const descriptions = {
  change: 'Enter your current password and choose a new one.',
  forgot: 'Enter your email address to request a password reset link.',
  resend: 'Enter your email address to request a fresh verification link.',
  'verify-email': 'Confirm your email address to finish creating your account.',
  'reset-password': 'Choose a new password between 8 and 256 characters.',
  check: 'If your account needs verification, check your inbox for a verification link.',
  recovery: 'If your account is eligible, check your inbox for a password reset link.',
}
const actions = {
  change: 'Change password', forgot: 'Send reset link', resend: 'Send verification email',
  'verify-email': 'Verify email', 'reset-password': 'Reset password',
}
const primary = 'mt-4 min-h-9 w-full rounded-md bg-[#5b5a8b] px-4 text-xs font-bold text-white hover:bg-[#504f7c] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-65'
const secondary = 'rounded text-xs font-medium text-[#545383] hover:underline focus-visible:outline-2 dark:text-violet-300'
const initial = (Object.keys(routes) as Screen[]).find(key => routes[key] === location.pathname) ?? 'login'
if (initial === 'login' && location.pathname !== routes.login) {
  history.replaceState(null, '', routes.login)
}
const needsSession = initial === 'settings' || initial === 'profile' || initial === 'dashboard' || initial === 'login' || initial === 'change'
let token = ''
if (initial === 'verify-email' || initial === 'reset-password') {
  const url = new URL(location.href)
  token = url.searchParams.get('token') ?? ''
  url.searchParams.delete('token')
  history.replaceState(null, '', url.pathname + url.search + url.hash)
}

function Input({ name, label }: { name: 'email' | 'current_password' | 'new_password'; label: string }) {
  const email = name === 'email'
  const Icon = email ? Mail : KeyRound
  return (
    <div className="mt-4">
      <label className={labelClass} htmlFor={name}>{label}</label>
      <div className={fieldClass}>
        <Icon size={14} aria-hidden="true" />
        <input className={inputClass} id={name} name={name} type={email ? 'email' : 'password'} required
          autoComplete={email ? 'email' : name === 'current_password' ? 'current-password' : 'new-password'}
          minLength={name === 'new_password' ? 8 : undefined} maxLength={email ? undefined : 256} />
      </div>
    </div>
  )
}

export default function AuthPage() {
  const [screen, setScreen] = useState<Screen>(initial)
  const [profile, setProfile] = useState<Profile>()
  const [restoring, setRestoring] = useState(needsSession)
  const [busy, setBusy] = useState(false)
  const [unverified, setUnverified] = useState(false)
  const pending = useRef(false)

  function navigate(next: Screen, notice = '') {
    if (next !== 'verify-email' && next !== 'reset-password') token = ''
    history.replaceState(null, '', routes[next])
    setScreen(next)
    if (notice) toast.success(notice)
    setUnverified(false)
  }

  useEffect(() => {
    if (!needsSession) return
    let active = true
    loadProfile().then(user => {
      if (!active) return
      setProfile(user)
      navigate(initial === 'login' ? 'dashboard' : initial)
    }).catch(error => {
      if (!active) return
      const guest = initial === 'login' && error instanceof ApiError && error.status === 401
      navigate('login')
      if (!guest) toast.warning(error instanceof Error ? error.message : 'Could not restore your session.')
    }).finally(() => { if (active) setRestoring(false) })
    return () => { active = false }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current || screen === 'settings' || screen === 'profile' || screen === 'dashboard' || screen === 'check' || screen === 'recovery') return
    pending.current = true
    const body = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
    setBusy(true)
    setUnverified(false)
    try {
      if (screen === 'login') {
        setProfile(await login(body))
        navigate('dashboard')
        toast.success('Signed in successfully.')
      } else if (screen === 'change') {
        const result = await changePassword(body)
        navigate('dashboard', result.message)
      } else {
        if (screen === 'verify-email' || screen === 'reset-password') body.token = token
        const result = await submitAuth(screen, body)
        if (screen === 'signup' || screen === 'resend') { navigate('check'); toast.success(result.message) }
        else if (screen === 'forgot') { navigate('recovery'); toast.info(result.message) }
        else navigate('login', result.message)
      }
    } catch (error) {
      const notice = error instanceof Error ? error.message : 'Request failed. Please try again.'
      if (screen === 'change' && error instanceof ApiError && error.status === 401) {
        setProfile(undefined)
        navigate('login')
        toast.warning(notice)
      } else {
        toast.error(notice)
        setUnverified(screen === 'login' && error instanceof ApiError && error.status === 403)
      }
    } finally { pending.current = false; setBusy(false) }
  }

  function signedOut(notice = '') {
    setProfile(undefined)
    navigate('login')
    if (notice) toast.warning(notice)
  }

  async function logout() {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    try {
      await signOut()
      signedOut()
      toast.success('Signed out successfully.')
    } catch { toast.error('Sign out failed. Please try again.') }
    finally { pending.current = false; setBusy(false) }
  }

  if (restoring) return null
  if (screen === 'dashboard' || screen === 'profile' || screen === 'settings') return profile ? <DashboardPage key={profile.id} profile={profile}
    settings={screen === 'settings'} onDashboard={() => navigate('dashboard')} profileOpen={screen === 'profile'} onOpenProfile={() => navigate('profile')} onCloseProfile={() => navigate('dashboard')}
    onNameChange={full_name => setProfile(previous => previous && { ...previous, full_name })}
    onSignedOut={signedOut} onSettings={() => navigate('settings')} onLogout={logout} busy={busy} /> : null
  if (screen === 'login') return <SigninPage submit={submit} onSignup={() => navigate('signup')} onForgot={() => navigate('forgot')}
    onResend={unverified ? () => navigate('resend') : undefined} busy={busy} />
  if (screen === 'signup') return <SignupPage onSubmit={submit} onSignIn={() => navigate('login')} busy={busy} />

  const linkMissing = (screen === 'verify-email' || screen === 'reset-password') && !token
  return (
    <AuthLayout label={titles[screen]}>
      <div className="mx-auto w-full max-w-[374px]">
        <h1 className="text-[27px] leading-tight font-bold tracking-[-0.035em]">{titles[screen]}</h1>
        <p className="mt-1 text-xs leading-relaxed text-[#625f6c] dark:text-[#c9c4d2]">
          {linkMissing ? 'This link is missing its confirmation token. Request a fresh email to continue.' : descriptions[screen]}
        </p>
        {screen in actions && (
          <form key={screen} onSubmit={submit} aria-busy={busy}>
            {(screen === 'forgot' || screen === 'resend') && <Input name="email" label="Email address" />}
            {screen === 'change' && <Input name="current_password" label="Current password" />}
            {(screen === 'change' || screen === 'reset-password') && <Input name="new_password" label="New password" />}
            <button className={primary} disabled={busy || linkMissing}>{busy ? 'Please waitÃ¢â‚¬Â¦' : actions[screen as keyof typeof actions]}</button>
          </form>
        )}
        <nav aria-label="Account actions" className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-3">
          {(screen === 'check' || screen === 'verify-email') && <button className={secondary} disabled={busy} onClick={() => navigate('resend')}>Resend verification email</button>}
          {(screen === 'reset-password' || screen === 'recovery') && <button className={secondary} disabled={busy} onClick={() => navigate('forgot')}>Request another reset link</button>}
          {screen === 'change' ? <button className={secondary} disabled={busy} onClick={() => navigate('dashboard')}>Back to dashboard</button>
            : <button className={secondary} disabled={busy} onClick={() => navigate('login')}>Back to sign in</button>}
        </nav>
      </div>
    </AuthLayout>
  )
}
