import { useState, type ComponentProps, type FormEventHandler, type ReactNode } from 'react'
import { Check, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, UserRound, type LucideIcon } from 'lucide-react'

type FieldProps = ComponentProps<'input'> & { id: string; label: string; icon: LucideIcon; action?: ReactNode }

function Field({ id, label, icon: Icon, action, ...props }: FieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-[3px] block text-[10px] font-semibold">{label}</label>
      <div className="flex h-9 items-center gap-2 rounded-md border border-[#b3b0bc] px-3 text-[#716e7a] focus-within:border-[#5b5a8b] focus-within:ring-1 focus-within:ring-[#5b5a8b] dark:border-[#626070] dark:text-[#c2bdcd]">
        <Icon size={13} aria-hidden="true" />
        <input {...props} id={id} required className="min-w-0 flex-1 self-stretch bg-transparent text-xs text-[#302e3a] outline-none placeholder:text-[#514e5e] dark:text-white dark:placeholder:text-[#bdb8ca]" />
        {action}
      </div>
    </div>
  )
}

function PasswordStrength({ password }: { password: string }) {
  const criteria = [
    Array.from(password).length >= 8,
    /\p{Lu}/u.test(password),
    /\p{Ll}/u.test(password),
    /\p{Nd}/u.test(password),
    /[\p{P}\p{S}]/u.test(password),
  ]
  const score = criteria.filter(Boolean).length
  const levels = ['', 'Very weak', 'Weak', 'Fair', 'Good', 'Strong']
  const fills = ['', 'bg-red-600', 'bg-orange-600', 'bg-amber-500', 'bg-teal-600', 'bg-emerald-700']
  return (
    <div id="strength" className="mt-1.5">
      <div aria-hidden="true" className="flex gap-[5px]">
        {criteria.map((_, index) => <span key={index} className={`h-[5px] flex-1 rounded-full ${index < score ? fills[score] : 'bg-[#dedce5] dark:bg-[#454250]'}`} />)}
      </div>
      <div className="mt-1 flex justify-between text-[10px]"><span>Password strength</span><span aria-live="polite" className="font-semibold">{levels[score]}</span></div>
    </div>
  )
}

type SignupFormProps = {
  onSubmit: FormEventHandler<HTMLFormElement>
  onSignIn: () => void
  busy: boolean
  message: string
}

export function SignupForm({ onSubmit, onSignIn, busy, message }: SignupFormProps) {
  const [visible, setVisible] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')

  return (
    <form className="mx-auto w-full max-w-[374px] text-[#625f6c] dark:text-[#c9c4d2]" onSubmit={onSubmit}>
      <h1 className="text-[27px] leading-tight font-bold tracking-[-0.035em] text-[#302e3a] dark:text-[#f4effa]">Create your account</h1>
      <p className="mt-1 text-xs leading-4">Start generating personalized AI courses, flashcards, and quizzes from your documents.</p>
      <div className="mt-5 flex flex-col gap-[11px] [@media(max-height:650px)]:mt-3 [@media(max-height:650px)]:gap-2">
        <Field id="name" label="Full name" icon={UserRound} autoComplete="name" placeholder="Elena Rostova" />
        <Field id="email" name="email" label="Email address" icon={Mail} type="email" autoComplete="email" placeholder="elena.rostova@smartcourse.ai" />
        <div>
          <Field id="password" name="password" label="Password" icon={LockKeyhole} type={visible ? 'text' : 'password'} autoComplete="new-password" placeholder="••••••••••••••••••" aria-describedby="strength" minLength={12} maxLength={256} value={password} onChange={e => setPassword(e.target.value)}
            action={<button type="button" className="-mr-2 grid size-8 place-items-center rounded focus-visible:outline-2" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={14} /> : <Eye size={14} />}</button>} />
          <PasswordStrength password={password} />
        </div>
        <Field id="confirm" label="Confirm password" icon={ShieldCheck} type="password" autoComplete="new-password" placeholder="••••••••••••••••••" value={confirmation} onChange={e => setConfirmation(e.target.value)} ref={node => { node?.setCustomValidity(confirmation && confirmation !== password ? 'Passwords must match.' : '') }} />
      </div>
      <label className="mt-3 flex w-fit cursor-pointer items-center gap-1.5 text-[10px]">
        <span className="relative grid size-3.5 shrink-0 place-items-center">
          <input type="checkbox" required className="peer size-full appearance-none rounded-full border border-[#8e8b9b] checked:border-[#5b5a8b] checked:bg-[#5b5a8b] focus-visible:outline-2" />
          <Check aria-hidden="true" size={10} strokeWidth={3} className="pointer-events-none absolute hidden text-white peer-checked:block" />
        </span>
        I agree to the Terms of Service and Privacy Policy.
      </label>
      {message && <p role="alert" className="mt-2 text-xs text-red-700 dark:text-red-300">{message}</p>}
      <button disabled={busy} type="submit" className="mt-3.5 h-[34px] w-full rounded-md bg-[#5b5a8b] text-xs font-bold text-white hover:bg-[#504f7c] focus-visible:outline-2 focus-visible:outline-offset-2">Create Account</button>
      <p className="mt-[18px] text-center text-xs">Already have an account? <button type="button" disabled={busy} onClick={onSignIn} className="text-[#545383] hover:underline dark:text-violet-300">Sign in</button></p>
    </form>
  )
}
