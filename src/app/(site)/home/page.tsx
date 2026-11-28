import type { Metadata } from 'next'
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
import { RouteLine } from '@/components/site/decor'
import { JsonLd } from '@/components/site/json-ld'
import { LongLink } from '@/components/site/long-link'
import { Reveal } from '@/components/site/motion'
import { PhotoBand } from '@/components/site/photo-band'
import { PhotoSlider } from '@/components/site/photo-slider'
import { PhotoSlot } from '@/components/site/photo-slot'
import { ServiceStory } from '@/components/site/service-story'
import { SlideRail } from '@/components/site/slide-rail'
import { StandaloneRedirect } from '@/components/site/standalone-redirect'

// The public home page. Its route is /home; the proxy shows it at `/` to
// anyone who is not signed in (src/lib/site-routing.ts), so `/` is canonical.
//
// Layout: a full-screen photo slider behind the headline, four ways in, the
// services as a pinned scroll story, a sliding band of site photos, then the
// reasons, the work rail (once jobs are confirmed), the service area and the
// call to action. Blocks slide in and out as they are scrolled past.

export const metadata: Metadata = {
  title: { absolute: `${company.name} | ${company.tagline}` },
  description: company.description,
  alternates: { canonical: '/' },
}

const rise = (ms: number) => ({ '--rise-delay': `${ms}ms` }) as React.CSSProperties

