import { createContext, useContext } from 'react'
import { ApiError } from '../../lib/api.ts'

export type ToastKind = 'success' | 'error'

export const ToastContext = createContext<(message: string, kind?: ToastKind) => void>(() => {})

export function useToast() {
  return useContext(ToastContext)
}

/** Pesan error yang ramah dari hasil request. */
export function errorMessage(error: unknown, fallback = 'Terjadi kesalahan, coba lagi.') {
  if (error instanceof ApiError) {
    const fields = Object.values(error.fieldErrors)
    return fields.length > 0 ? fields[0] : error.message
  }
  return error instanceof Error ? error.message : fallback
}
