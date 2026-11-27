import { cn } from '@/lib/utils'

/**
 * Marks a claim the owner has not confirmed yet. Unconfirmed claims only
 * render outside production (src/content/site/claims.ts), so this tag can
 * never appear on the live site.
 */
export function ClaimTag({
  confirmed,
  className,
}: {
  confirmed: boolean
  className?: string
}) {
  if (confirmed) return null
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center rounded-sm border border-amber-300 bg-amber-100 px-1.5 py-0.5 align-middle text-[0.65rem] font-semibold uppercase tracking-wide text-amber-900',
        className
      )}
    >
      Unconfirmed
    </span>
  )
}
