import type { BaseSyntheticEvent } from 'react'
import type { FieldErrors, FieldValues } from 'react-hook-form'

/**
 * Pengganti fokus-otomatis react-hook-form (pakai bersama `shouldFocusError: false`).
 * Bawaan RHF memfokuskan field error menurut urutan registrasi, sehingga field
 * berbasis <Controller> (mis. SheetSelect/AdminSelect) selalu kebagian terakhir.
 * Di sini yang difokuskan adalah field error pertama sesuai urutan di layar.
 */
export function focusFirstInvalid<T extends FieldValues>(errors: FieldErrors<T>, e?: BaseSyntheticEvent) {
  const form = e?.target
  if (!(form instanceof HTMLFormElement)) return
  // Tunggu render ulang supaya aria-invalid sudah terpasang.
  setTimeout(() => {
    const byAria = form.querySelector<HTMLElement>('[aria-invalid="true"]')
    const byName = Object.keys(errors)
      .map((k) => form.querySelector<HTMLElement>(`[name="${CSS.escape(k)}"], #${CSS.escape(k)}`))
      .find(Boolean)
    const el = byAria ?? byName
    if (!el) return
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }, 0)
}
