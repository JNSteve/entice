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
  /** Equal Assurance's Q-Mark for this standard, in public/site/marks/. */
  mark: string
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
 * - Do not use the ISO logo.
 * - The three Q-Marks in public/site/marks/ are Equal Assurance's own
 *   artwork, as sent to ECR (the owner asked for them on the site on
 *   2026-12-07). They are the files as supplied: do not redraw, recolour,
 *   crop or stretch them, and always show them on white, because their
 *   lettering is black. Each mark is for its own standard only.
 * - The JAS-ANZ symbol is not used: ECR has no artwork for it and it has
 *   its own rules. The site names JAS-ANZ in words.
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
        mark: 'q-mark-iso-9001.png',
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
        mark: 'q-mark-iso-14001.png',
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
        mark: 'q-mark-iso-45001.png',
        meaning:
          'Hazards are identified and controlled before each task. The crew signs on to the plan and every shift opens with a pre-start.',
      },
    ] as Standard[],
  },
  true
)
