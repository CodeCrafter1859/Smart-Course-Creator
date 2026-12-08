export type ToastVariant = 'success' | 'error' | 'warning' | 'info'
export type ToastOptions = { duration?: number }
export type ToastMessage = { id: number; message: string; variant: ToastVariant; closing: boolean }
type Clock = { timer?: ReturnType<typeof setTimeout>; remaining: number; started: number }
let messages: ToastMessage[] = []
let sequence = 0
const listeners = new Set<() => void>()
const clocks = new Map<number, Clock>()
const publish = () => listeners.forEach(listener => listener())

function dismiss(id?: number) {
  for (const item of messages) {
    if ((id !== undefined && item.id !== id) || item.closing) continue
    clearTimeout(clocks.get(item.id)?.timer)
    clocks.delete(item.id)
    messages = messages.map(value => value.id === item.id ? { ...value, closing: true } : value)
    setTimeout(() => {
      messages = messages.filter(value => value.id !== item.id)
      publish()
    }, 180)
  }
  publish()
}

function resume(id: number) {
  const clock = clocks.get(id)
  if (!clock || clock.timer !== undefined) return
  clock.started = Date.now()
  clock.timer = setTimeout(() => dismiss(id), clock.remaining)
}

function show(variant: ToastVariant, message: string, options: ToastOptions = {}) {
  const existing = messages.find(item => !item.closing && item.variant === variant && item.message === message)
  if (existing) return existing.id
  const id = ++sequence
  messages = [...messages, { id, variant, message, closing: false }]
  const duration = options.duration ?? (variant === 'error' ? 10000 : 5000)
  clocks.set(id, { remaining: Math.max(1000, Number.isFinite(duration) ? duration : 5000), started: Date.now() })
  resume(id)
  publish()
  return id
}

/** Import toast anywhere in the frontend; mount one ToastProvider at the app root. */
export const toast = {
  success: (message: string, options?: ToastOptions) => show('success', message, options),
  error: (message: string, options?: ToastOptions) => show('error', message, options),
  warning: (message: string, options?: ToastOptions) => show('warning', message, options),
  info: (message: string, options?: ToastOptions) => show('info', message, options),
  dismiss,
}

export const toastStore = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener) } },
  getSnapshot: () => messages,
  pause(id: number) {
    const clock = clocks.get(id)
    if (!clock || clock.timer === undefined) return
    clearTimeout(clock.timer)
    clock.timer = undefined
    clock.remaining = Math.max(0, clock.remaining - (Date.now() - clock.started))
  },
  resume,
}
