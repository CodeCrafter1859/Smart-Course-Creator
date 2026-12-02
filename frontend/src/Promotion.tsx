import { Zap } from 'lucide-react'
import curriculum from './assets/curriculum.png'
import portrait from './assets/testimonial.png'

export function Promotion() {
  return (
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
  )
}
