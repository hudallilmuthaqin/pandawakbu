import type { NewsStatus } from '../../lib/content.ts'

/** Label & warna badge status informasi. */
export const STATUS_BADGE: Record<NewsStatus, { label: string; className: string }> = {
  ON_GOING: { label: 'On-Going', className: 'bg-green-100 text-green-700' },
  COMING_SOON: { label: 'Coming Soon', className: 'bg-gold-100 text-gold-700' },
  FINISHED: { label: 'Selesai', className: 'bg-ink/10 text-ink/60' },
}
