'use client'

import { useEffect, useRef, useState } from 'react'
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PauseIcon,
  PlayIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { usePrefersReducedMotion } from './motion'

export type Slide = {
  /** The picture, rendered by the server (a PhotoSlot with `cover`). */
  node: React.ReactNode
  caption: string
}

/**
 * The counter, caption, arrows and progress bars only appear once the cover
 * has this many photos. With two they looked thin, so the owner asked for
 * them to come off for now (2026-12-03); the photos still rotate. They come
 * back by themselves when a third cover photo is added.
 */
const CONTROLS_FROM = 3

/**
 * Full-bleed photo slider for the home page hero. Fills its positioned
 * parent. Cross-fades with a slow push-in, advances on a timer, and can be
 * swiped, stepped with the arrows or the keyboard, and paused.
 *
 * Auto-advance stops for visitors who ask for reduced motion, while the
 * pointer or keyboard focus is on the controls, and when the tab is hidden.
 */
export function PhotoSlider({
  slides,
  interval = 6000,
  className,
}: {
  slides: Slide[]
  interval?: number
  className?: string
}) {
  const reduced = usePrefersReducedMotion()
  const [index, setIndex] = useState(0)
  const [userPaused, setUserPaused] = useState(false)
  const [hovering, setHovering] = useState(false)
  const swipeStart = useRef<number | null>(null)

  const count = slides.length
  const showControls = count >= CONTROLS_FROM
  const playing = !reduced && !userPaused && !hovering && count > 1
  const go = (step: number) => setIndex((i) => (i + step + count) % count)

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % count)
    }, interval)
    return () => window.clearTimeout(timer)
  }, [playing, index, interval, count])

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label="Photos of our work"
      className={cn('absolute inset-0 overflow-hidden', className)}
      onPointerDown={(e) => {
        swipeStart.current = e.clientX
      }}
      onPointerUp={(e) => {
        const start = swipeStart.current
        swipeStart.current = null
        if (start === null) return
        const dx = e.clientX - start
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
      }}
      onPointerCancel={() => {
        swipeStart.current = null
      }}
    >
      {slides.map((slide, i) => {
        const active = i === index
        return (
          <div
            key={i}
            role="group"
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}: ${slide.caption}`}
            aria-hidden={!active}
            className={cn(
              'absolute inset-0 transition-opacity duration-[1200ms] ease-out',
              active ? 'opacity-100' : 'opacity-0'
            )}
          >
            {/* Re-keyed on activation so the push-in restarts each time. */}
            <div
              key={active ? `on-${index}` : 'off'}
              className={cn('absolute inset-0', active && 'site-kenburns')}
            >
              {slide.node}
            </div>
          </div>
        )
      })}

      {/* With too few photos for the full controls, the pictures just rotate.
          Keyboard and screen reader users still get a way to stop them: this
          button is invisible until it takes keyboard focus. */}
      {!showControls && count > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-8 z-10 md:bottom-12">
          <div className="site-shell flex justify-end">
            <SliderButton
              label={userPaused ? 'Play the slideshow' : 'Pause the slideshow'}
              onClick={() => setUserPaused((v) => !v)}
              className="opacity-0 focus-visible:pointer-events-auto focus-visible:opacity-100"
            >
              {userPaused || reduced ? (
                <PlayIcon aria-hidden className="size-3.5" />
              ) : (
                <PauseIcon aria-hidden className="size-3.5" />
              )}
            </SliderButton>
          </div>
        </div>
      )}

      {/* Controls: bottom right of the content column, clear of the headline. */}
      {showControls && (
      <div className="pointer-events-none absolute inset-x-0 bottom-8 z-10 md:bottom-12">
      <div className="site-shell flex justify-end">
      <div
        className="pointer-events-auto flex w-full flex-col gap-4 md:w-[22rem]"
        onPointerEnter={() => setHovering(true)}
        onPointerLeave={() => setHovering(false)}
        onFocus={() => setHovering(true)}
        onBlur={() => setHovering(false)}
        onPointerDown={(e) => e.stopPropagation()}
        onPointerUp={(e) => e.stopPropagation()}
      >
        <div className="flex items-end justify-between gap-4">
          <p className="flex items-baseline gap-3 text-white">
            <span className="shrink-0 font-mono text-xs whitespace-nowrap text-white/70">
              {`${String(index + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`}
            </span>
            <span key={index} className="site-rise text-sm font-medium">
              {slides[index].caption}
            </span>
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <SliderButton label="Previous photo" onClick={() => go(-1)}>
              <ChevronLeftIcon aria-hidden className="size-4" />
            </SliderButton>
            <SliderButton
              label={userPaused ? 'Play the slideshow' : 'Pause the slideshow'}
              onClick={() => setUserPaused((v) => !v)}
            >
              {userPaused || reduced ? (
                <PlayIcon aria-hidden className="size-3.5" />
              ) : (
                <PauseIcon aria-hidden className="size-3.5" />
              )}
            </SliderButton>
            <SliderButton label="Next photo" onClick={() => go(1)}>
              <ChevronRightIcon aria-hidden className="size-4" />
            </SliderButton>
          </div>
        </div>

        {/* One segment per slide; the active one fills over the interval. */}
        <div className="flex gap-2" aria-hidden>
          {slides.map((_, i) => (
            <span key={i} className="h-0.5 flex-1 overflow-hidden bg-white/25">
              <span
                key={i === index ? `fill-${index}-${playing}` : 'idle'}
                className="block h-full origin-left bg-[#c9a868]"
                style={
                  i === index
                    ? playing
                      ? { animation: `site-progress ${interval}ms linear both` }
                      : { transform: 'scaleX(1)' }
                    : { transform: i < index ? 'scaleX(1)' : 'scaleX(0)' }
                }
              />
            </span>
          ))}
        </div>
      </div>
      </div>
      </div>
      )}
    </div>
  )
}

function SliderButton({
  label,
  onClick,
  className,
  children,
}: {
  label: string
  onClick: () => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'inline-flex size-10 items-center justify-center rounded-full border border-white/30 text-white transition-colors hover:border-[#c9a868] hover:bg-[#c9a868] hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a868]',
        className
      )}
    >
      {children}
    </button>
  )
}
