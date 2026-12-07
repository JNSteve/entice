import Image from 'next/image'
import Link from 'next/link'
import { company } from '@/content/site/company'
import { services } from '@/content/site/services'
import { about } from '@/content/site/about'
import { certification } from '@/content/site/certification'
import { navLinks } from '@/content/site/nav'
import { shown, visible } from '@/content/site/claims'
import { CertificationMarks } from './certification'
import { ClaimTag } from './claim-tag'

// py-1.5 gives each link a fair tap height; the lists use a small gap to match.
const linkClass =
  'py-1.5 text-sm leading-snug text-white/70 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a868]'

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="pb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#c9a868]">
      {children}
    </h2>
  )
}

export function SiteFooter() {
  const phone = shown(company.phone)
  const email = shown(company.email)
  const abn = shown(company.abn)
  const legalName = shown(company.legalName)
  const credentials = visible(about.credentials)
  const cert = shown(certification)

  return (
    <footer className="bg-[#101830] pb-[env(safe-area-inset-bottom)] text-white">
      <div className="site-shell grid gap-12 py-16 md:grid-cols-2 md:py-20 lg:grid-cols-[1.5fr_1fr_1fr_1.2fr] lg:gap-16">
        <div className="flex flex-col gap-5">
          <Image
            src="/site/logo.png"
            alt="Entice Civil & Remediation"
            width={814}
            height={289}
            sizes="180px"
            className="h-14 w-auto self-start"
          />
          <p className="max-w-xs text-sm leading-relaxed text-white/70">
            {`Asbestos removal, demolition, contaminated land remediation and civil works across ${company.serviceArea}.`}
          </p>
        </div>

        <nav aria-label="Services" className="flex flex-col items-start gap-0.5">
          <Heading>Services</Heading>
          {services.map((s) => (
            <Link key={s.slug} href={`/services#${s.slug}`} className={linkClass}>
              {s.name}
            </Link>
          ))}
        </nav>

        <nav aria-label="Company" className="flex flex-col items-start gap-0.5">
          <Heading>Company</Heading>
          {navLinks().map((l) => (
            <Link key={l.href} href={l.href} className={linkClass}>
              {l.label}
            </Link>
          ))}
          <Link href="/privacy" className={linkClass}>
            Privacy
          </Link>
        </nav>

        <div className="flex flex-col items-start gap-0.5">
          <Heading>Contact</Heading>
          {phone && (
            <a href={`tel:${phone.tel}`} className={linkClass}>
              {phone.display} <ClaimTag confirmed={company.phone.confirmed} />
            </a>
          )}
          {email && (
            <a href={`mailto:${email}`} className={`${linkClass} break-all`}>
              {email} <ClaimTag confirmed={company.email.confirmed} />
            </a>
          )}
          <Link href="/contact" className={linkClass}>
            Send an enquiry
          </Link>
          <p className="py-1.5 text-sm leading-snug text-white/70">{company.serviceArea}</p>
        </div>
      </div>

      {/* ISO certification, on every page: the three standards in words,
          the certifier and its register on the left, the certifier's marks
          on the right. The rules for the marks are in
          src/content/site/certification.ts. */}
      {cert && (
        <div className="border-t border-white/10">
          <div className="site-shell flex flex-col gap-8 py-8 md:flex-row md:items-center md:justify-between md:gap-10 lg:gap-16">
            <div className="flex flex-col gap-5">
              <div>
                <Heading>
                  <span className="flex flex-wrap items-center gap-2">
                    Certified management system
                    <ClaimTag confirmed={certification.confirmed} />
                  </span>
                </Heading>
                {/* One row on any phone from 360px wide; on a narrower one the
                    third wraps under the first rather than running off. The
                    gap stays small until lg so the three also fit beside the
                    marks on a tablet. */}
                <ul className="flex flex-wrap gap-x-5 gap-y-4 pt-1 sm:gap-x-6 lg:gap-x-10">
                  {cert.standards.map((s) => (
                    <li
                      key={s.number}
                      className="flex flex-col gap-1 border-l-2 border-[#c9a868] pl-3"
                    >
                      <span className="whitespace-nowrap text-base font-semibold leading-tight text-white sm:text-xl">
                        {`ISO ${s.number}`}
                      </span>
                      <span className="text-xs leading-tight text-white/60">{s.short}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-xs leading-relaxed text-white/60">
                {`Certified by ${cert.body}, a certification body accredited by `}
                {/* Never break the name at its hyphen. */}
                <span className="whitespace-nowrap">{cert.accreditation}</span>
                {'. '}
                <a
                  href={cert.verifyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block py-1.5 font-semibold whitespace-nowrap text-white/80 underline decoration-[#c9a868] underline-offset-4 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a868]"
                >
                  Verify the certificates
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </p>
            </div>
            <CertificationMarks compact className="md:shrink-0" />
          </div>
        </div>
      )}

      {credentials.length > 0 && (
        <div className="border-t border-white/10">
          <ul className="site-shell flex flex-wrap gap-x-8 gap-y-2 py-6 text-xs text-white/60">
            {credentials.map((c) => (
              <li key={c.value.label} className="flex items-center gap-2">
                <span>{`${c.value.label}: ${c.value.detail}`}</span>
                <ClaimTag confirmed={c.confirmed} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="border-t border-white/10">
        <div className="site-shell flex flex-col gap-3 py-6 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>{`© ${new Date().getFullYear()} ${legalName ?? company.name}`}</span>
            {abn && (
              <span className="flex items-center gap-2">
                <span aria-hidden>·</span>
                <span>{`ABN ${abn}`}</span>
                <ClaimTag confirmed={company.abn.confirmed} />
              </span>
            )}
          </p>
          <Link
            href="/login"
            rel="nofollow"
            // Almost no visitor uses this; do not prefetch it on every page.
            prefetch={false}
            className="-my-2 py-2 text-white/50 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a868]"
          >
            Staff login
          </Link>
        </div>
      </div>
    </footer>
  )
}
