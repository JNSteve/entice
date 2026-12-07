import { claim } from './claims'

export type Standard = {
  /** The standard's number, shown large. */
  number: string
  /** The edition on the certificate. */
  edition: string
  /** What the site calls it. */
  name: string
  /** One word for the footer, where there is no room for more. */
  short: string
  /** Its full name on the certificate. */
  formal: string
  certificate: string
  /** What it means for a client, in a sentence or two. */
  meaning: string
}

/**
 * ECR's management system certification.
 *
 * Confirmed from the three final Certificates of Confidence issued by Equal
 * Assurance (read 2026-12-07) and from Equal Assurance's public register,
 * which shows the certification as Approved:
 *   original audit 1 October 2026, certified 6 October 2026,
 *   expires 1 October 2029.
 * The dates are not shown on the site, so nothing here goes stale before the
 * expiry. If a certificate lapses or its scope changes, change this file.
 *
 * Wording rules:
 * - Say "certified to ISO 9001" (or "ISO 9001 certified"), never "ISO
 *   certified": ISO writes the standards and certifies nobody.
 * - Do not use the ISO logo. Equal Assurance's Q-Mark and the JAS-ANZ symbol
 *   may only go on the site from the artwork Equal Assurance supplies and
 *   under its rules for the marks; until the owner has that, the site names
 *   them in words only.
 * - `scope` is the scope on the certificates, word for word (it ends a
 *   sentence on the site, so it has no capital or full stop here). Do not
 *   widen it.
 */
export const certification = claim(
  {
    eyebrow: 'Certified',
    title: 'Three certifications, one system.',
    lead: 'ECR’s management system is independently audited and certified to the international standards for quality, environmental management, and occupational health and safety. The same system runs every job, large or small.',
    body: 'Equal Assurance',
    accreditation: 'JAS-ANZ',
    scope: 'provision of civil construction activities including asbestos removal',
    /** Equal Assurance's public register entry for ECR. */
    verifyUrl: 'https://qdos.equalassurance.com/certificates/ECRQ01',
    standards: [
      {
        number: '9001',
        edition: '2015',
        name: 'Quality',
        short: 'Quality',
        formal: 'Quality management systems',
        certificate: 'ECRQ01-CCCQ01',
        meaning:
          'Every job is planned, checked and recorded the same way. When something goes wrong we find the cause, fix it and change the system so it stays fixed.',
      },
      {
        number: '14001',
        edition: '2015',
        name: 'Environment',
        short: 'Environment',
        formal: 'Environmental management systems',
        certificate: 'ECRQ01-CCEE01',
        meaning:
          'Dust, run-off, noise and waste are planned for before work starts. Asbestos and regulated waste is tracked to a licensed facility.',
      },
      {
        number: '45001',
        edition: '2018',
        name: 'Health and safety',
        short: 'Safety',
        formal: 'Occupational health and safety management systems',
        certificate: 'ECRQ01-CCWW01',
        meaning:
          'Hazards are identified and controlled before each task. The crew signs on to the plan and every shift opens with a pre-start.',
      },
    ] as Standard[],
  },
  true
)
