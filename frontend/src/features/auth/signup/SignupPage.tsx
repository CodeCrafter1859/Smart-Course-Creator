import { useAuthTheme } from '../useAuthTheme'
import { useState, type FormEventHandler } from 'react'
import { BookOpen, Check, Eye, EyeOff, LockKeyhole, Mail, Moon, ShieldCheck, Sun, UserRound, Zap } from 'lucide-react'
import curriculum from '../../../assets/curriculum.png'
import portrait from '../../../assets/testimonial.png'

import { labelClass, fieldClass, inputClass } from '../fieldStyles'

type SignupPageProps = {
  onSubmit: FormEventHandler<HTMLFormElement>
  onSignIn: () => void
  busy: boolean
  message: string
}

export function SignupPage({ onSubmit, onSignIn, busy, message }: SignupPageProps) {
  const { dark, toggleTheme } = useAuthTheme()
  const [visible, setVisible] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')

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
    <main className={dark ? 'dark' : ''}>
      <div className="grid h-dvh border-t-[5px] border-b-4 border-t-[#3c3c3c] border-b-[#fcf8fe] bg-white font-['Plus_Jakarta_Sans_Variable',sans-serif] text-[#302e3a] md:grid-cols-2 dark:border-b-[#191722] dark:bg-[#181720] dark:text-[#f4effa] dark:scheme-dark">
        <section aria-label="Sign up" className="flex min-h-0 min-w-0 flex-col overflow-y-auto px-5 py-4 sm:px-8 md:py-6 xl:px-[5.45%] xl:py-10 [@media(max-height:650px)]:py-2">
          <header className="flex shrink-0 items-center justify-between">
            <div className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <span className="grid size-[30px] place-items-center rounded-md bg-linear-to-br from-[#5b5a8b] to-violet-600 text-white"><BookOpen size={16} strokeWidth={2.5} /></span>
              Smart Course Creator
            </div>
            <button type="button" onClick={toggleTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className="grid size-9 place-items-center rounded-full text-[#595765] hover:bg-violet-50 focus-visible:outline-2 dark:text-violet-200 dark:hover:bg-white/10">
              {dark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </header>
          <div className="flex flex-1 flex-col justify-center py-4 [@media(max-height:650px)]:py-2">
            <form className="mx-auto w-full max-w-[374px] text-[#625f6c] dark:text-[#c9c4d2]" onSubmit={onSubmit}>
              <h1 className="text-[27px] leading-tight font-bold tracking-[-0.035em] text-[#302e3a] dark:text-[#f4effa]">Create your account</h1>
              <p className="mt-1 text-xs leading-4">Start generating personalized AI courses, flashcards, and quizzes from your documents.</p>
              <div className="mt-5 flex flex-col gap-[11px] [@media(max-height:650px)]:mt-3 [@media(max-height:650px)]:gap-2">
                <div>
                  <label htmlFor="name" className={labelClass}>Full name</label>
                  <div className={fieldClass}>
                    <UserRound size={13} aria-hidden="true" />
                    <input id="name" name="full_name" autoComplete="name" placeholder="Elena Rostova" required className={inputClass} />
                  </div>
                </div>
                <div>
                  <label htmlFor="email" className={labelClass}>Email address</label>
                  <div className={fieldClass}>
                    <Mail size={13} aria-hidden="true" />
                    <input id="email" name="email" type="email" autoComplete="email" placeholder="elena.rostova@smartcourse.ai" required className={inputClass} />
                  </div>
                </div>
                <div>
                  <div>
                    <label htmlFor="password" className={labelClass}>Password</label>
                    <div className={fieldClass}>
                      <LockKeyhole size={13} aria-hidden="true" />
                      <input id="password" name="password" type={visible ? 'text' : 'password'} autoComplete="new-password" placeholder="••••••••••••••••••" aria-describedby="strength" minLength={8} maxLength={256} value={password} onChange={e => setPassword(e.target.value)} required className={inputClass} />
                      <button type="button" className="-mr-2 grid size-8 place-items-center rounded focus-visible:outline-2" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={14} /> : <Eye size={14} />}</button>
                    </div>
                  </div>
                  <div id="strength" className="mt-1.5">
                    <div aria-hidden="true" className="flex gap-[5px]">
                      {criteria.map((_, index) => <span key={index} className={`h-[5px] flex-1 rounded-full ${index < score ? fills[score] : 'bg-[#dedce5] dark:bg-[#454250]'}`} />)}
                    </div>
                    <div className="mt-1 flex justify-between text-[10px]"><span>Password strength</span><span aria-live="polite" className="font-semibold">{levels[score]}</span></div>
                  </div>
                </div>
                <div>
                  <label htmlFor="confirm" className={labelClass}>Confirm password</label>
                  <div className={fieldClass}>
                    <ShieldCheck size={13} aria-hidden="true" />
                    <input id="confirm" type="password" autoComplete="new-password" placeholder="••••••••••••••••••" value={confirmation} onChange={e => setConfirmation(e.target.value)} ref={node => { node?.setCustomValidity(confirmation && confirmation !== password ? 'Passwords must match.' : '') }} required className={inputClass} />
                  </div>
                </div>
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
          </div>
          <footer className="flex shrink-0 justify-between gap-2 text-[10px] text-[#625f6c] dark:text-[#bdb8c9]"><span>© 2026 Smart Course Creator</span><span>SOC 2 Type II Ready</span></footer>
        </section>
        <aside className="hidden min-h-0 min-w-0 flex-col border-l border-[#e2dfe8] bg-[#f6f2fa] p-6 md:flex xl:p-10 dark:border-[#3c3848] dark:bg-[#24212e]">
          <span className="flex w-fit items-center gap-2 rounded-full bg-[#ebddff] px-3 py-1 text-[10px] font-semibold text-[#6e22cf] dark:bg-[#423056] dark:text-[#e1c7ff]"><Zap size={11} />Instant Course Synthesis</span>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center py-4 text-center">
            <img src={curriculum} alt="AI learning engine connecting courses, lessons, and technical topics" className="aspect-4/3 min-h-0 w-full max-w-[374px] shrink rounded-[14px] border border-[#e1dfe6] object-contain" />
            <h2 className="mt-5 text-xl leading-tight font-semibold tracking-[-0.035em]">Your personal AI curriculum architect</h2>
            <p className="mt-1 max-w-[425px] text-xs leading-4 text-[#625f6c] dark:text-[#c9c4d2]">Organize PDFs, technical docs, and web articles into structured modules with an embedded RAG tutor and adaptive quizzes.</p>
          </div>
          <figure className="flex shrink-0 items-center gap-3 rounded-[10px] border border-[#e1dfe6] bg-white p-[13px] text-[10px] leading-4 dark:border-[#494352] dark:bg-[#302c3a]">
            <img src={portrait} alt="" width="37" height="37" className="rounded-full" />
            <div><blockquote>“I turned a 140-page FastAPI spec into a 6-module interactive course in under two minutes.”</blockquote>
              <figcaption className="font-medium">Marcus Chen · Staff Backend Engineer</figcaption></div>
          </figure>
        </aside>
      </div>
    </main>
  )
}
