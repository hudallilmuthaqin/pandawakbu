/** Foto member; kalau belum ada foto, tampilkan inisial nama. */
export function MemberAvatar({ name, photoUrl, className = '' }: { name: string; photoUrl: string | null; className?: string }) {
  if (photoUrl) {
    return <img src={photoUrl} alt={`Foto ${name}`} className={`rounded-full object-cover ${className}`} />
  }
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
  return (
    <div
      role="img"
      aria-label={`Foto ${name}`}
      className={`bg-gold-gradient flex items-center justify-center rounded-full font-extrabold text-ink ${className}`}
    >
      {initials}
    </div>
  )
}
