import { useRef } from 'react'
import { BookMarked, BookOpen, BookOpenText, ChartNoAxesCombined, LayoutDashboard, LogOut, NotebookPen, PanelLeft, Settings, Sparkles } from 'lucide-react'

const sections = [
  { label: 'Dashboard', icon: LayoutDashboard },
  { label: 'My Courses', icon: BookOpenText },
  { label: 'Create Course', icon: Sparkles },
  // { label: 'Knowledge Base', icon: FolderOpen },
  // { label: 'AI Tutor', icon: Bot },
  { label: 'Learning Progress', icon: ChartNoAxesCombined },
  { label: 'Bookmarks', icon: BookMarked },
  { label: 'Assessments', icon: NotebookPen },
  // { label: 'My Notes', icon: NotebookPen },
]

type Props = { expanded: boolean; onToggle: () => void; onSettings: () => void; onLogout: () => void; busy: boolean }

export function DashboardSidebar({ expanded, onToggle, onSettings, onLogout, busy }: Props) {
  const logoutDialog = useRef<HTMLDialogElement>(null)
  const item = 'flex min-h-9 w-full items-center gap-3 rounded-md px-3 text-left text-xs focus-visible:outline-2'
  return (
    <aside aria-label="Sidebar" className={`flex shrink-0 flex-col border-r border-[#e6e2eb] bg-white dark:border-[#393542] dark:bg-[#211f29] ${expanded ? 'w-full sm:w-44 lg:w-56 xl:w-60' : 'w-12 sm:w-16'}`}>
      <div className={`flex h-14 shrink-0 items-center ${expanded ? 'justify-between gap-1 px-4' : 'justify-center'}`}>
        {expanded && <div className="flex items-center gap-2 whitespace-nowrap text-sm font-semibold tracking-tight">
          <span className="grid size-7 place-items-center rounded-md bg-linear-to-br from-[#5b5a8b] to-violet-600 text-white"><BookOpen size={15} /></span>Smart Course
        </div>}
        <button aria-expanded={expanded} aria-controls="dashboard-navigation" aria-label={expanded ? 'Collapse sidebar' : 'Expand sidebar'} onClick={onToggle} className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-violet-100 dark:hover:bg-white/10"><PanelLeft size={16} /></button>
      </div>
      <nav id="dashboard-navigation" aria-label="Dashboard navigation" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-1.5 py-3 sm:px-3">
        {sections.map(({ label, icon: Icon }, index) => (
          <button key={label} disabled={index !== 0} aria-current={index === 0 ? 'page' : undefined} aria-label={label} title={label}
            className={`${item} ${expanded ? '' : 'justify-center px-0'} ${index === 0 ? 'bg-[#dedcf4] font-semibold text-[#33305d] dark:bg-[#49425f] dark:text-white' : ''}`}>
            <Icon size={15} className="shrink-0" />{expanded && label}
          </button>
        ))}
      </nav>
      <div className="mx-1.5 shrink-0 border-t border-[#e6e2eb] py-2 sm:mx-3 dark:border-[#393542]">
        <button aria-label="Settings" title="Settings" disabled={busy} onClick={onSettings} className={`${item} ${expanded ? '' : 'justify-center px-0'} hover:bg-violet-50 dark:hover:bg-white/5`}><Settings size={15} />{expanded && 'Settings'}</button>
        <button aria-label="Logout" title="Logout" disabled={busy} aria-haspopup="dialog" onClick={() => {
          const dialog = logoutDialog.current
          if (dialog) {
            dialog.returnValue = ''
            dialog.showModal()
          }
        }} className={`${item} ${expanded ? '' : 'justify-center px-0'} text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-white/5`}><LogOut size={15} />{expanded && 'Logout'}</button>
      </div>
      <dialog
        ref={logoutDialog}
        aria-labelledby="logout-question"
        onClose={event => { if (event.currentTarget.returnValue === 'logout') onLogout() }}
        onClick={event => {
          if (event.target !== event.currentTarget) return
          const bounds = event.currentTarget.getBoundingClientRect()
          if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
            event.currentTarget.close()
          }
        }}
        className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm scale-95 rounded-xl border border-[#e6e2eb] bg-white p-5 text-[#262432] opacity-0 shadow-xl transition-[opacity,scale,display,overlay] transition-discrete duration-150 ease-out open:scale-100 open:opacity-100 starting:open:scale-95 starting:open:opacity-0 backdrop:bg-black/0 backdrop:transition-[background-color,display,overlay] backdrop:transition-discrete backdrop:duration-150 open:backdrop:bg-black/30 starting:open:backdrop:bg-black/0 motion-reduce:transition-none motion-reduce:backdrop:transition-none sm:p-6 dark:border-[#393542] dark:bg-[#24212d] dark:text-[#f3eff8]"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-rose-50 text-rose-700 dark:bg-rose-400/10 dark:text-rose-300"><LogOut size={18} aria-hidden="true" /></span>
          <h2 id="logout-question" className="text-base font-semibold leading-snug">Are you sure you want to log out?</h2>
        </div>
        <form method="dialog" className="mt-5 flex justify-end gap-2">
          <button autoFocus value="cancel" className="rounded-md border border-[#dedbe5] px-4 py-2 text-sm font-medium hover:bg-violet-50 focus-visible:outline-2 dark:border-[#4a4455] dark:hover:bg-white/5">Cancel</button>
          <button value="logout" className="rounded-md bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 focus-visible:outline-2">Logout</button>
        </form>
      </dialog>
    </aside>
  )
}
