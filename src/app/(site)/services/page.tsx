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

      {/* Jump links */}
      <nav
        aria-label="Services on this page"
        className="border-b border-border bg-card"
      >
        <ul className="mx-auto flex w-full max-w-6xl flex-wrap gap-x-6 gap-y-2 px-5 py-4 sm:px-8">
          {services.map((service) => (
            <li key={service.slug}>
              <Link
                href={`#${service.slug}`}
                className="text-sm font-medium text-primary/80 hover:text-primary hover:underline"
              >
                {service.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {services.map((service, i) => {
        const pending = visible(service.pending)
        return (
          <Section
            key={service.slug}
            id={service.slug}
            tone={i % 2 === 0 ? 'ground' : 'white'}
          >
            <div className="grid gap-10 lg:grid-cols-2 lg:items-start lg:gap-16">
              <div className={cn('flex flex-col gap-6', i % 2 === 1 && 'lg:order-2')}>
                <div className="flex flex-col gap-3">
                  <span className="font-mono text-xs text-muted-foreground">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <h2 className="text-3xl font-semibold tracking-tight text-balance text-primary sm:text-4xl">
                    {service.name}
                  </h2>
                </div>
                <p className="text-lg leading-relaxed">{service.intro}</p>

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

                <div className="flex flex-col gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.18em] text-primary/70">
                    Who it is for
                  </h3>
                  <p className="leading-relaxed text-muted-foreground">
                    {service.forWho}
                  </p>
                </div>

                <div className="pt-2">
                  <QuoteButton href={`/contact?service=${service.slug}`}>
                    Ask about this service
                  </QuoteButton>
                </div>
              </div>

              <PhotoSlot
                photo={service.photo}
                className={cn(i % 2 === 1 && 'lg:order-1')}
              />
            </div>
          </Section>
        )
      })}

      <CtaBand />
    </>
  )
}
