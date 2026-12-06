import type { Ref } from 'react'
import { LogOut } from 'lucide-react'

type Props = { ref: Ref<HTMLDialogElement>; onLogout: () => void }

export function LogoutModal({ ref, onLogout }: Props) {
  return (
    <dialog
      ref={ref}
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
  )
}
