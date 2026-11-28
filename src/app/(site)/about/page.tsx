import type { Metadata } from 'next'
import { company } from '@/content/site/company'
import { about } from '@/content/site/about'
import { visible } from '@/content/site/claims'
import {
  CtaBand,
  PageIntro,
  Section,
  SectionHeading,
} from '@/components/site/blocks'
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

  return (
    <>
      <PageIntro
        eyebrow="About"
        title="A head contractor for the jobs that start with a hazard."
      />

      <Section>
        <div className="flex max-w-3xl flex-col gap-7">
          <Reveal>
            <p className="text-2xl leading-snug text-primary sm:text-3xl">{lead}</p>
          </Reveal>
          {rest.map((paragraph, i) => (
            <Reveal key={paragraph} delay={i * 100}>
              <p className="text-lg leading-relaxed text-muted-foreground">
                {paragraph}
              </p>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* How we work: a line that fills as the steps are scrolled through. */}
      <Section tone="white">
        <Reveal>
          <SectionHeading
            eyebrow="How we work"
            title="The same controls on every job."
            lead="Small job or large, these four things do not change."
          />
        </Reveal>
        <ol className="relative mt-16 flex flex-col gap-14 md:gap-20">
          <span
            aria-hidden
            className="absolute bottom-2 left-[7px] top-2 w-px bg-primary/15 md:left-1/2"
          >
            <ScrollFill />
          </span>
          {about.howWeWork.map((item, i) => {
            const right = i % 2 === 1
            return (
              <li
                key={item.title}
                className="relative grid pl-10 md:grid-cols-2 md:gap-20 md:pl-0"
              >
                <span
                  aria-hidden
                  className="absolute left-0 top-1.5 size-[15px] rounded-full border-2 border-[#c9a868] bg-card md:left-1/2 md:-translate-x-1/2"
                />
                <Reveal
                  from={right ? 'right' : 'left'}
                  className={right ? 'md:col-start-2' : 'md:text-right'}
                >
                  <div className="flex flex-col gap-2">
                    <h3 className="text-2xl font-semibold tracking-tight text-primary">
                      {item.title}
                    </h3>
                    <p className="text-lg leading-relaxed text-muted-foreground">
                      {item.body}
                    </p>
                  </div>
                </Reveal>
              </li>
            )
          })}
        </ol>
      </Section>

      {/* Named people: present only once the owner confirms them. */}
      {directors.length > 0 && (
        <Section>
          <Reveal>
            <SectionHeading eyebrow="Who runs it" title="The directors." />
          </Reveal>
          <ul className="mt-14 grid border-t border-border md:grid-cols-3">
            {directors.map((d, i) => (
              <li
                key={d.value.name}
                className="border-b border-border md:border-b-0 md:border-r md:last:border-r-0"
              >
                <Reveal delay={i * 120} className="h-full">
                  <div className="flex h-full flex-col gap-2 py-8 md:px-8 md:first:pl-0">
                    <span aria-hidden className="size-2 bg-[#c9a868]" />
                    <h3 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight text-primary">
                      {d.value.name}
                      <ClaimTag confirmed={d.confirmed} />
                    </h3>
                    <p className="text-sm font-medium text-primary/70">
                      {d.value.title}
                    </p>
                    <p className="leading-relaxed text-muted-foreground">
                      {d.value.bio}
                    </p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Licences and insurances: present only once confirmed. */}
      {credentials.length > 0 && (
        <Section tone="white">
          <Reveal>
            <SectionHeading
              eyebrow="Licences and insurances"
              title="What we hold."
            />
          </Reveal>
          <dl className="mt-12 grid gap-x-12 md:grid-cols-2">
            {credentials.map((c, i) => (
              <Reveal key={c.value.label} delay={(i % 2) * 100}>
                <div className="flex flex-col gap-1 border-t border-border py-5">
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
