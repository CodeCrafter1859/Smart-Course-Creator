import { useAuthTheme } from './useAuthTheme'
import { type ReactNode } from 'react'
import { BookOpen, Moon, Sparkles, Sun } from 'lucide-react'
import curriculum from '../../assets/curriculum.png'

const stats = [['12+', 'Source formats'], ['100%', 'Source-cited AI'], ['3x', 'Faster mastery']]

export function AuthLayout({ label, children }: { label: string; children: ReactNode }) {
  const { dark, toggleTheme } = useAuthTheme()
  return (
    <main className={dark ? 'dark' : ''}>
      <div className="grid h-dvh border-t-[3px] border-b-4 border-t-[#3c3c3c] border-b-[#fcf8fe] bg-white font-['Plus_Jakarta_Sans_Variable',sans-serif] text-[#302e3a] md:grid-cols-2 dark:border-b-[#191722] dark:bg-[#181720] dark:text-[#f4effa] dark:scheme-dark">
        <section aria-label={label} className="flex min-h-0 min-w-0 flex-col overflow-y-auto px-5 py-4 sm:px-8 md:py-6 xl:px-[5.45%] xl:py-10 [@media(max-height:650px)]:py-2">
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
            {children}
          </div>
          <footer className="flex shrink-0 justify-between gap-2 text-[10px] text-[#625f6c] dark:text-[#bdb8c9]"><span>© 2026 Smart Course Creator</span><nav aria-label="Legal" className="flex gap-4"><a href="/privacy" className="hover:underline">Privacy</a><a href="/terms" className="hover:underline">Terms</a></nav></footer>
        </section>
        <aside className="hidden min-h-0 min-w-0 flex-col border-l border-[#e2dfe8] bg-[#f6f2fa] p-6 md:flex xl:p-10 dark:border-[#3c3848] dark:bg-[#24212e]">
          <span className="flex w-fit items-center gap-2 rounded-full bg-[#ebddff] px-3 py-1 text-[10px] font-semibold text-[#6e22cf] dark:bg-[#423056] dark:text-[#e1c7ff]"><Sparkles size={11} />RAG-Powered Course Engine</span>
          <div className="flex min-h-0 flex-1 flex-col items-center justify-center py-4 text-center">
            <img src={curriculum} alt="AI learning engine connecting courses, lessons, and technical topics" className="aspect-4/3 min-h-0 w-full max-w-[374px] shrink rounded-[14px] border border-[#e1dfe6] object-contain" />
            <h2 className="mt-5 text-xl leading-tight font-semibold tracking-[-0.035em]">Turn raw documents into interactive courses</h2>
            <p className="mt-1 max-w-[375px] text-xs leading-4 text-[#625f6c] dark:text-[#c9c4d2]">Upload PDFs, paste documentation URLs, or enter any topic. Smart Course Creator structures modules, cites sources, and generates quizzes automatically.</p>
          </div>
          <dl className="grid shrink-0 grid-cols-3 gap-4 border-t border-[#e1dfe6] pt-5 dark:border-[#494352]">
            {stats.map(([value, label]) => (
              <div key={label} className="flex flex-col">
                <dt className="text-[10px] text-[#625f6c] dark:text-[#c9c4d2]">{label}</dt>
                <dd className="order-first text-[15px] font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </aside>
      </div>
    </main>
  )
}