export default function HomePage() {
  const featured = visible(work)

  return (
    <>
      <StandaloneRedirect />
      <JsonLd />

      {/* Hero: the slider fills the screen; the words sit over it. */}
      <section className="relative flex min-h-[100svh] flex-col justify-end overflow-hidden bg-primary text-primary-foreground">
        <PhotoSlider
          slides={company.hero.slides.map((slide, i) => ({
            caption: slide.caption,
            node: (
              <PhotoSlot
                photo={slide.photo}
                cover
                eager={i === 0}
                sizes="100vw"
                label={slide.word}
                tone={i}
              />
            ),
          }))}
        />
        {/* Keeps the words readable over any photo. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-primary/95 via-primary/70 to-primary/10"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-primary via-primary/60 to-transparent"
        />

        {/* pointer-events-none so a swipe anywhere on the hero reaches the
            slider; the words and buttons switch it back on for themselves. */}
        <div className="pointer-events-none relative z-[5] mx-auto w-full max-w-6xl px-5 pb-44 pt-32 sm:px-8 md:pb-24">
          <div className="pointer-events-auto flex max-w-2xl flex-col gap-6">
            <div className="site-rise" style={rise(100)}>
              <Eyebrow onNavy>{company.hero.eyebrow}</Eyebrow>
            </div>
            <h1
              className="site-rise text-4xl font-semibold leading-[1.04] tracking-tight text-balance sm:text-6xl lg:text-7xl"
              style={rise(220)}
            >
              {company.hero.headline}
            </h1>
            <p
              className="site-rise max-w-xl text-lg leading-relaxed text-primary-foreground/80"
              style={rise(340)}
            >
              {company.hero.lead}
            </p>
            <div className="site-rise pt-2" style={rise(460)}>
              <ContactButtons onNavy />
            </div>
          </div>
        </div>
      </section>

      {/* Four ways in. */}
      <section className="overflow-x-clip bg-primary text-primary-foreground">
        <div className="mx-auto w-full max-w-6xl px-5 pb-20 pt-16 sm:px-8 md:pb-28 md:pt-24">
          <Reveal>
            <h2 className="text-3xl font-semibold tracking-tight sm:text-5xl">
              What have you found?
            </h2>
          </Reveal>
          <ul className="mt-12 grid border-t border-white/15 sm:grid-cols-2 lg:grid-cols-4">
            {company.choices.map((choice, i) => (
              <li
                key={choice.title}
                className="border-b border-white/15 sm:odd:border-r lg:border-b-0 lg:border-r lg:last:border-r-0"
              >
                <Reveal delay={i * 110} className="h-full">
                  <div className="flex h-full flex-col gap-4 py-8 sm:px-6 lg:first:pl-0">
                    <h3 className="text-2xl font-semibold tracking-tight">
                      {choice.title}
                    </h3>
                    <p className="leading-relaxed text-primary-foreground/70">
                      {choice.body}
                    </p>
                    <div className="mt-auto pt-4">
                      <LongLink href={choice.href} onNavy>
                        {choice.href === '/contact' ? 'Tell us' : 'See how'}
                      </LongLink>
                    </div>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Services: a pinned list on the left, pictures scrolling past. */}
      <Section>
        <Reveal>
          <SectionHeading
            eyebrow="What we do"
            title="Five services, one contractor."
            lead="Most jobs need more than one of them. We scope the lot and run it as a single job, with one point of contact and one set of records."
          />
        </Reveal>
        <div className="mt-14 lg:mt-6">
          <ServiceStory
            items={services.map((service, i) => ({
              slug: service.slug,
              name: service.name,
              short: service.short,
              href: `/services#${service.slug}`,
              node: (
                <PhotoSlot
                  photo={service.photo}
                  ratio="aspect-[16/10]"
                  tone={i}
                  sizes="(min-width: 1024px) 55vw, 100vw"
                />
              ),
            }))}
          />
        </div>
      </Section>

      {/* Sliding band of site photos. */}
      <section className="overflow-hidden bg-card py-16 md:py-24">
        <Reveal className="mx-auto mb-10 w-full max-w-6xl px-5 sm:px-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading eyebrow="On site" title="The work, as it happens." />
            <LongLink href="/services">All services</LongLink>
          </div>
        </Reveal>
        <PhotoBand photos={company.gallery} />
      </section>

      {/* Why ECR */}
      <Section>
        <Reveal>
          <SectionHeading
            eyebrow={`Why ${company.shortName}`}
            title="Run by the people who do the work."
          />
        </Reveal>
        <div className="mt-14 grid border-t border-border md:grid-cols-3">
          {about.reasons.map((reason, i) => (
            <Reveal
              key={reason.title}
              from={i === 0 ? 'left' : i === 2 ? 'right' : 'up'}
              delay={i * 120}
              className="border-b border-border md:border-b-0 md:border-r md:last:border-r-0"
            >
              <div className="flex h-full flex-col gap-3 py-8 md:px-8 md:first:pl-0">
                <span aria-hidden className="size-2 bg-[#c9a868]" />
                <h3 className="text-xl font-semibold tracking-tight text-primary">
                  {reason.title}
                </h3>
                <p className="leading-relaxed text-muted-foreground">
                  {reason.body}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* Recent jobs: a rail of cards. Exists only when a card may be shown. */}
      {featured.length > 0 && (
        <section className="overflow-hidden bg-card py-16 md:py-24">
          <SlideRail
            label="Recent jobs"
            heading={
              <Reveal>
                <div className="flex flex-col gap-5">
                  <SectionHeading eyebrow="Our work" title="Recent jobs." />
                  <LongLink href="/our-work">See all of them</LongLink>
                </div>
              </Reveal>
            }
          >
            {featured.map((card, i) => (
              <article
                key={card.slug}
                className="flex w-[80vw] shrink-0 snap-start flex-col gap-4 sm:w-[24rem] lg:w-[28rem]"
              >
                <PhotoSlot
                  photo={card.photo}
                  tone={i}
                  sizes="(min-width: 1024px) 28rem, (min-width: 640px) 24rem, 80vw"
                />
                <div className="flex flex-col gap-2">
                  <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary/70">
                    {`${card.kind} · ${card.suburb}`}
                    <ClaimTag confirmed={card.confirmed} />
                  </p>
                  <h3 className="text-xl font-semibold tracking-tight text-primary">
                    {card.title}
                  </h3>
                  <p className="leading-relaxed text-muted-foreground">
                    {card.summary}
                  </p>
                </div>
              </article>
            ))}
          </SlideRail>
        </section>
      )}

      {/* Service area: the route from north to south draws itself. */}
      <Section tone="tint">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:gap-16">
          <Reveal from="left">
            <SectionHeading
              eyebrow="Where we work"
              title={company.serviceArea}
              lead={company.areaBlurb}
            />
          </Reveal>
          <Reveal from="right" delay={120}>
            <RouteLine stops={company.regions} />
          </Reveal>
        </div>
      </Section>

      <CtaBand />
    </>
  )
}
