import { Activity, BookOpen, BookOpenCheck, CheckCircle2, CirclePlay, FileUp, Sparkles, TrendingUp } from 'lucide-react'

const card = 'rounded-xl border border-[#e7e3ed] bg-white dark:border-[#3d3848] dark:bg-[#24212d]'
const muted = 'text-[#655f72] dark:text-[#c2bbcc]'
const metrics = [
  { label: 'Total Courses', value: '0', icon: BookOpen, color: 'bg-indigo-100 text-indigo-700' },
  { label: 'Completed Courses', value: '0', icon: CheckCircle2, color: 'bg-emerald-100 text-emerald-800' },
  { label: 'Courses in Progress', value: '0', icon: CirclePlay, color: 'bg-purple-100 text-purple-700' },
  { label: 'Overall Progress', value: '0%', icon: TrendingUp, color: 'bg-indigo-100 text-indigo-700' },
]
const actions = [
  { label: 'Upload Documents', description: 'Add PDF, DOCX, or TXT files', icon: FileUp, color: 'bg-indigo-100 text-indigo-700' },
  { label: 'Generate AI Course', description: 'From docs, URLs, or a topic', icon: Sparkles, color: 'bg-purple-100 text-purple-700' },
]

export function DashboardOverview() {
  return (
    <>
      <dl className="grid grid-cols-2 gap-2.5 md:grid-cols-4 lg:gap-4">
        {metrics.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className={`${card} flex flex-col justify-between gap-2 p-3 sm:p-4 lg:p-5`}>
            <dt className="flex items-center justify-between gap-1 text-xs font-medium">{label}<span className={`grid size-7 shrink-0 place-items-center rounded-lg ${color}`}><Icon size={15} /></span></dt>
            <dd className="text-2xl font-bold tracking-tight lg:text-3xl">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid max-w-2xl gap-2.5 sm:grid-cols-2 lg:gap-4">
        {actions.map(({ label, description, icon: Icon, color }) => (
          <button key={label} disabled className={`${card} flex items-center gap-3 p-3 text-left lg:p-4`}>
            <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${color}`}><Icon size={16} /></span>
            <span><span className="block text-xs font-semibold">{label}</span><span className={`block text-[11px] ${muted}`}>{description}</span></span>
          </button>
        ))}
      </div>
      <section aria-labelledby="learning-heading">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="learning-heading" className="font-semibold">Continue Learning</h2>
          <button disabled className="text-[11px] font-medium text-[#5b548d] dark:text-violet-300">View all courses</button>
        </div>
        <div className={`${card} flex min-h-40 flex-col items-center justify-center gap-2 px-4 py-5 text-center lg:min-h-48`}>
          <span className="grid size-11 place-items-center rounded-xl bg-violet-50 text-[#676096] dark:bg-violet-400/10 dark:text-violet-300"><BookOpenCheck size={22} /></span>
          <p className="text-sm font-semibold">No courses yet</p>
          <p className={`text-xs ${muted}`}>Your courses will appear here when you start learning.</p>
        </div>
      </section>
      <div className="grid gap-3 md:grid-cols-[2fr_1fr] lg:gap-4">
        <section className={`${card} flex flex-col p-4 lg:p-5`}>
          <div className="flex justify-between gap-2"><h2 className="text-sm font-semibold">Weekly Learning Activity</h2><span className="rounded-md bg-[#f1edf7] px-2 py-0.5 text-[10px] dark:bg-white/10">7 days</span></div>
          <p className={`mt-1 text-[11px] ${muted}`}>0 hours studied this week</p>
          <div className={`flex min-h-28 flex-1 flex-col items-center justify-center gap-2 text-xs ${muted}`}><Activity size={22} strokeWidth={1.4} />No learning activity yet</div>
          <div aria-hidden="true" className={`flex justify-between border-t border-[#ece8f1] pt-2 text-[10px] dark:border-[#403b4b] ${muted}`}>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day => <span key={day}>{day}</span>)}</div>
        </section>
        <section className={`${card} p-4 lg:p-5`}>
          <h2 className="text-sm font-semibold">Course Completion</h2>
          <p className={`mt-1 text-[11px] ${muted}`}>No course progress yet</p>
          <div className="mx-auto my-3 flex size-24 flex-col items-center justify-center rounded-full border-[9px] border-[#ebe8f1] dark:border-[#403b4b]"><strong className="text-xl">0%</strong><span className={`text-[10px] ${muted}`}>Avg Progress</span></div>
          <dl className="grid grid-cols-3 text-center">{['Done','Active','Drafts'].map(label => <div key={label} className="flex flex-col"><dt className={`text-[10px] ${muted}`}>{label}</dt><dd className="order-first text-xs">0</dd></div>)}</dl>
        </section>
      </div>
    </>
  )
}
