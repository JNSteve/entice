'use client'

import { useRef } from 'react'
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'

// The rail's left edge: on the content column (.site-shell), however wide the
// screen is.
const EDGE =
  'max(var(--site-gutter), calc((100% - var(--site-max)) / 2 + var(--site-gutter)))'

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
    <div className="flex flex-col gap-12 lg:gap-16">
      <div className="site-shell flex items-end justify-between gap-6">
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
          // Left edge on the content column (.site-shell); bleed to the right.
          // Percentages here are of the rail's own parent, which is the full
          // width of the band, so this matches the column exactly.
          paddingInline: `${EDGE} var(--site-gutter)`,
          scrollPaddingInline: `${EDGE} var(--site-gutter)`,
        }}
      >
        {children}
      </div>
    </div>
  )
}
