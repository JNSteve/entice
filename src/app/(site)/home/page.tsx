import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRightIcon } from 'lucide-react'
import { company } from '@/content/site/company'
import { services } from '@/content/site/services'
import { about } from '@/content/site/about'
import { work } from '@/content/site/work'
import { visible } from '@/content/site/claims'
import {
  ContactButtons,
  CtaBand,
  Eyebrow,
  Section,
  SectionHeading,
} from '@/components/site/blocks'
import { ClaimTag } from '@/components/site/claim-tag'
import { JsonLd } from '@/components/site/json-ld'
import { PhotoSlot } from '@/components/site/photo-slot'
import { StandaloneRedirect } from '@/components/site/standalone-redirect'

// The public home page. Its route is /home; the proxy shows it at `/` to
// anyone who is not signed in (src/lib/site-routing.ts), so `/` is canonical.

export const metadata: Metadata = {
  title: { absolute: `${company.name} | ${company.tagline}` },
  description: company.description,
  alternates: { canonical: '/' },
}

export default function HomePage() {
  const featured = visible(work).slice(0, 3)

  return (
    <>
      <StandaloneRedirect />
      <JsonLd />

      {/* Hero */}
      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto grid w-full max-w-6xl gap-12 px-5 py-16 sm:px-8 md:py-24 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="flex flex-col gap-6">
            <Eyebrow onNavy>{company.hero.eyebrow}</Eyebrow>
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight text-balance sm:text-5xl lg:text-6xl">
              {company.hero.headline}
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-primary-foreground/75">
              {company.hero.lead}
            </p>
            <div className="pt-2">
              <ContactButtons onNavy />
            </div>
          </div>
          <div className="relative">
            <div
              aria-hidden
              className="absolute -bottom-3 -right-3 hidden h-full w-full rounded-md border border-[#c9a868]/50 sm:block"
            />
            <PhotoSlot
              photo={company.hero.photo}
              ratio="aspect-[16/10] lg:aspect-[4/5]"
              sizes="(min-width: 1024px) 45vw, 100vw"
              eager
              className="relative"
            />
          </div>
        </div>
      </section>

      {/* Services */}
      <Section>
        <SectionHeading
          eyebrow="What we do"
          title="Five services, one contractor."
          lead="Most jobs need more than one of them. We scope the lot and run it as a single job, with one point of contact and one set of records."
        />
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service, i) => (
            <li key={service.slug}>
              <Link
                href={`/services#${service.slug}`}
                className="group relative flex h-full flex-col gap-3 overflow-hidden rounded-md border border-border bg-card p-6 transition-colors hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span
                  aria-hidden
                  className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-[#c9a868] transition-transform duration-300 group-hover:scale-x-100 group-focus-visible:scale-x-100"
                />
                <span className="font-mono text-xs text-muted-foreground">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <h3 className="text-xl font-semibold tracking-tight text-primary">
                  {service.name}
                </h3>
                <p className="leading-relaxed text-muted-foreground">
                  {service.short}
                </p>
                <span className="mt-auto flex items-center gap-2 pt-3 text-sm font-semibold text-primary">
                  Read more
                  <ArrowRightIcon
                    aria-hidden
                    className="size-4 transition-transform group-hover:translate-x-1"
                  />
                </span>
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/contact"
              className="group flex h-full flex-col gap-3 rounded-md bg-primary p-6 text-primary-foreground transition-colors hover:bg-[#1d2a52] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span aria-hidden className="size-2 bg-[#c9a868]" />
              <h3 className="text-xl font-semibold tracking-tight">
                Not sure what you are dealing with?
              </h3>
              <p className="leading-relaxed text-primary-foreground/75">
                Describe what you have found. We will tell you what it is likely
                to be and what happens next.
              </p>
              <span className="mt-auto flex items-center gap-2 pt-3 text-sm font-semibold text-[#c9a868]">
                Send an enquiry
                <ArrowRightIcon
                  aria-hidden
                  className="size-4 transition-transform group-hover:translate-x-1"
                />
              </span>
            </Link>
          </li>
        </ul>
      </Section>

      {/* Why ECR */}
      <Section tone="white">
        <SectionHeading eyebrow={`Why ${company.shortName}`} title="Run by the people who do the work." />
        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {about.reasons.map((reason) => (
            <div key={reason.title} className="flex flex-col gap-3">
              <span aria-hidden className="h-px w-12 bg-[#c9a868]" />
              <h3 className="text-lg font-semibold tracking-tight text-primary">
                {reason.title}
              </h3>
              <p className="leading-relaxed text-muted-foreground">
                {reason.body}
              </p>
            </div>
          ))}
        </div>
      </Section>

      {/* Featured work: exists only when a card may be shown. */}
      {featured.length > 0 && (
        <Section>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading eyebrow="Our work" title="Recent jobs." />
            <Link
              href="/our-work"
              className="flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
            >
              See more of our work
              <ArrowRightIcon aria-hidden className="size-4" />
            </Link>
          </div>
          <ul className="mt-12 grid gap-6 md:grid-cols-3">
            {featured.map((card) => (
              <li key={card.slug} className="flex flex-col gap-4">
                <PhotoSlot
                  photo={card.photo}
                  sizes="(min-width: 768px) 33vw, 100vw"
                />
                <div className="flex flex-col gap-2">
                  <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary/70">
                    {`${card.kind} · ${card.suburb}`}
                    <ClaimTag confirmed={card.confirmed} />
                  </p>
                  <h3 className="text-lg font-semibold tracking-tight text-primary">
                    {card.title}
                  </h3>
                  <p className="leading-relaxed text-muted-foreground">
                    {card.summary}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Service area */}
      <Section tone="tint">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <SectionHeading
            eyebrow="Where we work"
            title={company.serviceArea}
            lead={company.areaBlurb}
          />
          <ul className="flex flex-wrap gap-3">
            {company.regions.map((region) => (
              <li
                key={region}
                className="flex items-center gap-3 rounded-md border border-primary/15 bg-card px-4 py-3 text-sm font-medium text-primary"
              >
                <span aria-hidden className="size-1.5 bg-[#c9a868]" />
                {region}
              </li>
            ))}
          </ul>
        </div>
      </Section>

      <CtaBand />
    </>
  )
}
