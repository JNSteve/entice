import type { Metadata } from 'next'
import Link from 'next/link'
import { company } from '@/content/site/company'
import { shown } from '@/content/site/claims'
import { PageIntro, Section } from '@/components/site/blocks'
import { Reveal } from '@/components/site/motion'

export const metadata: Metadata = {
  title: 'Privacy',
  description: `How ${company.name} handles the details you send through this website.`,
  alternates: { canonical: '/privacy' },
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Reveal>
      <div className="flex flex-col gap-3 border-t border-border pt-8">
        <h2 className="text-xl font-semibold tracking-tight text-primary">{title}</h2>
        <div className="flex flex-col gap-3 leading-relaxed text-muted-foreground">
          {children}
        </div>
      </div>
    </Reveal>
  )
}

export default function PrivacyPage() {
  const email = shown(company.email)
  const phone = shown(company.phone)

  return (
    <>
      <PageIntro
        eyebrow="Privacy"
        title="What we do with your details."
        lead="This page covers the enquiry form on this website. It was last updated in November 2026."
      />

      <Section>
        <div className="flex max-w-3xl flex-col gap-10">
          <Block title="What we collect">
            <p>
              When you send an enquiry we keep what you type into the form: your
              name, your company if you give one, your phone number and email
              address, the suburb or postcode of the site, the service you are
              asking about and your message.
            </p>
            <p>
              To limit spam we also store a scrambled form of the network
              address the enquiry came from. We use it only to count repeat
              submissions.
            </p>
            <p>
              This website does not use advertising or analytics cookies. Our
              hosting provider keeps standard server logs.
            </p>
          </Block>

          <Block title="Why we collect it">
            <p>
              To reply to you, to work out what your job involves and to prepare
              a quote. We do not use your details for marketing and we do not
              sell them.
            </p>
          </Block>

          <Block title="Who sees it">
            <p>
              {`${company.name} office staff. If your enquiry becomes a job, we share only what the job needs with the people who need it, for example a licensed assessor, a subcontractor working on the site, or a regulator we are required to notify.`}
            </p>
          </Block>

          <Block title="Where it is kept">
            <p>
              In our job management system, which is hosted in Sydney, Australia.
            </p>
          </Block>

          <Block title="How long we keep it">
            <p>
              If your enquiry becomes a job, your details become part of the job
              record and are kept for as long as the law requires those records
              to be kept. If nothing comes of it, you can ask us to delete your
              enquiry at any time.
            </p>
          </Block>

          <Block title="Seeing, correcting or deleting your details">
            <p>
              Ask us and we will tell you what we hold, correct it or delete it.
            </p>
            <ul className="flex flex-col gap-1">
              {email && (
                <li>
                  {'Email: '}
                  <a className="font-medium text-primary underline" href={`mailto:${email}`}>
                    {email}
                  </a>
                </li>
              )}
              {phone && (
                <li>
                  {'Phone: '}
                  <a className="font-medium text-primary underline" href={`tel:${phone.tel}`}>
                    {phone.display}
                  </a>
                </li>
              )}
              <li>
                {'Or send a message through the '}
                <Link className="font-medium text-primary underline" href="/contact">
                  contact page
                </Link>
                .
              </li>
            </ul>
          </Block>
        </div>
      </Section>
    </>
  )
}
