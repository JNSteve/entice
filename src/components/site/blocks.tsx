import Link from 'next/link'
import { ArrowRightIcon, PhoneIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { company } from '@/content/site/company'
import { shown } from '@/content/site/claims'
import { Arc } from './decor'
import { Reveal } from './motion'

// Building blocks for the public website. Server components only.
//
// The layout system lives in globals.css ("Public website layout system"):
//   .site-shell    the content column every band lines up on
//   .site-section  the space above and below a band
//   .site-h1/.site-h2/.site-h3/.site-lead  the type scale
// Pages compose these blocks and never size headings, gutters or band
// spacing themselves, so the pages cannot drift apart.
//
// Shapes: controls (buttons, fields) use rounded-md (8px in this theme);
// panels, cards and photos use rounded-lg (10px); icon-only buttons are round.
// Nothing else on the public site has a corner radius.
//
// Brand rule (globals.css): gold is an accent. Gold text is used on navy
// only, never on white; a gold button always carries navy text.

export const GOLD = '#c9a868'

type Tone = 'ground' | 'white' | 'navy' | 'tint'

const TONE: Record<Tone, string> = {
  ground: 'bg-background text-foreground',
  white: 'bg-card text-foreground',
  navy: 'bg-primary text-primary-foreground',
  tint: 'bg-secondary text-foreground',
}

/** A full-width band with the content column inside it. */
export function Section({
  id,
  tone = 'ground',
  className,
  children,
}: {
  id?: string
  tone?: Tone
  className?: string
  children: React.ReactNode
}) {
  return (
    // overflow-x-clip: blocks that slide in from the side must never widen
    // the page while they are parked off to one side.
    <section id={id} className={cn(TONE[tone], 'overflow-x-clip', id && 'scroll-mt-20')}>
      <div className={cn('site-shell site-section', className)}>{children}</div>
    </section>
  )
}

/** Small uppercase label led by the gold square from the logo. */
export function Eyebrow({
  children,
  onNavy = false,
}: {
  children: React.ReactNode
  onNavy?: boolean
}) {
  return (
    <p
      className={cn(
        'flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em]',
        onNavy ? 'text-[#c9a868]' : 'text-primary/70'
      )}
    >
      <span aria-hidden className="size-2 shrink-0 bg-[#c9a868]" />
      {children}
    </p>
  )
}

/** The heading of a band: label, title and an optional lead paragraph. */
export function SectionHeading({
  eyebrow,
  title,
  lead,
  onNavy = false,
  className,
}: {
  eyebrow?: string
  title: string
  lead?: string
  onNavy?: boolean
  className?: string
}) {
  return (
    <div className={cn('flex max-w-2xl flex-col gap-5', className)}>
      {eyebrow && <Eyebrow onNavy={onNavy}>{eyebrow}</Eyebrow>}
      <h2 className={cn('site-h2', !onNavy && 'text-primary')}>{title}</h2>
      {lead && (
        <p
          className={cn(
            'site-lead',
            onNavy ? 'text-primary-foreground/75' : 'text-muted-foreground'
          )}
        >
          {lead}
        </p>
      )}
    </div>
  )
}

/**
 * Navy band that opens every inner page. The header is fixed and see-through
 * at the top of the page, so this band carries the room for it. Its words
 * rise in one after another and the logo's arc draws itself behind them.
 */
export function PageIntro({
  eyebrow,
  title,
  lead,
}: {
  eyebrow: string
  title: string
  lead?: string
}) {
  const rise = (ms: number) => ({ '--rise-delay': `${ms}ms` }) as React.CSSProperties
  return (
    <section className="relative overflow-hidden bg-primary text-primary-foreground">
      <Arc
        className="absolute -right-32 bottom-0 hidden w-[46rem] opacity-60 lg:block"
        square={false}
      />
      <div className="site-shell relative flex flex-col gap-6 pb-16 pt-36 md:pb-24 md:pt-48">
        <div className="site-rise" style={rise(0)}>
          <Eyebrow onNavy>{eyebrow}</Eyebrow>
        </div>
        <h1 className="site-h1 site-rise max-w-4xl" style={rise(120)}>
          {title}
        </h1>
        {lead && (
          <p
            className="site-lead site-rise max-w-2xl text-primary-foreground/75"
            style={rise(240)}
          >
            {lead}
          </p>
        )}
      </div>
    </section>
  )
}

// One button shape for the whole site: 48px tall, rounded-md.
const BUTTON =
  'inline-flex h-12 items-center justify-center gap-2.5 rounded-md px-6 text-base font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2'

/** The gold primary button. */
export function QuoteButton({
  href = '/contact',
  children = 'Request a quote',
  className,
}: {
  href?: string
  children?: React.ReactNode
  className?: string
}) {
  return (
    <Link
      href={href}
      className={cn(
        BUTTON,
        'bg-[#c9a868] text-primary hover:bg-[#b8975a] focus-visible:outline-[#c9a868]',
        className
      )}
    >
      {children}
      <ArrowRightIcon aria-hidden className="size-4" />
    </Link>
  )
}

/** Tap-to-call. Renders nothing until the phone number is confirmed. */
export function CallButton({
  onNavy = false,
  className,
}: {
  onNavy?: boolean
  className?: string
}) {
  const phone = shown(company.phone)
  if (!phone) return null
  return (
    <a
      href={`tel:${phone.tel}`}
      className={cn(
        BUTTON,
        'border',
        onNavy
          ? 'border-white/30 text-white hover:bg-white/10 focus-visible:outline-white'
          : 'border-primary/25 text-primary hover:bg-primary/5 focus-visible:outline-primary',
        className
      )}
    >
      <PhoneIcon aria-hidden className="size-4" />
      {`Call ${phone.display}`}
    </a>
  )
}

export function ContactButtons({ onNavy = false }: { onNavy?: boolean }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <QuoteButton />
      <CallButton onNavy={onNavy} />
    </div>
  )
}

