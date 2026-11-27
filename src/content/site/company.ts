import { claim, type Photo } from './claims'

/**
 * The public site's one true origin. Canonical links, the sitemap and the
 * robots file are all built from it, so the vercel.app address never competes
 * with the real domain in search results.
 */
export const SITE_URL = 'https://ecr.com.au'

export const company = {
  name: 'Entice Civil & Remediation',
  shortName: 'ECR',
  tagline: 'Asbestos, demolition and civil works',
  description:
    'Entice Civil & Remediation removes asbestos and hazardous materials, demolishes, remediates contaminated land and delivers civil works across South East Queensland and Northern NSW.',

  /** Drafted from where the portal's jobs are. Owner to correct. */
  serviceArea: 'South East Queensland and Northern NSW',
  regions: ['Brisbane', 'Gold Coast', 'Tweed', 'Northern Rivers', 'Coffs Coast'],

  // Held in the portal's Settings. Unconfirmed until the owner agrees each
  // should be published: the email in particular is a director's own address.
  legalName: claim('Entice Civil & Remediation Pty Ltd'),
  abn: claim('75 698 881 560'),
  phone: claim({ display: '0434 149 935', tel: '+61434149935' }),
  email: claim('nick@ecr.com.au'),

  hero: {
    eyebrow: 'South East Queensland and Northern NSW',
    headline: 'Asbestos removal, demolition and civil works.',
    lead: 'ECR takes on the work that has to happen before anything else can: asbestos and hazardous materials out, structures down, contaminated ground dealt with, and the site left ready to build on. One contractor and one set of records, from the first inspection to the clearance certificate.',
    photo: {
      file: null,
      alt: 'ECR crew at work on a remediation site',
    } as Photo,
  },

  areaBlurb:
    'We work from Brisbane down through the Gold Coast and Tweed to the Northern Rivers and Coffs Coast, under both Queensland and NSW rules. If your site is a little outside that, ask.',
}
