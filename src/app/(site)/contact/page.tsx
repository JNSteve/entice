import type { Metadata } from 'next'
import { MailIcon, MapPinIcon, PhoneIcon } from 'lucide-react'
import { company } from '@/content/site/company'
import { shown } from '@/content/site/claims'
import { PageIntro, Section } from '@/components/site/blocks'
import { ClaimTag } from '@/components/site/claim-tag'
import { Reveal } from '@/components/site/motion'
import { EnquiryForm } from './enquiry-form'

export const metadata: Metadata = {
  title: 'Contact',
  description: `Request a quote or ask a question. ${company.name} works across ${company.serviceArea}.`,
  alternates: { canonical: '/contact' },
}

function Detail({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex gap-4">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-primary/10">
        <Icon aria-hidden className="size-5 text-primary" />
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-primary/70">
          {label}
        </dt>
        <dd className="text-base text-foreground">{children}</dd>
      </div>
    </div>
  )
}

export default function ContactPage() {
  const phone = shown(company.phone)
  const email = shown(company.email)
  const abn = shown(company.abn)
  const legalName = shown(company.legalName)

  return (
    <>
      <PageIntro
        eyebrow="Contact"
        title="Request a quote."
        lead="Tell us where the site is and what you are dealing with. If you have a report, a survey or photos, say so and we will ask for them."
      />

      <Section>
        <div className="grid gap-14 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] lg:gap-20 xl:gap-28">
          {/* once: a form must not slide away while someone is typing in it. */}
          <Reveal from="left" once>
            <EnquiryForm phone={phone?.display ?? null} />
          </Reveal>

          <Reveal from="right" delay={150} once>
          <aside className="flex flex-col gap-10">
            <dl className="flex flex-col gap-7">
              {phone && (
                <Detail icon={PhoneIcon} label="Phone">
                  <a className="font-medium text-primary hover:underline" href={`tel:${phone.tel}`}>
                    {phone.display}
                  </a>{' '}
                  <ClaimTag confirmed={company.phone.confirmed} />
                </Detail>
              )}
              {email && (
                <Detail icon={MailIcon} label="Email">
                  <a
                    className="font-medium break-all text-primary hover:underline"
                    href={`mailto:${email}`}
                  >
                    {email}
                  </a>{' '}
                  <ClaimTag confirmed={company.email.confirmed} />
                </Detail>
              )}
              <Detail icon={MapPinIcon} label="Where we work">
                {company.serviceArea}
              </Detail>
            </dl>

            {(legalName || abn) && (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-8 text-sm text-muted-foreground">
                {legalName && <span>{legalName}</span>}
                {abn && <span>{`ABN ${abn}`}</span>}
                <ClaimTag confirmed={company.abn.confirmed && company.legalName.confirmed} />
              </p>
            )}

            <p className="rounded-lg bg-secondary p-6 text-sm leading-relaxed text-muted-foreground">
              Already a client? Your documents and work requests are on the
              secure link we sent you.
            </p>
          </aside>
          </Reveal>
        </div>
      </Section>
    </>
  )
}
