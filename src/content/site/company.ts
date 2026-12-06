import { claim, type Photo } from './claims'

/**
 * The public site's one true origin. Canonical links, the sitemap and the
 * robots file are all built from it, so the vercel.app address never competes
 * with the real domain in search results.
 *
 * It is the www address because that is how the owner set the domains up in
 * Vercel (2026-12-03): www.ecr.com.au serves the site and the bare domain
 * redirects to it. If that is ever swapped in Vercel, swap it here too.
 */
export const SITE_URL = 'https://www.ecr.com.au'

export const company = {
  name: 'Entice Civil & Remediation',
  shortName: 'ECR',
  tagline: 'Asbestos, demolition and civil works',
  description:
    'Entice Civil & Remediation removes asbestos and hazardous materials, demolishes, remediates contaminated land and delivers civil works across South East Queensland and Northern NSW.',

  /** Drafted from where the portal's jobs are. Owner to correct. */
  serviceArea: 'South East Queensland and Northern NSW',
  regions: ['Brisbane', 'Gold Coast', 'Tweed', 'Northern Rivers', 'Coffs Coast'],

  // Legal name, ABN and phone as held in the portal's Settings. Published on
  // the owner's instruction of 2026-12-02 that the live site must not have
  // blanks where these belong.
  legalName: claim('Entice Civil & Remediation Pty Ltd', true),
  abn: claim('75 698 881 560', true),
  phone: claim({ display: '0434 149 935', tel: '+61434149935' }, true),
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
    // Both are ECR job photos from the portal. The owner wants only the best
    // pictures here: a third slide (the taped-off work area) was taken out
    // on 2026-12-02 as not good enough for the cover. Demolition, excavation
    // and contaminated-ground slides are wanted once full-size photos exist.
    //
    // While there are fewer than three slides the slider shows no counter,
    // caption, arrows or progress bars (owner, 2026-12-03: they looked thin
    // with two). A third slide brings them back: see photo-slider.tsx.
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

  // The few site photos on the home page. No captions. Only ECR's own jobs
  // belong under this heading.
  //
  // Stripped back on the owner's instruction of 2026-12-07: three or four
  // pictures of the work itself, and none that show a client's house from
  // outside ("we probably shouldn't be plastering people's houses on our
  // website"). The garage exteriors that were here came off the site for
  // that reason; do not put them back. He will add more as jobs are
  // photographed. Under six photos they sit in a still row; six or more
  // bring back the sliding band (see home/page.tsx).
  gallery: [
    {
      file: 'asbestos-removal-roof.jpg',
      alt: 'Worker in protective coveralls and a harness removing asbestos sheeting from a roof',
      focus: '62% 45%',
    },
    {
      file: 'rooftop-make-safe.jpg',
      alt: 'City rooftop sealed with plastic sheeting during make-safe works',
      focus: '55% 62%',
    },
    {
      file: 'gable-from-inside.jpg',
      alt: 'Roof space opened up after the asbestos sheeting was removed',
    },
    {
      file: 'rooftop-sheeting.jpg',
      alt: 'Rooftop sealed with plastic sheeting around plant during make-safe works',
    },
  ] as Photo[],

  areaBlurb:
    'We work from Brisbane down through the Gold Coast and Tweed to the Northern Rivers and Coffs Coast, under both Queensland and NSW rules. If your site is a little outside that, ask.',
}
