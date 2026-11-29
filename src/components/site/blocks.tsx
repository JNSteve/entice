import Link from 'next/link'
import { ArrowRightIcon, PhoneIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { company } from '@/content/site/company'
import { shown } from '@/content/site/claims'
import { Arc } from './decor'
import { Reveal } from './motion'

// Building blocks for the public website. Server components only.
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
      <div
        className={cn(
          'mx-auto w-full max-w-6xl px-5 py-16 sm:px-8 md:py-24',
          className
        )}
      >
        {children}
      </div>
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
    <div className={cn('flex max-w-2xl flex-col gap-4', className)}>
      {eyebrow && <Eyebrow onNavy={onNavy}>{eyebrow}</Eyebrow>}
      <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        {title}
      </h2>
      {lead && (
        <p
          className={cn(
            'text-lg leading-relaxed',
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
      <Arc className="absolute -right-24 bottom-0 hidden w-[44rem] opacity-40 md:block" />
      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-5 px-5 pb-14 pt-32 sm:px-8 md:pb-20 md:pt-44">
        <div className="site-rise" style={rise(0)}>
          <Eyebrow onNavy>{eyebrow}</Eyebrow>
        </div>
        <h1
          className="site-rise max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl"
          style={rise(120)}
        >
          {title}
        </h1>
        {lead && (
          <p
            className="site-rise max-w-2xl text-lg leading-relaxed text-primary-foreground/75"
            style={rise(240)}
          >
            {lead}
          </p>
        )}
      </div>
    </section>
  )
}

const BUTTON =
  'inline-flex h-12 items-center justify-center gap-2 rounded-md px-6 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2'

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
    <section className="relative overflow-hidden bg-primary text-primary-foreground">
      <Arc className="absolute -left-40 -top-10 w-[40rem] rotate-180 opacity-25" delay={0} square={false} />
      <div className="relative mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-20 sm:px-8 md:flex-row md:items-center md:justify-between md:py-28">
        <Reveal from="left" className="max-w-2xl">
          <div className="flex flex-col gap-3">
            <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-5xl">
              {title}
            </h2>
            <p className="text-lg leading-relaxed text-primary-foreground/75">
              {body}
            </p>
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
        <li key={i} className="flex gap-3 leading-relaxed">
          <span
            aria-hidden
            className="mt-[0.6em] size-1.5 shrink-0 bg-[#c9a868]"
          />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  )
}
