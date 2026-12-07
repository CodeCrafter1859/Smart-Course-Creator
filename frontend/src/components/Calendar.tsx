import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { dateKey, parseDate, shiftMonth } from './calendarDates'
import { dropdownPlacement } from './dropdownPlacement'

export type CalendarProps = {
  /** A date-only ISO value (YYYY-MM-DD), or an empty string. */
  value: string
  onChange: (value: string) => void
  label: string
  min?: string
  max: string
  id?: string
  name?: string
  disabled?: boolean
  size?: 'default' | 'compact'
  error?: string
  className?: string
}

const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const displayDate = new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const fullDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' })
const focusStyle = 'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#7972b7]'
const controlStyle = `min-h-10 rounded-md border border-[#cecad7] bg-white px-2 text-sm text-[#302e3a] dark:border-[#626070] dark:bg-[#24212d] dark:text-[#f3eff8] ${focusStyle}`

function localToday() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export function Calendar({ value, onChange, label, min = '1950-01-01', max, id, name, disabled = false, size = 'default', error, className = '' }: CalendarProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const compact = size === 'compact'
  const calendarControl = `${controlStyle} ${compact ? 'min-h-8! px-1.5! text-xs!' : ''}`
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const moveFocus = useRef(false)
  const reposition = useRef(() => {})
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(value || max)
  const [todayKey, setTodayKey] = useState(localToday)
  const expanded = open && !disabled
  const selected = parseDate(value)
  const minimum = parseDate(min)!
  const maximum = parseDate(max)!
  const current = parseDate(cursor) ?? maximum
  const year = current.getUTCFullYear()
  const month = current.getUTCMonth()
  const first = new Date(current)
  first.setUTCDate(1)
  const end = new Date(first)
  end.setUTCMonth(month + 1, 0)
  const cells = Math.ceil((first.getUTCDay() + end.getUTCDate()) / 7) * 7
  const years = Array.from({ length: maximum.getUTCFullYear() - minimum.getUTCFullYear() + 1 }, (_, index) => maximum.getUTCFullYear() - index)

  function clamp(date: Date) {
    return dateKey(new Date(Math.max(minimum.getTime(), Math.min(maximum.getTime(), date.getTime()))))
  }
  function close() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }
  function choose(next: string) {
    if (next && (next < min || next > max)) return
    close()
    onChange(next)
  }
  function show() {
    const today = localToday()
    setTodayKey(today)
    setCursor(clamp(selected ?? parseDate(today)!))
    moveFocus.current = true
    setOpen(true)
  }

  useLayoutEffect(() => {
    if (!expanded || !panel.current || !trigger.current) return
    const menu = panel.current
    const anchor = trigger.current
    function position() {
      const viewport = window.visualViewport
      const bounds = dropdownPlacement(anchor.getBoundingClientRect(), {
        left: viewport?.offsetLeft ?? 0, top: viewport?.offsetTop ?? 0,
        width: viewport?.width ?? window.innerWidth, height: viewport?.height ?? window.innerHeight,
      }, (content.current?.offsetHeight ?? 420) + 2, { minWidth: compact ? 280 : 336, maxHeight: compact ? 360 : 460 })
      Object.assign(menu.style, { left: `${bounds.left}px`, top: `${bounds.top}px`, width: `${bounds.width}px`, maxHeight: `${bounds.maxHeight}px` })
    }
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    menu.showPopover()
    position()
    reposition.current = position
    const observer = new ResizeObserver(position)
    observer.observe(anchor)
    if (content.current) observer.observe(content.current)
    document.addEventListener('pointerdown', outside)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    window.visualViewport?.addEventListener('resize', position)
    window.visualViewport?.addEventListener('scroll', position)
    return () => {
      reposition.current = () => {}
      observer.disconnect()
      document.removeEventListener('pointerdown', outside)
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      window.visualViewport?.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('scroll', position)
      if (menu.matches(':popover-open')) menu.hidePopover()
    }
  }, [expanded, compact])

  useLayoutEffect(() => {
    reposition.current()
    if (expanded && moveFocus.current) {
      panel.current?.querySelector<HTMLButtonElement>(`[data-date="${cursor}"]`)?.focus({ preventScroll: true })
      panel.current?.querySelector(`[data-date="${cursor}"]`)?.scrollIntoView({ block: 'nearest' })
      moveFocus.current = false
    }
  }, [expanded, cursor])

  function navigate(event: KeyboardEvent<HTMLButtonElement>) {
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -current.getUTCDay(), End: 6 - current.getUTCDay() }
    let next = new Date(current)
    if (event.key in offsets) next.setUTCDate(next.getUTCDate() + offsets[event.key])
    else if (event.key === 'PageUp' || event.key === 'PageDown') next = shiftMonth(current, (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1))
    else return
    event.preventDefault()
    moveFocus.current = true
    setCursor(clamp(next))
  }

  return <div ref={root} className={`relative min-w-0 font-['Plus_Jakarta_Sans_Variable',sans-serif] ${className}`}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
    onKeyDown={event => {
      if (expanded && event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close() }
    }}>
    <label id={`${fieldId}-label`} htmlFor={fieldId} className={size === 'compact' ? 'mb-[3px] block text-[10px] font-semibold' : 'mb-1.5 block text-xs font-medium text-[#625e70] dark:text-[#c7c0d1]'}>{label}</label>
    {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
    <button ref={trigger} id={fieldId} type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={expanded}
      aria-controls={expanded ? `${fieldId}-calendar` : undefined} aria-labelledby={`${fieldId}-label ${fieldId}-value`}
      aria-invalid={Boolean(error)} aria-describedby={error ? `${fieldId}-error` : undefined}
      onClick={() => expanded ? close() : show()}
      className={`flex w-full items-center justify-between gap-2 rounded-md border border-[#b3b0bc] bg-transparent text-left text-[#302e3a] disabled:cursor-not-allowed disabled:opacity-60 dark:border-[#626070] dark:text-white ${focusStyle} ${size === 'compact' ? 'h-7 [@media(min-height:640px)]:h-9 px-2 text-xs' : 'min-h-11 px-3 text-sm'}`}>
      <span id={`${fieldId}-value`} className="min-w-0 truncate">{selected ? displayDate.format(selected) : 'Select a date'}</span>
      <CalendarDays size={14} aria-hidden="true" className="shrink-0 text-[#625e70] dark:text-[#c7c0d1]" />
    </button>
    {expanded && <div ref={panel} id={`${fieldId}-calendar`} popover="manual" role="dialog" aria-label={`Choose ${label}`}
      className="fixed inset-auto m-0 overflow-y-auto overscroll-contain scroll-pt-16 scroll-pb-12 rounded-lg border border-[#cecad7] bg-white p-0 text-[#262432] shadow-lg shadow-[#29223b]/15 dark:border-[#554f60] dark:bg-[#24212d] dark:text-[#f3eff8] dark:shadow-black/30">
      <div ref={content} className={compact ? 'p-2' : 'p-3'}>
        <div className="sticky top-0 z-10 bg-white dark:bg-[#24212d]">
        <p className={`${compact ? 'sr-only' : 'mb-2'} text-xs font-semibold text-[#625e70] dark:text-[#c7c0d1]`}>{label}</p>
        <div className={`${compact ? 'mb-1.5 gap-1' : 'mb-3 gap-1.5'} flex items-center`}>
          <button type="button" aria-label="Previous month" disabled={dateKey(first).slice(0, 7) <= min.slice(0, 7)} onClick={() => setCursor(clamp(shiftMonth(current, -1)))} className={`${calendarControl} shrink-0 disabled:opacity-40`}><ChevronLeft size={16} aria-hidden="true" /></button>
          <select aria-label="Month" value={month} onChange={event => setCursor(clamp(shiftMonth(current, Number(event.target.value) - month)))} className={`${calendarControl} min-w-0 flex-1`}>
            {months.map((text, index) => <option key={text} value={index} disabled={(year === maximum.getUTCFullYear() && index > maximum.getUTCMonth()) || (year === minimum.getUTCFullYear() && index < minimum.getUTCMonth())}>{text}</option>)}
          </select>
          <select aria-label="Year" value={year} onChange={event => setCursor(clamp(shiftMonth(current, (Number(event.target.value) - year) * 12)))} className={`${calendarControl} ${compact ? 'w-16' : 'w-20'} shrink-0`}>
            {years.map(item => <option key={item} value={item}>{item}</option>)}
          </select>
          <button type="button" aria-label="Next month" disabled={dateKey(end).slice(0, 7) >= max.slice(0, 7)} onClick={() => setCursor(clamp(shiftMonth(current, 1)))} className={`${calendarControl} shrink-0 disabled:opacity-40`}><ChevronRight size={16} aria-hidden="true" /></button>
        </div>
        </div>
        <p id={`${fieldId}-month`} aria-live="polite" className="sr-only">{months[month]} {year}</p>
        <table role="grid" aria-labelledby={`${fieldId}-month`} className="w-full table-fixed border-collapse text-center text-xs">
          <thead><tr>{weekdays.map(day => <th key={day} scope="col" abbr={day} className="h-7 font-medium text-[#625e70] dark:text-[#c7c0d1]">{day.slice(0, 2)}</th>)}</tr></thead>
          <tbody>{Array.from({ length: cells / 7 }, (_, week) => <tr key={week}>
            {Array.from({ length: 7 }, (_, weekday) => {
              const day = week * 7 + weekday - first.getUTCDay() + 1
              if (day < 1 || day > end.getUTCDate()) return <td key={weekday} />
              const date = new Date(first)
              date.setUTCDate(day)
              const key = dateKey(date)
              return <td key={weekday} aria-selected={key === value} className="p-0.5">
                <button type="button" data-date={key} tabIndex={key === cursor ? 0 : -1} disabled={key < min || key > max}
                  aria-label={fullDate.format(date)} aria-current={key === todayKey ? 'date' : undefined}
                  onFocus={() => setCursor(key)} onKeyDown={navigate} onClick={() => choose(key)}
                  className={`${compact ? 'min-h-7 text-xs' : 'min-h-10 text-sm'} w-full rounded-md transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-30 motion-reduce:transition-none ${focusStyle} ${key === value ? 'bg-[#5b5a8b] font-semibold text-white dark:bg-[#69659b]' : 'text-[#262432] hover:bg-[#eeebf5] dark:text-[#f3eff8] dark:hover:bg-[#403a59]'} ${key === todayKey ? 'ring-1 ring-inset ring-[#9589df]' : ''}`}>{day}</button>
              </td>
            })}
          </tr>)}</tbody>
        </table>
        <div className="sticky bottom-0 mt-1 flex justify-between border-t border-[#efedf3] bg-white pt-1 dark:border-[#403b4b] dark:bg-[#24212d]">
          <button type="button" className={`${calendarControl} border-transparent!`} onClick={() => choose('')}>Clear date</button>
          <button type="button" className={`${calendarControl} border-transparent!`} onClick={close}>Done</button>
        </div>
      </div>
    </div>}
    {error && <p id={`${fieldId}-error`} className="mt-1.5 text-xs text-red-700 dark:text-red-300">{error}</p>}
  </div>
}

export default Calendar
