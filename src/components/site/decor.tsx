import { cn } from '@/lib/utils'

/**
 * The gold arc and square from the logo, drawn as a line that traces itself
 * in when the page loads. Decorative only.
 */
export function Arc({
  className,
  delay = 300,
  square = true,
}: {
  className?: string
  /** Milliseconds before the line starts drawing. */
  delay?: number
  /** Draw the logo's square under the arc. Off where the arc is only a curve. */
  square?: boolean
}) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 800 260"
      fill="none"
      className={cn('pointer-events-none', className)}
    >
      <path
        d="M10 250 Q 400 -130 790 250"
        stroke="#c9a868"
        strokeWidth="1.5"
        strokeLinecap="round"
        className="site-draw"
        style={
          {
            '--draw-length': 1000,
            '--rise-delay': `${delay}ms`,
          } as React.CSSProperties
        }
      />
      {square && (
        <rect
          x="388"
          y="128"
          width="24"
          height="24"
          fill="#c9a868"
          className="site-rise"
          style={{ '--rise-delay': `${delay + 900}ms` } as React.CSSProperties}
        />
      )}
    </svg>
  )
}

/**
 * The service area as a route from north to south. The gold line grows along
 * it when the block is revealed (.site-route-fill in globals.css), and the
 * stops follow one after another.
 */
export function RouteLine({ stops }: { stops: string[] }) {
  return (
    <>
      {/* Wide screens: a horizontal route. */}
      <ol
        className="relative hidden md:grid"
        style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(0, 1fr))` }}
      >
        <span
          aria-hidden
          className="absolute top-[7px] h-px bg-primary/20"
          style={{
            left: `${50 / stops.length}%`,
            right: `${50 / stops.length}%`,
          }}
        >
          <span className="site-route-fill absolute inset-0 bg-[#c9a868]" />
        </span>
        {stops.map((stop, i) => (
          <li key={stop} className="relative flex flex-col items-center gap-4 text-center">
            <span
              aria-hidden
              className="size-[15px] rounded-full border-2 border-[#c9a868] bg-secondary"
            />
            <span className="text-sm font-semibold text-primary">{stop}</span>
            <span className="font-mono text-[0.7rem] text-muted-foreground">
              {i === 0 ? 'North' : i === stops.length - 1 ? 'South' : ' '}
            </span>
          </li>
        ))}
      </ol>

      {/* Narrow screens: the same route, top to bottom. */}
      <ol className="relative flex flex-col gap-5 pl-8 md:hidden">
        <span aria-hidden className="absolute bottom-2 left-[7px] top-2 w-px bg-[#c9a868]" />
        {stops.map((stop) => (
          <li key={stop} className="relative text-base font-semibold text-primary">
            <span
              aria-hidden
              className="absolute -left-8 top-1 size-[15px] rounded-full border-2 border-[#c9a868] bg-secondary"
            />
            {stop}
          </li>
        ))}
      </ol>
    </>
  )
}
