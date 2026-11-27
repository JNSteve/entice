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
        <div className="flex max-w-3xl flex-col gap-6">
          <p className="text-xl leading-relaxed text-primary sm:text-2xl">
            {lead}
          </p>
          {rest.map((paragraph) => (
            <p key={paragraph} className="text-lg leading-relaxed text-muted-foreground">
              {paragraph}
            </p>
          ))}
        </div>
      </Section>

      <Section tone="white">
        <SectionHeading
          eyebrow="How we work"
          title="The same controls on every job."
          lead="Small job or large, these four things do not change."
        />
        <ol className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2">
          {about.howWeWork.map((item, i) => (
            <li key={item.title} className="flex gap-5">
              <span className="font-mono text-sm text-muted-foreground">
                {String(i + 1).padStart(2, '0')}
              </span>
              <div className="flex flex-col gap-2 border-l border-[#c9a868] pl-5">
                <h3 className="text-lg font-semibold tracking-tight text-primary">
                  {item.title}
                </h3>
                <p className="leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Section>

      {/* Named people: present only once the owner confirms them. */}
      {directors.length > 0 && (
        <Section>
          <SectionHeading eyebrow="Who runs it" title="The directors." />
          <ul className="mt-12 grid gap-6 md:grid-cols-3">
            {directors.map((d) => (
              <li
                key={d.value.name}
                className="flex flex-col gap-2 rounded-md border border-border bg-card p-6"
              >
                <span aria-hidden className="size-2 bg-[#c9a868]" />
                <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-tight text-primary">
                  {d.value.name}
                  <ClaimTag confirmed={d.confirmed} />
                </h3>
                <p className="text-sm font-medium text-primary/70">
                  {d.value.title}
                </p>
                <p className="leading-relaxed text-muted-foreground">
                  {d.value.bio}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Licences and insurances: present only once confirmed. */}
      {credentials.length > 0 && (
        <Section tone="white">
          <SectionHeading
            eyebrow="Licences and insurances"
            title="What we hold."
          />
          <dl className="mt-12 grid gap-x-12 md:grid-cols-2">
            {credentials.map((c) => (
              <div
                key={c.value.label}
                className="flex flex-col gap-1 border-t border-border py-5"
              >
                <dt className="flex flex-wrap items-center gap-2 font-semibold text-primary">
                  {c.value.label}
                  <ClaimTag confirmed={c.confirmed} />
                </dt>
                <dd className="text-muted-foreground">{c.value.detail}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      <Section tone="tint">
        <SectionHeading
          eyebrow="Where we work"
          title={company.serviceArea}
          lead={company.areaBlurb}
        />
      </Section>

      <CtaBand />
    </>
  )
}
