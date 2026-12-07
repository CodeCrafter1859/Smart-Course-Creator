import type { ComponentPropsWithRef } from 'react'

export function ConfirmationDialog(props: ComponentPropsWithRef<'dialog'>) {
  return <dialog {...props} className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-sm scale-95 rounded-xl border border-[#e6e2eb] bg-white p-5 text-[#262432] opacity-0 shadow-xl transition-[opacity,scale,display,overlay] transition-discrete duration-150 ease-out open:scale-100 open:opacity-100 starting:open:scale-95 starting:open:opacity-0 backdrop:bg-black/0 backdrop:transition-[background-color,display,overlay] backdrop:transition-discrete backdrop:duration-150 open:backdrop:bg-black/30 starting:open:backdrop:bg-black/0 motion-reduce:transition-none motion-reduce:backdrop:transition-none sm:p-6 dark:border-[#393542] dark:bg-[#24212d] dark:text-[#f3eff8] max-h-[calc(100dvh-2rem)] overflow-y-auto" />
}
