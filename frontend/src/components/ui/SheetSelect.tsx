import { Check, ChevronDown } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ComponentType, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { createPortal } from 'react-dom'

export type SelectOption = {
  value: string
  label: string
  /** Keterangan kecil di bawah label (opsional). */
  hint?: string
  icon?: ComponentType<{ className?: string }>
}

/**
 * Dropdown bergaya aplikasi untuk panel member: pilihan muncul sebagai
 * bottom sheet di HP (di layar lebar tampil di tengah), pengganti <select>.
 */
export function SheetSelect({
  value,
  onChange,
  options,
  title,
  placeholder = 'Pilih',
  id,
  ref,
  invalid = false,
  disabled = false,
  ariaLabel,
  className,
  children,
}: {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  /** Judul di atas daftar pilihan. */
  title: string
  placeholder?: string
  id?: string
  ref?: Ref<HTMLButtonElement>
  invalid?: boolean
  disabled?: boolean
  ariaLabel?: string
  /** Kelas tombol pemicu. */
  className?: string
  /** Isi tombol pemicu kustom; default label + panah. */
  children?: (selected: SelectOption | undefined) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const selected = options.find((o) => o.value === value)

  const close = () => {
    setOpen(false)
    triggerRef.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const items = listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]')
    const current = Array.from(items ?? []).find((el) => el.getAttribute('aria-selected') === 'true')
    ;(current ?? items?.[0])?.focus()
    current?.scrollIntoView({ block: 'center' })
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    const items = Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])
    const at = items.indexOf(document.activeElement as HTMLButtonElement)
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : e.key === 'ArrowDown' ? Math.min(at + 1, items.length - 1) : Math.max(at - 1, 0)
    items[next]?.focus()
  }

  const pick = (v: string) => {
    if (v !== value) onChange(v)
    close()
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
        aria-invalid={invalid || undefined}
        aria-label={ariaLabel}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            setOpen(true)
          }
        }}
        className={
          className ??
          'flex h-12 w-full items-center justify-between gap-3 rounded-2xl border-2 border-gold-300 bg-white px-4 text-left font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60 aria-invalid:border-red-500'
        }
      >
        {children ? (
          children(selected)
        ) : (
          <>
            <span className={`truncate ${selected ? '' : 'font-medium text-ink/60'}`}>{selected?.label ?? placeholder}</span>
            <ChevronDown className={`size-5 shrink-0 text-gold-600 transition ${open ? 'rotate-180' : ''}`} />
          </>
        )}
      </button>

      {open
        ? createPortal(
            <div
              className="fixed inset-0 z-[60] flex animate-[fade-in_0.15s_ease-out] items-end justify-center bg-ink/55 backdrop-blur-[2px] sm:items-center sm:p-4"
              onClick={close}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                onClick={(e) => e.stopPropagation()}
                className="flex max-h-[75dvh] w-full max-w-md animate-[sheet-up_0.22s_ease-out] flex-col rounded-t-[2rem] bg-white shadow-2xl sm:rounded-[2rem]"
              >
                <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-ink/15 sm:hidden" />
                <p id={titleId} className="shrink-0 px-6 pt-4 pb-2 text-lg font-extrabold text-ink sm:pt-6">
                  {title}
                </p>
                <div
                  ref={listRef}
                  role="listbox"
                  aria-labelledby={titleId}
                  onKeyDown={onListKey}
                  className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
                >
                  {options.map((o) => {
                    const active = o.value === value
                    const Icon = o.icon
                    return (
                      <button
                        key={o.value}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => pick(o.value)}
                        className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left outline-none transition focus-visible:ring-2 focus-visible:ring-gold-300 ${
                          active ? 'bg-gold-50' : 'hover:bg-ink/[0.03] active:bg-ink/5'
                        }`}
                      >
                        {Icon ? (
                          <span
                            className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${active ? 'bg-ink text-gold-300' : 'bg-gold-100 text-gold-700'}`}
                          >
                            <Icon className="size-5" />
                          </span>
                        ) : null}
                        <span className="min-w-0 flex-1">
                          <span className={`block truncate text-[15px] ${active ? 'font-bold text-ink' : 'font-semibold text-ink/85'}`}>{o.label}</span>
                          {o.hint ? <span className="block truncate text-xs text-ink/60">{o.hint}</span> : null}
                        </span>
                        <span
                          className={`flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition ${
                            active ? 'border-gold-500 bg-gold-500 text-white' : 'border-ink/15'
                          }`}
                        >
                          {active ? <Check className="size-3.5" strokeWidth={3} /> : null}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
