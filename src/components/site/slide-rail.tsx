'use client'

import { useRef } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'

/**
 * A row of cards that slides sideways: swipe or drag it, or use the arrows.
 * The row lines up with the page's content on the left and runs off the
 * right edge of the screen, so the next card is always peeking in.
 *
 * `heading` sits to the left of the arrows. Each child should be a fixed
 * width, `shrink-0` and `snap-start`.
 */
export function SlideRail({
  heading,
  label,
  children,
}: {
  heading: React.ReactNode
  /** Accessible name for the scrolling region. */
  label: string
  children: React.ReactNode
}) {
  const rail = useRef<HTMLDivElement>(null)

  const slide = (direction: 1 | -1) => {
    const el = rail.current
    if (!el) return
    el.scrollBy({ left: direction * el.clientWidth * 0.75, behavior: 'smooth' })
  }

  const arrow =
    'inline-flex size-11 items-center justify-center rounded-full border border-primary/25 text-primary transition-colors hover:border-primary hover:bg-primary hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'

  return (
    <div className="flex flex-col gap-10">
      <div className="mx-auto flex w-full max-w-6xl items-end justify-between gap-6 px-5 sm:px-8">
        {heading}
        <div className="flex shrink-0 gap-2">
          <button type="button" aria-label="Slide back" onClick={() => slide(-1)} className={arrow}>
            <ChevronLeftIcon aria-hidden className="size-5" />
          </button>
          <button type="button" aria-label="Slide forward" onClick={() => slide(1)} className={arrow}>
            <ChevronRightIcon aria-hidden className="size-5" />
          </button>
        </div>
      </div>
      <div
        ref={rail}
        role="region"
        aria-label={label}
        tabIndex={0}
        className="site-rail flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-smooth focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
        style={{
          // Left edge in line with the max-w-6xl content; bleed to the right.
          paddingInline:
            'max(1.25rem, calc((100vw - 72rem) / 2 + 2rem)) 1.25rem',
          scrollPaddingInline:
            'max(1.25rem, calc((100vw - 72rem) / 2 + 2rem)) 1.25rem',
        }}
      >
        {children}
      </div>
    </div>
  )
}
