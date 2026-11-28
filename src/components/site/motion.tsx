'use client'

import { useEffect, useRef, useSyncExternalStore } from 'react'
import { cn } from '@/lib/utils'

// Scroll motion for the public website. The CSS lives in globals.css under
// "Public website motion".
//
// Nothing here hides content on the server or before JavaScript runs: an
// element starts visible and is only hidden once the observer has seen that
// it is off screen. So the pages read normally with scripts off, and search
// engines see everything.

const REDUCED = '(prefers-reduced-motion: reduce)'

/** True when the visitor's device asks for reduced motion. */
export function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(REDUCED)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(REDUCED).matches,
    () => false
  )
}

type From = 'up' | 'down' | 'left' | 'right' | 'scale' | 'fade'

const FROM: Record<From, string> = {
  up: 'translate3d(0, 40px, 0)',
  down: 'translate3d(0, -40px, 0)',
  left: 'translate3d(-56px, 0, 0)',
  right: 'translate3d(56px, 0, 0)',
  scale: 'scale(0.94)',
  fade: 'none',
}

// Sideways and scale reveals leave the way they came; vertical ones carry on
// in the direction of travel when they leave through the top of the screen.
const EXIT: Record<From, string> = {
  up: 'translate3d(0, -40px, 0)',
  down: 'translate3d(0, -40px, 0)',
  left: FROM.left,
  right: FROM.right,
  scale: FROM.scale,
  fade: 'none',
}

const STEPS = Array.from({ length: 21 }, (_, i) => i / 20)

/**
 * Slides its content in as it scrolls into view and out again as it leaves.
 *
 * The outer element is what gets watched and it never moves; only the inner
 * one is transformed. Watching the moving element itself would feed back on
 * the measurement and make it flicker at the edge of the screen.
 */
export function Reveal({
  from = 'up',
  delay = 0,
  once = false,
  className,
  children,
}: {
  from?: From
  /** Milliseconds to wait before coming in. Use it to stagger siblings. */
  delay?: number
  /** Come in once and stay, instead of leaving when scrolled past. */
  once?: boolean
  className?: string
  children: React.ReactNode
}) {
  const outer = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const watched = outer.current
    const moved = inner.current
    if (!watched || !moved) return
    if (window.matchMedia(REDUCED).matches) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.intersectionRect.height
        const needed = Math.min(
          entry.boundingClientRect.height * 0.3,
          window.innerHeight * 0.18
        )
        const shown = entry.isIntersecting && visible >= needed
        moved.dataset.exit = entry.boundingClientRect.top < 0 ? 'top' : 'bottom'
        moved.dataset.shown = shown ? 'true' : 'false'
        if (shown && once) observer.disconnect()
      },
      { threshold: STEPS }
    )
    observer.observe(watched)
    return () => observer.disconnect()
  }, [once])

  return (
    <div ref={outer} className={className}>
      <div
        ref={inner}
        className="site-reveal h-full"
        style={
          {
            '--reveal-from': FROM[from],
            '--reveal-exit': EXIT[from],
            '--reveal-delay': `${delay}ms`,
          } as React.CSSProperties
        }
      >
        {children}
      </div>
    </div>
  )
}

/**
 * A thin gold bar down the right edge that fills as the page is scrolled.
 * Decorative: hidden from assistive technology.
 */
export function ScrollProgress() {
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = bar.current
    if (!el) return
    let frame = 0
    const update = () => {
      frame = 0
      const max = document.documentElement.scrollHeight - window.innerHeight
      const progress = max > 0 ? Math.min(1, window.scrollY / max) : 0
      el.style.transform = `scaleY(${progress})`
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-y-0 right-0 z-50 hidden w-[3px] bg-primary/10 sm:block"
    >
      <div
        ref={bar}
        className="h-full w-full origin-top bg-[#c9a868]"
        style={{ transform: 'scaleY(0)' }}
      />
    </div>
  )
}

/**
 * Fills a vertical line in step with how far its parent has been scrolled
 * through. Used by the "How we work" timeline.
 */
export function ScrollFill({ className }: { className?: string }) {
  const fill = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = fill.current
    const track = el?.parentElement
    if (!el || !track) return
    if (window.matchMedia(REDUCED).matches) {
      el.style.transform = 'scaleY(1)'
      return
    }
    let frame = 0
    const update = () => {
      frame = 0
      const rect = track.getBoundingClientRect()
      // 0 when the top of the track reaches 70% down the screen, 1 when the
      // bottom of it does.
      const line = window.innerHeight * 0.7
      const progress = Math.min(1, Math.max(0, (line - rect.top) / rect.height))
      el.style.transform = `scaleY(${progress})`
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <div
      ref={fill}
      aria-hidden
      className={cn('absolute inset-0 origin-top bg-[#c9a868]', className)}
      style={{ transform: 'scaleY(0)' }}
    />
  )
}
