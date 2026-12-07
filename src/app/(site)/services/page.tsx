import type { Metadata } from 'next'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { company } from '@/content/site/company'
import { services } from '@/content/site/services'
import { visible } from '@/content/site/claims'
import {
  CtaBand,
  PageIntro,
  QuoteButton,
  Section,
  SquareList,
} from '@/components/site/blocks'
import { ClaimTag } from '@/components/site/claim-tag'
import { Reveal } from '@/components/site/motion'
import { PhotoSlot } from '@/components/site/photo-slot'

export const metadata: Metadata = {
  title: 'Services',
  description: `Asbestos removal and remediation, demolition and strip-out, civil works, contaminated land remediation and hazardous materials across ${company.serviceArea}.`,
  alternates: { canonical: '/services' },
}

export default function ServicesPage() {
  return (
    <>
      <PageIntro
        eyebrow="Services"
        title="What we do."
        lead="Five services that usually turn up on the same job. We can take on one of them or run the whole sequence, from the first hazard to a site that is ready to build on."
      />

      {/* Jump links: stay under the header while the page scrolls. */}
      <nav
        aria-label="Services on this page"
        className="sticky top-16 z-20 border-b border-border bg-card/95 backdrop-blur"
      >
        <ul className="site-shell site-rail flex gap-x-8 overflow-x-auto py-1.5">
          {services.map((service) => (
            <li key={service.slug} className="shrink-0">
              <Link
                href={`#${service.slug}`}
                className="block py-3 text-sm font-medium whitespace-nowrap text-primary/75 transition-colors hover:text-primary"
              >
                {service.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {services.map((service, i) => {
        const pending = visible(service.pending)
        const flip = i % 2 === 1

        const heading = (
          <>
            <h2 className="site-h2 text-primary">{service.name}</h2>
            <p className="site-lead">{service.intro}</p>
          </>
        )
        const covers = (
          <div className="flex flex-col gap-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-primary/70">
              What it covers
            </h3>
            <SquareList
              items={[
                ...service.includes,
                ...pending.map((p) => (
                  <span key={p.value}>
                    {p.value} <ClaimTag confirmed={p.confirmed} />
                  </span>
                )),
              ]}
            />
          </div>
        )
        const forWho = (
          <div className="flex flex-col gap-3 border-t border-border pt-7">
            <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-primary/70">
              Who it is for
            </h3>
            <p className="leading-relaxed text-muted-foreground">{service.forWho}</p>
          </div>
        )
        const ask = (
          <QuoteButton href={`/contact?service=${service.slug}`}>
            Ask about this service
          </QuoteButton>
        )

        return (
          <Section
            key={service.slug}
            id={service.slug}
            tone={flip ? 'white' : 'ground'}
          >
            {service.photo ? (
              <div className="grid gap-12 lg:grid-cols-2 lg:items-start lg:gap-20 xl:gap-28">
                {/* The words come in from one side, the picture from the other. */}
                <Reveal from={flip ? 'right' : 'left'} className={cn(flip && 'lg:order-2')}>
                  <div className="flex flex-col gap-7">
                    {heading}
                    {covers}
                    {forWho}
                    <div className="pt-1">{ask}</div>
                  </div>
                </Reveal>

                <Reveal
                  from={flip ? 'left' : 'right'}
                  delay={140}
                  className={cn(flip && 'lg:order-1')}
                >
                  <div className="relative">
                    <div
                      aria-hidden
                      className={cn(
                        'absolute -bottom-3 hidden h-full w-full rounded-lg border border-[#c9a868]/60 sm:block',
                        flip ? '-left-3' : '-right-3'
                      )}
                    />
                    <PhotoSlot
                      photo={service.photo}
                      tone={i}
                      // The first picture is on screen when the page opens.
                      eager={i === 0}
                      ratio="aspect-[4/3] lg:aspect-[4/5]"
                      className="relative"
                    />
                  </div>
                </Reveal>
              </div>
            ) : (
              // No photo of this kind of work yet: words only, across both
              // columns. Heading and button on the left, the detail on the
              // right. On a phone they stack in reading order, button last.
              // grid-rows auto/1fr: the button's row takes up the slack, so
              // the button always sits straight under the intro.
              <div className="grid gap-y-7 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-20 xl:gap-x-28">
                <Reveal from="left" className="lg:col-start-1 lg:row-start-1">
                  <div className="flex flex-col gap-7">{heading}</div>
                </Reveal>
                <Reveal
                  from="right"
                  delay={140}
                  className="lg:col-start-2 lg:row-span-2 lg:row-start-1"
                >
                  {/* lg:pt-2: the small heading starts level with the big one. */}
                  <div className="flex flex-col gap-7 lg:pt-2">
                    {covers}
                    {forWho}
                  </div>
                </Reveal>
                <Reveal from="left" delay={80} className="pt-1 lg:col-start-1 lg:row-start-2">
                  {ask}
                </Reveal>
              </div>
            )}
          </Section>
        )
      })}

      <CtaBand />
    </>
  )
}
