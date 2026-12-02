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

  // Legal name, ABN and phone are held in the portal's Settings and stay
  // unconfirmed until the owner agrees each should be published.
  legalName: claim('Entice Civil & Remediation Pty Ltd'),
  abn: claim('75 698 881 560'),
  phone: claim({ display: '0434 149 935', tel: '+61434149935' }),
  // The public address, given by the owner on 2026-12-02 in place of a
  // director's own address. Confirmed.
  email: claim('hello@ecr.com.au', true),

  hero: {
    eyebrow: 'South East Queensland and Northern NSW',
    headline: 'Asbestos removal, demolition and civil works.',
    lead: 'ECR takes on the work that has to happen before anything else can: asbestos and hazardous materials out, structures down, contaminated ground dealt with, and the site left ready to build on. One contractor and one set of records, from the first inspection to the clearance certificate.',
    // The hero slider. Each slide is one photo and a short caption. `word` is
    // only shown on the stand-in panel when a slide has no photo yet.
    //
    // These three are ECR job photos from the portal, chosen by the owner on
    // 2026-11-30. The client's house number was painted out of the second one
    // before it was prepared. Demolition, excavation and contaminated-ground
    // slides are still wanted: add them here when the owner supplies photos.
    slides: [
      {
        photo: {
          file: 'asbestos-removal-roof.jpg',
          alt: 'Worker in protective coveralls and a harness removing asbestos sheeting from a garage roof',
          focus: '62% 45%',
        },
        caption: 'Asbestos removal',
        word: 'Asbestos',
      },
      {
        photo: {
          file: 'work-area-set-up.jpg',
          alt: 'Asbestos work area closed off with barrier tape and a danger sign',
          focus: '62% 72%',
        },
        caption: 'Work area set up',
        word: 'Set up',
      },
      {
        photo: {
          file: 'rooftop-make-safe.jpg',
          alt: 'City rooftop sealed with plastic sheeting during make-safe works',
          focus: '55% 62%',
        },
        caption: 'Rooftop make-safe',
        word: 'Make safe',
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
  // of crews, plant and finished sites. Six or more reads best; there are
  // five so far, all ECR job photos from the portal (2026-11-30), four of
  // them one garage job in order. The house number was painted out of
  // garage-made-safe.jpg. Only ECR's own jobs belong under this heading.
  gallery: [
    { file: 'asbestos-gable-before.jpg', alt: 'Bonded asbestos sheeting on a garage gable before removal' },
    { file: 'gable-opened-up.jpg', alt: 'Garage gable opened up after the asbestos sheeting was removed' },
    { file: 'frame-exposed.jpg', alt: 'Timber frame exposed after asbestos gable sheeting was removed' },
    { file: 'garage-made-safe.jpg', alt: 'Garage gable covered and made weathertight after removal' },
    { file: 'rooftop-sheeting.jpg', alt: 'Rooftop sealed with plastic sheeting around plant during make-safe works' },
  ] as Photo[],

  areaBlurb:
    'We work from Brisbane down through the Gold Coast and Tweed to the Northern Rivers and Coffs Coast, under both Queensland and NSW rules. If your site is a little outside that, ask.',
}
