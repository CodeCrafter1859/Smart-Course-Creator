import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CircleCheck, CircleAlert, TriangleAlert, Info, X } from 'lucide-react'
import { toast, toastStore, type ToastMessage } from './toastStore'

export type { ToastOptions, ToastVariant } from './toastStore'

const variants = {
  success: {
    icon: CircleCheck, label: 'Success',
    style: 'border-emerald-200 border-b-emerald-700 to-sky-100/80 dark:border-emerald-900 dark:border-b-emerald-400 dark:to-emerald-950/50',
    badge: 'bg-emerald-200 text-emerald-950 dark:bg-emerald-900 dark:text-emerald-200',
  },
  error: {
    icon: CircleAlert, label: 'Error',
    style: 'border-rose-200 border-b-rose-700 to-violet-100/60 dark:border-rose-900 dark:border-b-rose-400 dark:to-rose-950/50',
    badge: 'bg-rose-200 text-rose-700 dark:bg-rose-900 dark:text-rose-200',
  },
  warning: {
    icon: TriangleAlert, label: 'Warning',
    style: 'border-orange-200 border-b-amber-700 to-violet-100/60 dark:border-orange-900 dark:border-b-orange-400 dark:to-orange-950/50',
    badge: 'bg-orange-200 text-orange-950 dark:bg-orange-900 dark:text-orange-200',
  },
  info: {
    icon: Info, label: 'Information',
    style: 'border-violet-200 border-b-[#5b5a8b] to-violet-100/60 dark:border-violet-900 dark:border-b-violet-400 dark:to-violet-950/50',
    badge: 'bg-[#d8d4fa] text-[#45417d] dark:bg-violet-900 dark:text-violet-200',
  },
}

export function Toast({ notification }: { notification: ToastMessage }) {
  const { id, message, variant, closing } = notification
  const { icon: Icon, label, style, badge } = variants[variant]
  return <li data-closing={closing} className={'toast-card pointer-events-auto flex min-h-16 shrink-0 items-center gap-2.5 rounded-xl border border-b-4 bg-white bg-linear-to-r from-white via-white/90 px-3 py-2 shadow-[0_3px_6px_rgb(30_27_55/12%)] sm:gap-3 sm:px-4 dark:bg-[#24212d] dark:from-[#24212d] dark:via-[#24212d] dark:shadow-black/20 ' + style}
    onMouseEnter={() => toastStore.pause(id)} onMouseLeave={event => { if (!event.currentTarget.contains(document.activeElement)) toastStore.resume(id) }}
    onFocus={() => toastStore.pause(id)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(':hover')) toastStore.resume(id) }}>
    <span className={'grid size-[34px] shrink-0 place-items-center rounded-[10px] ' + badge}>
      <Icon aria-hidden="true" size={17} strokeWidth={1.8} />
    </span>
    <div role={variant === 'error' ? 'alert' : 'status'} aria-atomic="true" className="min-w-0 flex-1 py-0.5">
      <span className="sr-only">{label}: </span>
      <p className="text-[13px] leading-5 font-medium text-[#17152f] [overflow-wrap:anywhere] sm:text-sm dark:text-[#f4effa]">{message}</p>
    </div>
    <button type="button" aria-label={'Dismiss ' + label.toLowerCase() + ' notification'} onClick={() => toast.dismiss(id)}
      className="-mr-2 grid size-11 shrink-0 place-items-center rounded-lg text-[#61718e] transition-colors hover:bg-violet-100/70 hover:text-[#302e5b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7972b7] motion-reduce:transition-none dark:text-[#bdb8d3] dark:hover:bg-white/10 dark:hover:text-white"><X size={15} strokeWidth={1.7} aria-hidden="true" /></button>
  </li>
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const viewport = useRef<HTMLElement>(null)
  const notifications = useSyncExternalStore(toastStore.subscribe, toastStore.getSnapshot)
  const [surface, setSurface] = useState<{ target: HTMLElement; dark: boolean }>()
  useLayoutEffect(() => {
    const node = viewport.current
    // Navigation may detach the modal before the observer relocates this portal.
    if (node?.isConnected && !node.matches(':popover-open')) node.showPopover()
  })
  useEffect(() => {
    // Native modal dialogs make body portals inert. Keep the single host inside the active dialog.
    const sync = () => {
      const dialogs = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].filter(dialog => dialog.matches(':modal'))
      const target = dialogs.at(-1) ?? document.body
      const dark = Boolean(document.querySelector('#root .dark'))
      setSurface(previous => previous?.target === target && previous.dark === dark ? previous : { target, dark })
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'class'] })
    return () => observer.disconnect()
  }, [])
  return <>{children}{surface && createPortal(<div className={surface.dark ? 'dark' : ''}>
    <section popover="manual" ref={viewport} aria-label="Notifications" className="toast-viewport pointer-events-none fixed z-[100] font-['Plus_Jakarta_Sans_Variable',sans-serif]">
      <ol className="flex max-h-[50dvh] flex-col gap-3 overflow-y-auto overscroll-contain p-2">{notifications.map(notification => <Toast key={notification.id} notification={notification} />)}</ol>
    </section>
  </div>, surface.target)}</>
}
