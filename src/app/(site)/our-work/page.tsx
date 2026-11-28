import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { work } from '@/content/site/work'
import { visible } from '@/content/site/claims'
import {
  CtaBand,
  PageIntro,
  Section,
  SquareList,
} from '@/components/site/blocks'
import { ClaimTag } from '@/components/site/claim-tag'
import { Reveal } from '@/components/site/motion'
import { PhotoSlot } from '@/components/site/photo-slot'

export const metadata: Metadata = {
  title: 'Our work',
  description:
    'Recent asbestos removal, demolition, remediation and civil jobs by Entice Civil & Remediation.',
  alternates: { canonical: '/our-work' },
}

export default function OurWorkPage() {
  const cards = visible(work)
  // Until the owner confirms at least one job may be shown, this page does
  // not exist on the live site (and the menu and sitemap leave it out).
  if (cards.length === 0) notFound()

  return (
    <>
      <PageIntro
        eyebrow="Our work"
        title="Recent jobs."
        lead="A sample of what we have been called in for. Client names and street addresses are left out unless the client has agreed to be named."
      />

      <Section>
        <ul className="grid gap-x-8 gap-y-14 md:grid-cols-2">
          {cards.map((card, i) => (
            <li key={card.slug}>
              {/* Left column from the left, right column from the right. */}
              <Reveal from={i % 2 === 0 ? 'left' : 'right'} delay={(i % 2) * 120}>
                <div className="flex flex-col gap-5">
              <PhotoSlot photo={card.photo} ratio="aspect-[16/10]" tone={i} />
              <div className="flex flex-col gap-3">
                <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary/70">
                  {`${card.kind} · ${card.suburb}`}
                  <ClaimTag confirmed={card.confirmed} />
                </p>
                <h2 className="text-2xl font-semibold tracking-tight text-primary">
                  {card.title}
                </h2>
                <p className="leading-relaxed text-muted-foreground">
                  {card.summary}
                </p>
                <div className="pt-1 text-sm">
                  <SquareList items={card.points} />
                </div>
              </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </Section>

      <CtaBand
        title="Got a job like one of these?"
        body="Tell us where it is and what you know so far. We will come back to you with what it involves."
      />
    </>
  )
}
