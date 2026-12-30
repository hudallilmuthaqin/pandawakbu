import { Check, ChevronsUpDown, Search } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type Ref } from 'react'
import { createPortal } from 'react-dom'
import type { SelectOption } from '../../components/ui/SheetSelect'

export type { SelectOption }

/** Daftar dengan pilihan sebanyak ini atau lebih otomatis diberi kolom cari. */
const SEARCH_THRESHOLD = 8

type Placement = {
  left: number
  width: number
  top?: number
  bottom?: number
  maxHeight: number
}

/**
 * Dropdown panel admin: popover melayang di bawah tombol, dengan kolom cari
 * untuk daftar panjang. Pengganti <select> bawaan browser.
 */
export function AdminSelect({
  value,
  onChange,
  options,
  placeholder = 'Pilih',
  id,
  ref,
  invalid = false,
  disabled = false,
  ariaLabel,
  className = '',
  searchPlaceholder = 'Cari...',
}: {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  id?: string
  ref?: Ref<HTMLButtonElement>
  invalid?: boolean
  disabled?: boolean
  ariaLabel?: string
  /** Kelas tambahan tombol, mis. lebar (w-44). */
  className?: string
  searchPlaceholder?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [place, setPlace] = useState<Placement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const listId = useId()
  const selected = options.find((o) => o.value === value)
  const searchable = options.length >= SEARCH_THRESHOLD

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? options.filter((o) => o.label.toLowerCase().includes(q) || o.hint?.toLowerCase().includes(q)) : options
  }, [options, query])

  const openMenu = () => {
    if (disabled) return
    setQuery('')
    setActive(
      Math.max(
        0,
        options.findIndex((o) => o.value === value),
      ),
    )
    setOpen(true)
  }

  const close = (refocus = true) => {
    setOpen(false)
    if (refocus) triggerRef.current?.focus()
  }

  // Posisi popover mengikuti tombol; balik ke atas bila ruang di bawah sempit.
  useLayoutEffect(() => {
    if (!open) return
    const update = () => {
      const r = triggerRef.current?.getBoundingClientRect()
      if (!r) return
      const gap = 6
      const below = window.innerHeight - r.bottom - gap - 8
      const above = r.top - gap - 8
      const width = Math.max(r.width, 220)
      const left = Math.min(r.left, window.innerWidth - width - 8)
      if (below >= 240 || below >= above)
        setPlace({
          left,
          width,
          top: r.bottom + gap,
          maxHeight: Math.min(360, below),
        })
      else
        setPlace({
          left,
          width,
          bottom: window.innerHeight - r.top + gap,
          maxHeight: Math.min(360, above),
        })
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!popRef.current?.contains(t) && !triggerRef.current?.contains(t)) close(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  useEffect(() => {
    if (!open || !place) return
    if (searchable) searchRef.current?.focus()
    else listRef.current?.focus()
  }, [open, place, searchable])

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active, open])

  const pick = (v: string) => {
    if (v !== value) onChange(v)
    close()
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      close()
    } else if (e.key === 'Tab') {
      close(false)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(i + 1, shown.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Home' && !searchable) {
      e.preventDefault()
      setActive(0)
    } else if (e.key === 'End' && !searchable) {
      e.preventDefault()
      setActive(shown.length - 1)
    } else if (e.key === 'Enter' || (e.key === ' ' && !searchable)) {
      e.preventDefault()
      const o = shown[active]
      if (o) pick(o.value)
    }
  }

  return (
    <>
      <button
        type="button"
        id={id}
        ref={(el) => {
          triggerRef.current = el
          if (typeof ref === 'function') ref(el)
          else if (ref) ref.current = el
        }}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault()
            openMenu()
          }
        }}
        className={`flex h-11 w-full items-center justify-between gap-2 rounded-xl border bg-white px-3.5 text-left text-[15px] text-ink outline-none transition hover:border-ink/30 focus-visible:border-gold-400 focus-visible:ring-2 focus-visible:ring-gold-200 disabled:cursor-not-allowed disabled:bg-ink/[0.03] disabled:text-ink/50 aria-invalid:border-red-500 ${
          open ? 'border-gold-400 ring-2 ring-gold-200' : 'border-ink/15'
        } ${className}`}
      >
        <span className={`truncate ${selected ? '' : 'text-ink/45'}`}>{selected?.label ?? placeholder}</span>
        <ChevronsUpDown className="size-4 shrink-0 text-ink/45" />
      </button>

      {open && place
        ? createPortal(
            <div
              ref={popRef}
              onKeyDown={onKey}
              style={{
                left: place.left,
                width: place.width,
                top: place.top,
                bottom: place.bottom,
                maxHeight: place.maxHeight,
              }}
              className={`fixed z-[70] flex animate-[fade-in_0.12s_ease-out] flex-col overflow-hidden rounded-2xl border border-gold-200 bg-white p-1.5 shadow-[0_12px_32px_rgba(15,13,10,0.14),0_2px_6px_rgba(15,13,10,0.06)] ${
                place.bottom !== undefined ? 'origin-bottom' : 'origin-top'
              }`}
            >
              {searchable ? (
                <label className="mb-1 flex shrink-0 items-center gap-2 rounded-xl bg-gold-50 px-3">
                  <Search className="size-4 shrink-0 text-gold-600" />
                  <input
                    ref={searchRef}
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value)
                      setActive(0)
                    }}
                    placeholder={searchPlaceholder}
                    aria-label={searchPlaceholder}
                    aria-controls={listId}
                    aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
                    className="h-10 min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink/40"
                  />
                </label>
              ) : null}
              <div
                ref={listRef}
                id={listId}
                role="listbox"
                tabIndex={searchable ? -1 : 0}
                aria-label={ariaLabel}
                aria-activedescendant={!searchable && shown[active] ? `${listId}-${active}` : undefined}
                className="min-h-0 flex-1 overflow-y-auto outline-none"
              >
                {shown.length === 0 ? (
                  <p className="px-3 py-6 text-center text-sm text-ink/50">{options.length === 0 ? 'Belum ada pilihan' : 'Tidak ditemukan'}</p>
                ) : (
                  shown.map((o, i) => {
                    const isSel = o.value === value
                    return (
                      <div
                        key={o.value}
                        id={`${listId}-${i}`}
                        data-index={i}
                        role="option"
                        aria-selected={isSel}
                        onPointerMove={() => setActive(i)}
                        onClick={() => pick(o.value)}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition-colors ${
                          i === active ? 'bg-gold-50' : ''
                        }`}
                      >
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate ${isSel ? 'font-bold text-ink' : 'font-medium text-ink/85'}`}>{o.label}</span>
                          {o.hint ? <span className="block truncate text-xs text-ink/50">{o.hint}</span> : null}
                        </span>
                        {isSel ? <Check className="size-4 shrink-0 text-gold-600" strokeWidth={3} /> : null}
                      </div>
                    )
                  })
                )}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
