import Link from 'next/link'
import { ChevronRightIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Small capitals link with a gold arrow whose line stretches on hover.
 * Works in server and client components alike (no hooks).
 */
export function LongLink({
  href,
  children,
  onNavy = false,
  className,
}: {
  href: string
  children: React.ReactNode
  onNavy?: boolean
  className?: string
}) {
  return (
    <Link
      href={href}
      className={cn(
        // py-3: the words are small, so the padding makes it a fair target.
        'group/long -my-3 inline-flex items-center gap-4 py-3 text-xs font-semibold uppercase tracking-[0.18em] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a868]',
        onNavy ? 'text-white' : 'text-primary',
        className
      )}
    >
      {children}
      <span aria-hidden className="flex items-center">
        <span className="site-arrow-line block h-px w-8 bg-[#c9a868] group-hover/long:w-14 group-focus-visible/long:w-14" />
        <ChevronRightIcon className="-ml-2 size-3.5 text-[#c9a868]" />
      </span>
    </Link>
  )
}
