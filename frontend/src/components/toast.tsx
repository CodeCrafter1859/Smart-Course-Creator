import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CircleCheck, CircleAlert, TriangleAlert, Info, X } from 'lucide-react'
import { toast, toastStore, type ToastMessage } from './toastStore'

export type { ToastOptions, ToastVariant } from './toastStore'

const variants = {
  success: { icon: CircleCheck, label: 'Success', style: 'border-emerald-200 text-emerald-800 dark:border-emerald-800 dark:text-emerald-300' },
  error: { icon: CircleAlert, label: 'Error', style: 'border-rose-200 text-rose-800 dark:border-rose-800 dark:text-rose-300' },
  warning: { icon: TriangleAlert, label: 'Warning', style: 'border-amber-200 text-amber-800 dark:border-amber-800 dark:text-amber-300' },
  info: { icon: Info, label: 'Information', style: 'border-sky-200 text-sky-800 dark:border-sky-800 dark:text-sky-300' },
}

export function Toast({ notification }: { notification: ToastMessage }) {
  const { id, message, variant, closing } = notification
  const { icon: Icon, label, style } = variants[variant]
  return <li data-closing={closing} className={'toast-card pointer-events-auto flex shrink-0 items-start gap-3 rounded-xl border bg-white p-3 shadow-lg dark:bg-[#24212d] ' + style}
    onMouseEnter={() => toastStore.pause(id)} onMouseLeave={event => { if (!event.currentTarget.contains(document.activeElement)) toastStore.resume(id) }}
    onFocus={() => toastStore.pause(id)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget) && !event.currentTarget.matches(':hover')) toastStore.resume(id) }}>
    <Icon aria-hidden="true" size={20} className="mt-1 shrink-0" />
    <div role={variant === 'error' ? 'alert' : 'status'} aria-atomic="true" className="min-w-0 flex-1 py-0.5">
      <p className="text-xs font-semibold">{label}</p>
      <p className="mt-1 text-sm leading-relaxed text-[#302e3a] [overflow-wrap:anywhere] dark:text-[#f4effa]">{message}</p>
    </div>
    <button type="button" aria-label={'Dismiss ' + label.toLowerCase() + ' notification'} onClick={() => toast.dismiss(id)}
      className="-m-1 grid size-11 shrink-0 place-items-center rounded-lg hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 dark:hover:bg-white/10"><X size={16} aria-hidden="true" /></button>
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
      <ol className="flex max-h-[50dvh] flex-col gap-3 overflow-y-auto overscroll-contain p-1">{notifications.map(notification => <Toast key={notification.id} notification={notification} />)}</ol>
    </section>
  </div>, surface.target)}</>
}
