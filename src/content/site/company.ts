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
    // The hero slider. Each slide is one photo and a short caption.
    slides: [
      {
        photo: { file: null, alt: 'Asbestos removal work area sealed and signed' },
        caption: 'Asbestos removal',
        word: 'Asbestos',
      },
      {
        photo: { file: null, alt: 'Building being taken down by excavator' },
        caption: 'Demolition and strip-out',
        word: 'Demolition',
      },
      {
        photo: { file: null, alt: 'Contaminated soil being excavated and loaded' },
        caption: 'Contaminated land',
        word: 'Remediation',
      },
      {
        photo: { file: null, alt: 'Cleared site being shaped for a new build' },
        caption: 'Civil works',
        word: 'Civil',
      },
    ] as { photo: Photo; caption: string; word: string }[],
  },

  // "What have you found?": the four ways into the site, straight under the
  // hero.
  choices: [
    {
      title: 'Asbestos',
      body: 'Sheeting, lagging, dust or an unexpected find. We make it safe and get it out.',
      href: '/services#asbestos',
    },
    {
      title: 'A building that has to go',
      body: 'A strip-out, a wall, or the whole structure down to the slab.',
      href: '/services#demolition',
    },
    {
      title: 'Contaminated ground',
      body: 'Dug out, managed and sent to the right place, ready for validation.',
      href: '/services#contaminated-land',
    },
    {
      title: 'Something else',
      body: 'Mould, hazardous materials or site works. Tell us what you are dealing with.',
      href: '/contact',
    },
  ],

  // The sliding band of site photos on the home page. No captions: pictures
  // of crews, plant and finished sites. Six or more reads best.
  gallery: [
    { file: null, alt: 'Crew setting up an asbestos enclosure' },
    { file: null, alt: 'Excavator on a demolition site' },
    { file: null, alt: 'Wrapped asbestos waste ready for transport' },
    { file: null, alt: 'Cleared slab after a strip-out' },
    { file: null, alt: 'Soil being loaded for disposal' },
    { file: null, alt: 'Finished site handed back' },
  ] as Photo[],

  areaBlurb:
    'We work from Brisbane down through the Gold Coast and Tweed to the Northern Rivers and Coffs Coast, under both Queensland and NSW rules. If your site is a little outside that, ask.',
}
