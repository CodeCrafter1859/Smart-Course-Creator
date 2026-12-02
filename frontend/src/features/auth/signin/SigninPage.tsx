import { useState, type FormEventHandler } from 'react'
import { Check, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react'
import { AuthLayout } from '../AuthLayout'
import { labelClass, fieldClass, inputClass } from '../fieldStyles'

const emailKey = 'smart-course.remembered-email'

function forgetEmail() {
  try { localStorage.removeItem(emailKey) } catch { /* Storage is optional. */ }
}

function rememberedEmail(): string {
  try {
    const item = JSON.parse(localStorage.getItem(emailKey) || 'null')
    if (item?.expires > Date.now() && typeof item.email === 'string') return item.email
    forgetEmail()
  } catch { /* Storage is optional. */ }
  return ''
}

type SigninPageProps = {
  submit: FormEventHandler<HTMLFormElement>
  onResend?: () => void
  onSignup: () => void
  onForgot: () => void
  busy: boolean
  message: string
}

export function SigninPage({ submit, onSignup, onForgot, onResend, busy, message }: SigninPageProps) {
  const [visible, setVisible] = useState(false)
  const [savedEmail] = useState(rememberedEmail)
  const [submitting, setSubmitting] = useState(false)

  const onSubmit: FormEventHandler<HTMLFormElement> = async event => {
    const form = event.currentTarget
    if (form.querySelector<HTMLInputElement>('#remember-email')?.checked) {
      try {
        const email = new FormData(form).get('email')
        localStorage.setItem(emailKey, JSON.stringify({ email, expires: Date.now() + 30 * 86400000 }))
      } catch { /* Sign-in also works when storage is unavailable. */ }
    }
    setSubmitting(true)
    try { await submit(event) } finally { setSubmitting(false) }
  }

  return (
    <AuthLayout label="Sign in">
      <form className="mx-auto w-full max-w-[374px] text-[#625f6c] dark:text-[#c9c4d2]" onSubmit={onSubmit} aria-busy={busy}>
        <h1 className="text-[27px] leading-tight font-bold tracking-[-0.035em] text-[#302e3a] dark:text-[#f4effa]">Welcome back</h1>
        <p className="mt-1 max-w-[335px] text-xs leading-4">Sign in to continue building AI-powered courses from your knowledge base.</p>
        <div className="mt-5">
          <label htmlFor="email" className={labelClass}>Email address</label>
          <div className={fieldClass}>
            <Mail size={13} aria-hidden="true" />
            <input id="email" name="email" type="email" autoComplete="username" defaultValue={savedEmail} placeholder="elena.rostova@smartcourse.ai" required className={inputClass} />
          </div>
        </div>
        <div className="mt-3">
          <div className="flex items-baseline justify-between">
            <label htmlFor="password" className={labelClass}>Password</label>
            <button type="button" disabled={busy} onClick={onForgot} className="text-[10px] font-semibold text-[#545383] hover:underline dark:text-violet-300">Forgot password?</button>
          </div>
          <div className={fieldClass}>
            <LockKeyhole size={13} aria-hidden="true" />
            <input id="password" name="password" type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••••••••••••" required maxLength={256} className={inputClass} />
            <button type="button" className="-mr-2 grid size-8 place-items-center rounded focus-visible:outline-2" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={14} /> : <Eye size={14} />}</button>
          </div>
        </div>
        <label className="mt-3 flex w-fit cursor-pointer items-center gap-1.5 text-xs" title="Remember your email address on this device">
          <span className="relative grid size-3.5 shrink-0 place-items-center">
            <input type="checkbox" id="remember-email" defaultChecked onChange={event => { if (!event.target.checked) forgetEmail() }} className="peer size-full appearance-none rounded-full border border-[#8e8b9b] checked:border-[#5b5a8b] checked:bg-[#5b5a8b] focus-visible:outline-2" />
            <Check aria-hidden="true" size={10} strokeWidth={3} className="pointer-events-none absolute hidden text-white peer-checked:block" />
          </span>
          Remember me for 30 days
        </label>
        {onResend && <button type="button" onClick={onResend} disabled={busy} className="mt-3 text-xs underline">Resend verification email</button>}
        {message && <p role="status" className="mt-2 text-xs">{message}</p>}
        <button disabled={busy} type="submit" className="mt-3.5 h-[34px] w-full rounded-md bg-[#5b5a8b] text-xs font-bold text-white hover:bg-[#504f7c] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-70">{busy && submitting ? 'Signing in…' : 'Sign In'}</button>
        <p className="mt-[18px] text-center text-xs">Don't have an account? <button type="button" disabled={busy} onClick={onSignup} className="text-[#545383] hover:underline dark:text-violet-300">Create an account</button></p>
      </form>
    </AuthLayout>
  )
}
