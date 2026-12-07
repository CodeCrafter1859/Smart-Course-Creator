import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import { dropdownPlacement } from './dropdownPlacement'

export type DropdownOption = { name: string; label: string }
export type AdvanceDropdownProps = {
  /** Option names must be unique. The selected name is passed to onChange. */
  options: readonly DropdownOption[]
  value: string
  onChange: (value: string) => void
  label: string
  id?: string
  name?: string
  placeholder?: string
  searchPlaceholder?: string
  disabled?: boolean
  error?: string
  className?: string
  size?: 'default' | 'compact'
}

/** Controlled single-select dropdown; accepts the shared countries array. */
export function AdvanceDropdown({
  options, value, onChange, label, id, name, placeholder = 'Select an option',
  searchPlaceholder = 'Search options…', disabled = false, error, className = '', size = 'default',
}: AdvanceDropdownProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const listId = `${fieldId}-options`
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const reposition = useRef(() => {})
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeName, setActiveName] = useState<string>()
  const expanded = open && !disabled
  const selected = options.find(option => option.name === value)
  const term = query.trim().toLocaleLowerCase()
  const filtered = options.filter(option => `${option.label} ${option.name}`.toLocaleLowerCase().includes(term))
  const activeIndex = Math.max(0, filtered.findIndex(option => option.name === activeName))
  const active = filtered[activeIndex]

  useLayoutEffect(() => {
    if (!expanded || !panel.current || !trigger.current) return
    const menu = panel.current
    const anchor = trigger.current
    function position() {
      const viewport = window.visualViewport
      const viewportBounds = {
        left: viewport?.offsetLeft ?? 0, top: viewport?.offsetTop ?? 0,
        width: viewport?.width ?? window.innerWidth, height: viewport?.height ?? window.innerHeight,
      }
      const anchorBounds = anchor.getBoundingClientRect()
      // Set the width before measuring so wrapped option labels count toward height.
      menu.style.width = `${dropdownPlacement(anchorBounds, viewportBounds).width}px`
      const first = list.current?.firstElementChild?.getBoundingClientRect()
      const last = list.current?.lastElementChild?.getBoundingClientRect()
      const optionsHeight = first && last ? last.bottom - first.top : 0
      const headerHeight = menu.firstElementChild?.getBoundingClientRect().height ?? 0
      const emptyHeight = first ? 0 : (menu.lastElementChild?.getBoundingClientRect().height ?? 0)
      const bounds = dropdownPlacement(anchorBounds, viewportBounds, headerHeight + optionsHeight + emptyHeight + 10)
      Object.assign(menu.style, { left: `${bounds.left}px`, top: `${bounds.top}px`, width: `${bounds.width}px`, height: `${bounds.maxHeight}px` })
    }
    menu.showPopover()
    position()
    reposition.current = position
    search.current?.focus({ preventScroll: true })
    const observer = new ResizeObserver(position)
    observer.observe(anchor)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    window.visualViewport?.addEventListener('resize', position)
    window.visualViewport?.addEventListener('scroll', position)
    return () => {
      reposition.current = () => {}
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      window.visualViewport?.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('scroll', position)
      if (menu.matches(':popover-open')) menu.hidePopover()
    }
  }, [expanded])

  useLayoutEffect(() => { reposition.current() }, [filtered.length])

  useEffect(() => {
    if (!expanded) return
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [expanded])

  useEffect(() => {
    if (expanded) list.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' })
  }, [expanded, activeIndex, query])

  function show() {
    setQuery('')
    setActiveName(value)
    setOpen(true)
  }

  function choose(option: DropdownOption) {
    setOpen(false)
    trigger.current?.focus()
    onChange(option.name)
  }

  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      const next = filtered[(activeIndex + direction + filtered.length) % filtered.length]
      setActiveName(next?.name)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (active) choose(active)
    }
  }

  return <div ref={root} className={`relative min-w-0 font-['Plus_Jakarta_Sans_Variable',sans-serif] ${className}`}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}
    onKeyDown={event => {
      if (expanded && event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        setOpen(false)
        trigger.current?.focus()
      }
    }}>
    <label id={`${fieldId}-label`} htmlFor={fieldId} className={size === 'compact' ? 'mb-[3px] block text-[10px] font-semibold' : 'mb-1.5 block text-xs font-medium text-[#625e70] dark:text-[#c7c0d1]'}>{label}</label>
    {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
    <button ref={trigger} id={fieldId} type="button" disabled={disabled}
      aria-haspopup="listbox" aria-expanded={expanded} aria-controls={expanded ? listId : undefined}
      aria-labelledby={`${fieldId}-label ${fieldId}-value`} aria-invalid={Boolean(error)}
      aria-describedby={error ? `${fieldId}-error` : undefined}
      onClick={() => expanded ? setOpen(false) : show()}
      onKeyDown={event => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); show() }
      }}
      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-[#b3b0bc] text-left transition-colors duration-150 hover:border-[#5b5a8b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7972b7] disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-red-600 motion-reduce:transition-none dark:border-[#626070] dark:hover:border-[#9589df] dark:aria-invalid:border-red-400 ${size === 'compact' ? 'h-7 [@media(min-height:640px)]:h-9 bg-transparent px-2 text-xs text-[#302e3a] dark:text-white' : 'min-h-11 bg-white px-3 py-2 text-sm text-[#262432] dark:bg-[#24212d] dark:text-[#f3eff8]'}`}>
      <span id={`${fieldId}-value`} className={`min-w-0 truncate ${value ? '' : 'text-[#625e70] dark:text-[#c7c0d1]'}`}>{selected?.label ?? (value || placeholder)}</span>
      <ChevronDown aria-hidden="true" size={16} className={`shrink-0 transition-transform duration-150 motion-reduce:transition-none ${expanded ? 'rotate-180' : ''}`} />
    </button>
    {expanded && <div ref={panel} popover="manual" className="fixed inset-auto m-0 flex flex-col overflow-hidden rounded-lg border border-[#cecad7] bg-white p-0 shadow-lg shadow-[#29223b]/15 dark:border-[#554f60] dark:bg-[#24212d] dark:shadow-black/30">
      <div className="shrink-0 border-b border-[#efedf3] p-2 dark:border-[#403b4b]">
        <div className="flex items-center gap-2 rounded-md border border-[#b3b0bc] px-3 focus-within:border-[#5b5a8b] focus-within:ring-1 focus-within:ring-[#5b5a8b] dark:border-[#626070] dark:focus-within:ring-[#9589df]">
          <Search aria-hidden="true" size={16} className="shrink-0 text-[#625e70] dark:text-[#c7c0d1]" />
          <input ref={search} type="text" role="combobox" aria-label={`Search ${label}`} aria-expanded="true"
            aria-autocomplete="list" aria-controls={listId} aria-activedescendant={active ? `${listId}-${activeIndex}` : undefined}
            autoComplete="off" placeholder={searchPlaceholder} value={query} onKeyDown={navigate}
            onChange={event => { setQuery(event.target.value); setActiveName(undefined) }}
            className="min-h-11 w-full min-w-0 bg-transparent text-base text-[#262432] outline-none placeholder:text-[#625e70] sm:text-sm dark:text-[#f3eff8] dark:placeholder:text-[#c7c0d1]" />
        </div>
      </div>
      <ul ref={list} id={listId} role="listbox" aria-labelledby={`${fieldId}-label`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
        {filtered.map((option, index) => <li key={option.name} id={`${listId}-${index}`} role="option" aria-selected={option.name === value}
          onPointerDown={event => event.preventDefault()} onClick={() => choose(option)}
          onPointerMove={() => setActiveName(option.name)}
          className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-sm break-words transition-colors duration-150 motion-reduce:transition-none ${index === activeIndex ? 'bg-[#eeebf5] text-[#48416d] dark:bg-[#403a59] dark:text-[#e5defc]' : 'text-[#262432] hover:bg-[#f4f2f9] dark:text-[#f3eff8] dark:hover:bg-[#373241]'}`}>
          <span className="min-w-0">{option.label}</span>
          {option.name === value && <Check aria-hidden="true" size={16} className="shrink-0" />}
        </li>)}
      </ul>
      <p role="status" className={filtered.length ? 'sr-only' : 'shrink-0 px-4 py-5 text-center text-sm text-[#625e70] dark:text-[#c7c0d1]'}>
        {filtered.length ? `${filtered.length} options available` : 'No options found. Try another search.'}
      </p>
    </div>}
    {error && <p id={`${fieldId}-error`} className="mt-1.5 text-xs text-red-700 dark:text-red-300">{error}</p>}
  </div>
}

export default AdvanceDropdown
