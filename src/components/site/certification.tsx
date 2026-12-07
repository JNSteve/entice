import Image from 'next/image'
import { certification } from '@/content/site/certification'
import { shown } from '@/content/site/claims'
import { HairlineColumns, Section, SectionHeading } from './blocks'
import { cn } from '@/lib/utils'
import { ClaimTag } from './claim-tag'
import { LongLink } from './long-link'
import { Reveal } from './motion'

/**
 * The certifier's three Q-Marks on a white plate. They are always on white
 * (their lettering is black) and never altered: see the rules in
 * src/content/site/certification.ts. The plate shrinks with its container, so
 * the marks stay in one row on any phone.
 */
export function CertificationMarks({
  compact = false,
  className,
}: {
  /** The small plate for the footer. */
  compact?: boolean
  className?: string
}) {
  const cert = shown(certification)
  if (!cert) return null
  return (
    <ul
      className={cn(
        'grid w-full grid-cols-3 rounded-lg bg-white',
        compact ? 'max-w-[17rem] gap-3 p-3' : 'max-w-[26rem] gap-4 p-4 sm:gap-5 sm:p-5',
        className
      )}
    >
      {cert.standards.map((s) => (
        <li key={s.number}>
          <Image
            src={`/site/marks/${s.mark}`}
            alt={`ISO ${s.number} certified, ${cert.body}`}
            width={1000}
            height={1000}
            sizes={compact ? '80px' : '(min-width: 640px) 112px, 30vw'}
            className="h-auto w-full"
          />
        </li>
      ))}
    </ul>
  )
}

/**
 * The ISO certification band: the three standards in large figures, what each
 * one means for a client, the certifier's marks, who certified them and where
 * to check.
 */
export function CertificationBand() {
  const cert = shown(certification)
  if (!cert) return null

  return (
    <Section id="certification" tone="navy">
      {/* The marks sit beside the heading once there is room for both
          (xl), and under it before that. */}
      <div className="flex flex-col gap-10 xl:flex-row xl:items-end xl:justify-between xl:gap-20">
        <Reveal>
          <SectionHeading onNavy eyebrow={cert.eyebrow} title={cert.title} lead={cert.lead} />
          <ClaimTag confirmed={certification.confirmed} className="mt-4" />
        </Reveal>
        <Reveal from="right" delay={120} className="xl:w-[26rem] xl:shrink-0">
          <CertificationMarks />
        </Reveal>
      </div>

      <HairlineColumns onNavy className="mt-12 lg:mt-16">
        {cert.standards.map((s) => (
          // Phones: figure, name and words stacked. Tablets (the cells are
          // still one to a row there): the figure on the left, the words
          // beside it, so the band is not three screens tall. Wide screens:
          // stacked again, three cells across.
          <div
            key={s.number}
            className="flex h-full flex-col gap-4 sm:max-lg:flex-row sm:max-lg:gap-10"
          >
            <h3 className="flex flex-col gap-5 sm:max-lg:w-60 sm:max-lg:shrink-0">
              <span className="flex items-baseline gap-3">
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c9a868]">
                  ISO
                </span>
                <span className="text-6xl font-semibold leading-none tracking-[-0.04em] tabular-nums xl:text-7xl">
                  {s.number}
                </span>
              </span>
              <span className="site-h3">{s.name}</span>
            </h3>
            <div className="flex flex-1 flex-col gap-4 sm:max-lg:pt-2">
              <p className="leading-relaxed text-primary-foreground/70">{s.meaning}</p>
              <p className="mt-auto pt-4 text-xs leading-relaxed text-primary-foreground/55 sm:max-lg:pt-0">
                {`ISO ${s.number}:${s.edition}`}
                <span aria-hidden className="px-2">
                  ·
                </span>
                {`Certificate ${s.certificate}`}
              </p>
            </div>
          </div>
        ))}
      </HairlineColumns>

      <Reveal>
        <div className="flex flex-col gap-8 border-t border-white/15 pt-8 lg:flex-row lg:items-center lg:justify-between lg:gap-16 lg:pt-10">
          <p className="max-w-2xl text-sm leading-relaxed text-primary-foreground/70">
            {`Certified by ${cert.body}, a certification body accredited by `}
            {/* Never break the name at its hyphen. */}
            <span className="whitespace-nowrap">{cert.accreditation}</span>
            {`. Scope of certification: ${cert.scope}.`}
          </p>
          <div className="flex shrink-0 flex-col items-start gap-6 sm:flex-row sm:gap-10">
            <LongLink href={cert.verifyUrl} onNavy external>
              Verify the certificates
            </LongLink>
            <LongLink href="/contact" onNavy>
              Ask for copies
            </LongLink>
          </div>
        </div>
      </Reveal>
    </Section>
  )
}

/**
 * The certification in one line, for the cover of the home page: most
 * visitors never reach the band further down. It is a link to that band.
 * Written for a navy or photo background.
 */
export function CertificationLine() {
  const cert = shown(certification)
  if (!cert) return null

  // "ISO 9001, ISO 14001 and ISO 45001". The non-breaking space keeps each
  // "ISO" with its number when the line wraps on a phone.
  const names = cert.standards.map((s) => `ISO\u00a0${s.number}`)
  const list = `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

  return (
    <a
      href="#certification"
      className="-my-2 inline-flex items-start gap-3 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-white/85 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a868]"
    >
      {/* mt-1: level with the first line of words when they wrap. */}
      <span aria-hidden className="mt-1 size-2 shrink-0 bg-[#c9a868]" />
      <span className="text-balance">{`Certified to ${list}`}</span>
    </a>
  )
}
