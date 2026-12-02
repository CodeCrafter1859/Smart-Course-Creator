import { useState, type ComponentProps } from 'react'
import { BookOpen, Moon, Sun } from 'lucide-react'
import { SignupForm } from './SignupForm'
import { Promotion } from './Promotion'

export function SignupPage(props: ComponentProps<typeof SignupForm>) {
  const [dark, setDark] = useState(() => window.matchMedia('(prefers-color-scheme: dark)').matches)
  return (
    <main className={dark ? 'dark' : ''}>
      <div className="grid h-dvh border-t-[5px] border-b-4 border-t-[#3c3c3c] border-b-[#fcf8fe] bg-white font-['Plus_Jakarta_Sans_Variable',sans-serif] text-[#302e3a] md:grid-cols-2 dark:border-b-[#191722] dark:bg-[#181720] dark:text-[#f4effa] dark:scheme-dark">
        <section aria-label="Sign up" className="flex min-h-0 min-w-0 flex-col overflow-y-auto px-5 py-4 sm:px-8 md:py-6 xl:px-[5.45%] xl:py-10 [@media(max-height:650px)]:py-2">
          <header className="flex shrink-0 items-center justify-between">
            <div className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <span className="grid size-[30px] place-items-center rounded-md bg-linear-to-br from-[#5b5a8b] to-violet-600 text-white"><BookOpen size={16} strokeWidth={2.5} /></span>
              Smart Course Creator
            </div>
            <button type="button" onClick={() => setDark(!dark)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} className="grid size-9 place-items-center rounded-full text-[#595765] hover:bg-violet-50 focus-visible:outline-2 dark:text-violet-200 dark:hover:bg-white/10">
              {dark ? <Sun size={15} /> : <Moon size={15} />}
            </button>
          </header>
          <div className="flex flex-1 flex-col justify-center py-4 [@media(max-height:650px)]:py-2"><SignupForm {...props} /></div>
          <footer className="flex shrink-0 justify-between gap-2 text-[10px] text-[#625f6c] dark:text-[#bdb8c9]"><span>© 2026 Smart Course Creator</span><span>SOC 2 Type II Ready</span></footer>
        </section>
        <Promotion />
      </div>
    </main>
  )
}