/** Closing call to action used at the foot of most pages. */
export function CtaBand({
  title = 'Tell us what you have found.',
  body = 'Send us the address, what you are dealing with and any report you have. We will tell you what happens next and what it is likely to involve.',
}: {
  title?: string
  body?: string
}) {
  return (
    <section className="overflow-hidden bg-primary text-primary-foreground">
      <div className="site-shell site-section flex flex-col gap-10 lg:flex-row lg:items-center lg:justify-between lg:gap-16">
        <Reveal from="left" className="max-w-2xl">
          <div className="flex flex-col gap-5">
            <h2 className="site-h2">{title}</h2>
            <p className="site-lead text-primary-foreground/75">{body}</p>
          </div>
        </Reveal>
        <Reveal from="right" delay={150} className="shrink-0">
          <ContactButtons onNavy />
        </Reveal>
      </div>
    </section>
  )
}

/** A list whose bullets are the gold square. */
export function SquareList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item, i) => (
        <li key={i} className="flex gap-3.5 leading-relaxed">
          <span
            aria-hidden
            className="mt-[0.62em] size-1.5 shrink-0 bg-[#c9a868]"
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}

// ─── Hairline columns ────────────────────────────────────────────────────────
//
// Three or four blocks of text side by side, ruled off by hairlines. The
// padding and the rules are worked out per cell from its position, so the
// first column's text starts on the content column's edge, the last one ends
// on it, and every cell in between has the same room either side of its rule.
// (An earlier version put `first:pl-0` on an inner wrapper, which matched
// every cell and left the text hard against the rules.)
//
// Class strings are written out in full because Tailwind only ships classes
// it can find as literal text.

const CELL_3 = [
  // stacked on phones and tablets (three columns of text are too narrow to
  // read there); three across from lg
  'py-8 lg:py-10 lg:pr-10 xl:pr-12',
  'py-8 border-t lg:border-t-0 lg:border-l lg:py-10 lg:px-10 xl:px-12',
  'py-8 border-t lg:border-t-0 lg:border-l lg:py-10 lg:pl-10 xl:pl-12',
]

const CELL_4 = [
  // stacked on phones; two across from sm; four across from lg
  'py-8 sm:pr-8 lg:py-10 xl:pr-10',
  'py-8 border-t sm:border-t-0 sm:border-l sm:pl-8 lg:py-10 lg:pr-8 xl:px-10',
  'py-8 border-t sm:pr-8 lg:border-t-0 lg:border-l lg:py-10 lg:pl-8 xl:px-10',
  'py-8 border-t sm:border-l sm:pl-8 lg:border-t-0 lg:py-10 xl:pl-10',
]

/**
 * Three or four columns ruled off by hairlines. Each child becomes one cell
 * and slides up into place a beat after the one before it.
 */
export function HairlineColumns({
  children,
  onNavy = false,
  className,
}: {
  /** Exactly three or four cells. */
  children: React.ReactNode[]
  onNavy?: boolean
  className?: string
}) {
  const four = children.length === 4
  const cells = four ? CELL_4 : CELL_3
  const rule = onNavy ? 'border-white/15' : 'border-border'
  return (
    <ul
      className={cn(
        'grid border-t',
        rule,
        four ? 'sm:grid-cols-2 lg:grid-cols-4' : 'lg:grid-cols-3',
        className
      )}
    >
      {children.map((child, i) => (
        <li key={i} className={cn(cells[i], rule)}>
          <Reveal delay={i * 110} className="h-full">
            {child}
          </Reveal>
        </li>
      ))}
    </ul>
  )
}

// Room for a two-line title once the cells sit three or four across (lg).
// Without it a title that wraps pushes its own body text lower than its
// neighbours'. Below lg the cells are wide enough for one-line titles.
// (line-height 1.25 x 2 lines = 2.5em)
const TITLE_ROWS = 'lg:min-h-[2.5em]'

/** The usual content of a hairline cell: gold square, title, a few lines. */
export function ColumnText({
  title,
  children,
  onNavy = false,
  footer,
  titleRows,
}: {
  title: React.ReactNode
  children: React.ReactNode
  onNavy?: boolean
  /** Sits at the bottom of the cell, level across the row. */
  footer?: React.ReactNode
  /**
   * Keep two lines for the title on wide screens, so the text under it starts
   * level in every cell. Leave off where every title is a word or two.
   */
  titleRows?: boolean
}) {
  return (
    <div className="flex h-full flex-col gap-4">
      <span aria-hidden className="size-2 bg-[#c9a868]" />
      <h3
        className={cn(
          'site-h3',
          !onNavy && 'text-primary',
          titleRows && TITLE_ROWS
        )}
      >
        {title}
      </h3>
      <div
        className={cn(
          'leading-relaxed',
          onNavy ? 'text-primary-foreground/70' : 'text-muted-foreground'
        )}
      >
        {children}
      </div>
      {footer && <div className="mt-auto pt-4">{footer}</div>}
    </div>
  )
}
