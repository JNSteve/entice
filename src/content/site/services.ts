import { claim, type Claim, type Photo } from './claims'

export type ServiceSlug =
  | 'asbestos'
  | 'demolition'
  | 'civil'
  | 'contaminated-land'
  | 'hazmat'

export type Service = {
  /** Anchor on /services and the value sent with an enquiry. */
  slug: ServiceSlug
  name: string
  /** One line for the home page card. */
  short: string
  intro: string
  /** General description of the service. Goes live as drafted. */
  includes: string[]
  /** Specific items held back until the owner confirms ECR does them. */
  pending: Claim[]
  forWho: string
  /**
   * A photo of this kind of work, or null. A service with no photo shows its
   * words only: no stand-in panel and no picture of some other kind of work
   * (owner, 2026-12-07: "no pic is better than a non relevant pic").
   */
  photo: Photo | null
}

export const services: Service[] = [
  {
    slug: 'asbestos',
    name: 'Asbestos removal and remediation',
    short:
      'Bonded and friable asbestos removed, the area cleared and the paperwork closed out.',
    intro:
      'We plan and deliver asbestos removal, from a few sheets of bonded cement on a garage to friable material in a ceiling cavity. Each job runs to a written plan and ends with an independent clearance inspection before the area goes back into use.',
    includes: [
      'Bonded asbestos: wall and roof sheeting, eaves, fences, vinyl tiles and pipes',
      'Friable asbestos: insulation, lagging, ceiling dust and damaged materials',
      'Unexpected finds: make safe, sampling and a plan to get the job moving again',
      'Asbestos dust and debris clean-ups after damage or disturbance',
      'Air monitoring and clearance certificates arranged with an independent assessor',
      'Transport to a licensed facility, with the disposal dockets',
    ],
    pending: [],
    forWho:
      'Insurers and loss adjusters, builders who have hit something unexpected, property managers, schools, clubs and homeowners.',
    // Portal job photo; the client's house number was painted out.
    photo: {
      file: 'asbestos-work-area-signed.jpg',
      alt: 'Asbestos removal work area with barrier tape and a danger sign',
      focus: '35% 70%',
    },
  },
  {
    slug: 'demolition',
    name: 'Demolition and strip-out',
    short:
      'Internal strip-outs, part demolition and structures taken down to slab or soil.',
    intro:
      'We take a building back to what the next trade needs: a bare shell, a clean slab or cleared ground. Hazardous materials are found and removed first, so the demolition runs without stoppages.',
    includes: [
      'Soft strip and internal strip-outs ahead of a refurbishment',
      'Part demolition and new openings in walls and slabs',
      'Sheds, garages, houses and small commercial structures',
      'Hazardous materials removed before demolition starts',
      'Demolition waste sorted, recycled where it can be and disposed of',
      'Site left clean and ready for the builder',
    ],
    pending: [],
    forWho:
      'Builders and developers, insurers managing damaged buildings, and owners clearing a site.',
    // No photo, words only (owner, 2026-12-07). A garage frame stood in here
    // and he said it "is not even a demo strip photo". Wait for a real
    // demolition or strip-out photo from him; do not put a stand-in back.
    photo: null,
  },
  {
    slug: 'civil',
    name: 'Civil works',
    short:
      'Excavation, drainage and site preparation once the ground is clear.',
    intro:
      'Once a site is clean, it has to be shaped. We carry out the excavation, drainage and preparation that turn a cleared or remediated site into one that is ready to build on, so you are not waiting on a second contractor.',
    includes: [
      'Bulk and detailed excavation',
      'Site cuts, filling and compaction',
      'Stormwater drainage and pits',
      'Service trenching and backfill',
      'Hardstands, driveways and access',
    ],
    pending: [],
    forWho:
      'Builders, developers and property owners who want one contractor from clearance through to a build-ready site.',
    // Supplied by the owner (2026-11-30) from a job worked on before ECR.
    // It shows the kind of work, not an ECR project: the plant numbers and
    // the name on the truck were removed before it was prepared. Do not
    // caption it as an ECR job or add it to the Our work cards.
    photo: {
      file: 'civil-earthworks.jpg',
      alt: 'Articulated dump truck and an excavator on a bulk earthworks site',
      focus: '0% 0%',
    },
  },
  {
    slug: 'contaminated-land',
    name: 'Contaminated land remediation',
    short:
      'Contaminated soil dug out, managed and removed so the site can be validated.',
    intro:
      'We carry out the physical works in a remediation plan: digging out and separating contaminated soil, managing it on site, and sending what has to go to a licensed facility. We work to the environmental consultant’s plan and give them what they need to validate the site.',
    includes: [
      'Excavation and separation of contaminated soil',
      'Asbestos in soil: hand picking, screening and removal',
      'Stockpile management, covering and dust control',
      'Tracked transport and disposal of regulated waste',
      'Backfill and reinstatement after validation',
    ],
    pending: [claim('Removal of underground tanks and pits')],
    forWho:
      'Developers, councils and government agencies, environmental consultants, and owners selling or redeveloping land.',
    // No photo, words only (owner, 2026-12-07). Wait for a real contaminated
    // land photo from him; do not put a stand-in back. The excavator and
    // stockpiles photo that was once here was withdrawn on 2026-12-03: it
    // came from a sensitive site. Do not use it again anywhere on the site.
    photo: null,
  },
  {
    slug: 'hazmat',
    name: 'Hazardous materials',
    short:
      'Mould and other building hazards removed under controls matched to the hazard.',
    intro:
      'Asbestos is not the only thing that stops a job. We remove and clean up the other hazardous materials found in older and damaged buildings, under controls matched to the hazard.',
    includes: [
      'Mould remediation after leaks, floods and storm damage',
      'Contaminated dust and debris clean-ups',
      'Hazardous materials found during demolition or refurbishment',
    ],
    pending: [
      claim('Lead paint and lead dust removal'),
      claim('Synthetic mineral fibre (SMF) insulation removal'),
    ],
    forWho:
      'Insurers, builders, property managers and owners of older buildings.',
    // The portal's one mould photo was tried here and rejected by the owner
    // (2026-11-30). This ECR make-safe photo stands in until a better
    // hazardous materials picture is supplied (owner, 2026-12-02: no blank
    // panels on the live site).
    photo: {
      file: 'rooftop-containment.jpg',
      alt: 'City rooftop sealed with sheeting during make-safe works',
      focus: '50% 62%',
    },
  },
]

/** The enquiry form's value for a service slug (database uses underscores). */
export function enquiryServiceFor(slug: ServiceSlug): string {
  return slug === 'contaminated-land' ? 'contaminated_land' : slug
}
