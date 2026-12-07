import type { Metadata } from 'next'
import { company } from '@/content/site/company'
import { about } from '@/content/site/about'
import { shown, visible } from '@/content/site/claims'
import {
  ColumnText,
  CtaBand,
  HairlineColumns,
  PageIntro,
  Section,
  SectionHeading,
} from '@/components/site/blocks'
import { CertificationBand } from '@/components/site/certification'
import { ClaimTag } from '@/components/site/claim-tag'
import { RouteLine } from '@/components/site/decor'
import { Reveal, ScrollFill } from '@/components/site/motion'

export const metadata: Metadata = {
  title: 'About',
  description: `${company.name} is a head contractor for asbestos, demolition, contaminated land and civil works across ${company.serviceArea}.`,
  alternates: { canonical: '/about' },
}

export default function AboutPage() {
  const directors = visible(about.directors)
  const credentials = visible(about.credentials)
  const [lead, ...rest] = about.intro
  const experience = shown(about.experience)

  return (
    <>
      <PageIntro
        eyebrow="About"
        title="A head contractor for the jobs that start with a hazard."
      />

      <Section>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-20 xl:gap-28">
          <Reveal from="left">
            <p className="text-2xl leading-snug tracking-tight text-primary sm:text-[1.75rem] sm:leading-[1.35]">
              {lead}
            </p>
          </Reveal>
          <div className="flex flex-col gap-6">
            {rest.map((paragraph, i) => (
              <Reveal key={paragraph} from="right" delay={i * 120}>
                <p className="site-lead text-muted-foreground">{paragraph}</p>
              </Reveal>
            ))}
            {experience && (
              <Reveal from="right" delay={rest.length * 120}>
                <p className="site-lead text-muted-foreground">
                  {experience}{' '}
                  <ClaimTag confirmed={about.experience.confirmed} />
                </p>
              </Reveal>
            )}
          </div>
        </div>
      </Section>

      {/* How we work: the heading stays put while the steps scroll past, and
          the line beside them fills as they are scrolled through. */}
      <Section tone="white">
        <div className="grid gap-14 lg:grid-cols-2 lg:gap-20 xl:gap-28">
          <Reveal className="lg:sticky lg:top-32 lg:self-start">
            <SectionHeading
              eyebrow="How we work"
              title="The same controls on every job."
              lead="Small job or large, these four things do not change."
            />
          </Reveal>
          <ol className="relative flex flex-col gap-12 pl-10 lg:gap-16 lg:pl-12">
            <span
              aria-hidden
              className="absolute bottom-2 left-[7px] top-2 w-px bg-primary/15"
            >
              <ScrollFill />
            </span>
            {about.howWeWork.map((item, i) => (
              <li key={item.title} className="relative">
                <span
                  aria-hidden
                  className="absolute -left-10 top-1.5 size-[15px] rounded-full border-2 border-[#c9a868] bg-card lg:-left-12"
                />
                <Reveal from="right" delay={i * 60}>
                  <div className="flex flex-col gap-3">
                    <h3 className="site-h3 text-primary">{item.title}</h3>
                    <p className="leading-relaxed text-muted-foreground">
                      {item.body}
                    </p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* The directors, by role. A name shows once the owner has put it
          back in the content file. */}
      {directors.length > 0 && (
        <Section>
          <Reveal>
            <SectionHeading eyebrow="Who runs it" title="Three working directors." />
          </Reveal>
          <HairlineColumns className="mt-12 lg:mt-16">
            {directors.map((d) => (
              <ColumnText
                key={d.value.title}
                titleRows
                title={
                  <span className="flex flex-wrap items-center gap-2">
                    {d.value.name ?? d.value.title}
                    <ClaimTag confirmed={d.confirmed} />
                  </span>
                }
              >
                {d.value.name && (
                  <p className="pb-2 text-sm font-medium text-primary/70">
                    {d.value.title}
                  </p>
                )}
                <p>{d.value.bio}</p>
              </ColumnText>
            ))}
          </HairlineColumns>
        </Section>
      )}

      {/* Licences and insurances: present only once confirmed. */}
      {credentials.length > 0 && (
        <Section tone="white">
          <Reveal>
            <SectionHeading
              eyebrow="Licences"
              title="What we hold."
            />
          </Reveal>
          <dl className="mt-12 grid gap-x-16 md:grid-cols-2 lg:mt-16 lg:gap-x-24">
            {credentials.map((c, i) => (
              <Reveal key={c.value.label} delay={(i % 2) * 100}>
                <div className="flex flex-col gap-1.5 border-t border-border py-6">
                  <dt className="flex flex-wrap items-center gap-2 font-semibold text-primary">
                    {c.value.label}
                    <ClaimTag confirmed={c.confirmed} />
                  </dt>
                  <dd className="text-muted-foreground">{c.value.detail}</dd>
                </div>
              </Reveal>
            ))}
          </dl>
        </Section>
      )}

      <CertificationBand />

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
