/** Ikon lapangan bulu tangkis (tampak atas). */
export function CourtIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" className={className} aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="1.5" />
      <path d="M12 5v14M2 8.5h20M2 15.5h20M6 8.5v7M18 8.5v7" />
    </svg>
  )
}
