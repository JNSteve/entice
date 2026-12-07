import type { Metadata } from 'next'
import { company } from '@/content/site/company'
import { services } from '@/content/site/services'
import { about } from '@/content/site/about'
import { work } from '@/content/site/work'
import { shown, visible } from '@/content/site/claims'
import {
  ColumnText,
  ContactButtons,
  CtaBand,
  Eyebrow,
  HairlineColumns,
  Section,
  SectionHeading,
} from '@/components/site/blocks'
import { CertificationBand, CertificationLine } from '@/components/site/certification'
import { ClaimTag } from '@/components/site/claim-tag'
import { RouteLine } from '@/components/site/decor'
import { JsonLd } from '@/components/site/json-ld'
import { LongLink } from '@/components/site/long-link'
import { Reveal } from '@/components/site/motion'
import { PhotoBand } from '@/components/site/photo-band'
import { PhotoRow } from '@/components/site/photo-row'
import { PhotoSlider } from '@/components/site/photo-slider'
import { PhotoSlot } from '@/components/site/photo-slot'
import { ServiceStory } from '@/components/site/service-story'
import { SlideRail } from '@/components/site/slide-rail'
import { StandaloneRedirect } from '@/components/site/standalone-redirect'

// The public home page. Its route is /home; the proxy shows it at `/` to
// anyone who is not signed in (src/lib/site-routing.ts), so `/` is canonical.
//
// Layout: a full-screen photo slider behind the headline, four ways in, the
// services as a pinned scroll story, the site photos, then the reasons, the
// ISO certification band, the work rail (once jobs are confirmed), the service
// area and the call to action. Blocks slide in and out as they are scrolled
// past.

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
        {/* Keeps the words readable over any photo.
            - Phones and tablets: the words run the full width, so the whole
              photo is veiled.
            - Wide screens: the words sit on the left, so the veil is on the
              left and the right of the photo is left clear.
            - Top: under the see-through header, so its links read over sky.
            - Bottom: under the slider controls. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-primary/65 lg:hidden" />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-primary/95 via-primary/70 to-primary/5 lg:block"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-primary/85 to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-primary/90 via-primary/35 to-transparent"
        />

        {/* pointer-events-none so a swipe anywhere on the hero reaches the
            slider; the words and buttons switch it back on for themselves. */}
        <div className="site-shell pointer-events-none relative z-[5] pb-44 pt-36 lg:pb-28">
          <div className="pointer-events-auto flex max-w-3xl flex-col gap-7">
            <div className="site-rise" style={rise(100)}>
              <Eyebrow onNavy>{company.hero.eyebrow}</Eyebrow>
            </div>
            <h1 className="site-h1-hero site-rise" style={rise(220)}>
              {company.hero.headline}
            </h1>
            <p
              className="site-lead site-rise max-w-xl text-primary-foreground/80"
              style={rise(340)}
            >
              {company.hero.lead}
            </p>
            <div className="site-rise pt-1" style={rise(460)}>
              <ContactButtons onNavy />
            </div>
            {/* The ISO certification in one line; the full band is further
                down the page and this links to it. */}
            <div className="site-rise" style={rise(580)}>
              <CertificationLine />
            </div>
          </div>
        </div>
      </section>

      {/* Four ways in. */}
      <Section tone="navy">
        <Reveal>
          <h2 className="site-h2">What have you found?</h2>
        </Reveal>
        <HairlineColumns onNavy className="mt-12 lg:mt-16">
          {company.choices.map((choice) => (
            <ColumnText
              key={choice.title}
              onNavy
              titleRows
              title={choice.title}
              footer={
                <LongLink href={choice.href} onNavy>
                  {choice.href === '/contact' ? 'Tell us' : 'See how'}
                </LongLink>
              }
            >
              <p>{choice.body}</p>
            </ColumnText>
          ))}
        </HairlineColumns>
      </Section>

      {/* Services: a pinned list on the left, pictures scrolling past. */}
      <Section>
        <Reveal>
          <SectionHeading
            eyebrow="What we do"
            title="Five services, one contractor."
            lead="Most jobs need more than one of them. We scope the lot and run it as a single job, with one point of contact and one set of records."
          />
        </Reveal>
        <div className="mt-12 lg:mt-16">
          <ServiceStory
            items={services.map((service, i) => ({
              slug: service.slug,
              name: service.name,
              short: service.short,
              href: `/services#${service.slug}`,
              node: service.photo && (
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

      {/* Site photos: a still row while there are only a few, the sliding
          band once there are enough for it to pass without repeating. */}
      <section className="site-section overflow-hidden bg-card">
        <Reveal className="site-shell mb-12 lg:mb-16">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <SectionHeading eyebrow="On site" title="The work, as it happens." />
            <div className="pb-2">
              <LongLink href="/services">All services</LongLink>
            </div>
          </div>
        </Reveal>
        {company.gallery.length >= 6 ? (
          <PhotoBand photos={company.gallery} />
        ) : (
          <PhotoRow photos={company.gallery} />
        )}
      </section>

      {/* Why ECR */}
      <Section>
        <Reveal>
          <SectionHeading
            eyebrow={`Why ${company.shortName}`}
            title="Run by the people who do the work."
            lead={shown(about.experience) ?? undefined}
          />
        </Reveal>
        <HairlineColumns className="mt-12 lg:mt-16">
          {about.reasons.map((reason) => (
            <ColumnText key={reason.title} title={reason.title} titleRows>
              <p>{reason.body}</p>
            </ColumnText>
          ))}
        </HairlineColumns>
      </Section>

      {/* ISO 9001, 14001 and 45001: the proof behind the reasons above. */}
      <CertificationBand />

      {/* Recent jobs: a rail of cards. Exists only when a card may be shown. */}
      {featured.length > 0 && (
        <section className="site-section overflow-hidden bg-card">
          <SlideRail
            label="Recent jobs"
            heading={
              <Reveal>
                <div className="flex flex-col gap-6">
                  <SectionHeading eyebrow="Our work" title="Recent jobs." />
                  <LongLink href="/our-work">See all of them</LongLink>
                </div>
              </Reveal>
            }
          >
            {featured.map((card, i) => (
              <article
                key={card.slug}
                className="flex w-[80vw] shrink-0 snap-start flex-col gap-5 sm:w-[24rem] lg:w-[28rem]"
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
                  <h3 className="site-h3 text-primary">{card.title}</h3>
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
        <div className="grid gap-14 lg:grid-cols-2 lg:items-center lg:gap-20">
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
