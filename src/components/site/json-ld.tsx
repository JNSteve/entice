import { certification } from '@/content/site/certification'
import { SITE_URL, company } from '@/content/site/company'
import { services } from '@/content/site/services'

/**
 * Structured data for search engines. Built from CONFIRMED claims only: the
 * markup is invisible on the page, so an unconfirmed phone number or ABN must
 * not leak through it, even on localhost.
 */
export function JsonLd() {
  const data: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'GeneralContractor',
    name: company.name,
    alternateName: company.shortName,
    url: SITE_URL,
    logo: `${SITE_URL}/site/logo.png`,
    image: `${SITE_URL}/site/og.jpg`,
    description: company.description,
    areaServed: company.regions,
    knowsAbout: services.map((s) => s.name),
  }
  if (company.legalName.confirmed) data.legalName = company.legalName.value
  if (company.phone.confirmed) data.telephone = company.phone.value.tel
  if (company.email.confirmed) data.email = company.email.value
  if (company.abn.confirmed) data.taxID = company.abn.value
  if (certification.confirmed) {
    const cert = certification.value
    data.hasCredential = cert.standards.map((s) => ({
      '@type': 'EducationalOccupationalCredential',
      credentialCategory: 'certification',
      name: `ISO ${s.number}:${s.edition} ${s.formal}`,
      identifier: s.certificate,
      recognizedBy: { '@type': 'Organization', name: cert.body },
    }))
  }

  return (
    <script
      type="application/ld+json"
      // JSON only, with `<` escaped so nothing in the content can close the tag.
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, '\\u003c'),
      }}
    />
  )
}
