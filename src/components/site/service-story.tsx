'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { LongLink } from './long-link'
import { Reveal } from './motion'

export type StoryItem = {
  slug: string
  name: string
  short: string
  href: string
  /**
   * The picture, rendered by the server (a PhotoSlot). Null for a service
   * with no photo: its block is then words only, under a ruled line.
   */
  node: React.ReactNode
}

const ROW = 3.25 // rem: height of one row in the pinned list

/**
 * The services as a scroll story. On wide screens a navy panel stays pinned
 * on the left listing the services while the picture and words for each one
 * scroll past on the right; the list follows along, its gold marker sliding
 * to whichever service is at the middle of the screen. On narrow screens the
 * panel is dropped and the blocks simply stack.
 */
export function ServiceStory({ items }: { items: StoryItem[] }) {
  const [active, setActive] = useState(0)
  const blocks = useRef<(HTMLElement | null)[]>([])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActive(Number((entry.target as HTMLElement).dataset.index))
          }
        }
      },
      // A thin band across the middle of the screen: whichever block crosses
      // it is the active one.
      { rootMargin: '-48% 0px -48% 0px' }
    )
    for (const el of blocks.current) if (el) observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div className="grid gap-12 lg:grid-cols-[19rem_minmax(0,1fr)] lg:gap-16 xl:grid-cols-[21rem_minmax(0,1fr)] xl:gap-24">
      <div className="hidden lg:block">
        <nav
          aria-label="Services"
          className="sticky top-28 rounded-lg bg-primary px-8 py-9 text-primary-foreground"
        >
          <p className="font-mono text-xs text-white/50">
            {`${String(active + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`}
          </p>
          <ol className="relative mt-5">
            <span
              aria-hidden
              className="absolute left-0 top-0 w-0.5 bg-[#c9a868] transition-transform duration-500 ease-out"
              style={{
                height: `${ROW}rem`,
                transform: `translateY(${active * ROW}rem)`,
              }}
            />
            {items.map((item, i) => (
              <li key={item.slug} style={{ height: `${ROW}rem` }}>
                <a
                  href={`#do-${item.slug}`}
                  aria-current={i === active ? 'true' : undefined}
                  className={cn(
                    'flex h-full items-center pl-5 text-[0.95rem] leading-snug transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a868]',
                    i === active
                      ? 'font-semibold text-white'
                      : 'text-white/50 hover:text-white/80'
                  )}
                >
                  {item.name}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      </div>

      <div className="flex flex-col gap-20 lg:gap-32">
        {items.map((item, i) => (
          <article
            key={item.slug}
            id={`do-${item.slug}`}
            data-index={i}
            ref={(el) => {
              blocks.current[i] = el
            }}
            className="flex scroll-mt-28 flex-col gap-8"
          >
            {item.node && (
              <Reveal from={i % 2 === 0 ? 'right' : 'left'}>{item.node}</Reveal>
            )}
            <Reveal delay={item.node ? 120 : 0}>
              <div
                className={cn(
                  'flex flex-col gap-4',
                  // No picture: a ruled line and the gold square open the
                  // block instead, so it reads as a block of its own.
                  !item.node && 'border-t border-border pt-8'
                )}
              >
                {!item.node && <span aria-hidden className="mb-1 size-2 bg-[#c9a868]" />}
                <h3 className="site-h3 text-primary lg:text-[2rem] lg:leading-[1.15]">
                  {item.name}
                </h3>
                <p className="site-lead max-w-xl text-muted-foreground">
                  {item.short}
                </p>
                <div className="pt-1">
                  <LongLink href={item.href}>Read more</LongLink>
                </div>
              </div>
            </Reveal>
          </article>
        ))}
      </div>
    </div>
  )
}
