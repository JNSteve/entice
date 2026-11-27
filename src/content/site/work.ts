import type { Photo } from './claims'

export type WorkCard = {
  slug: string
  title: string
  /** The type of work, shown as a small label. */
  kind: string
  /** Suburb and state only. Never a street address or a client name. */
  suburb: string
  summary: string
  points: string[]
  photo: Photo
  /** A card is published only once the owner confirms it may be shown. */
  confirmed: boolean
}

// Drafted from the portal's own job records, with client names and street
// addresses left out. Every card is unconfirmed: the owner decides which jobs
// may be shown and corrects the wording. While none is confirmed, the Our
// work page, its menu link and the home page's featured strip do not exist
// in production.
export const work: WorkCard[] = [
  {
    slug: 'club-ceiling-cavity',
    title: 'Friable asbestos removal in an operating club',
    kind: 'Asbestos removal',
    suburb: 'Mermaid Beach, QLD',
    summary:
      'Friable asbestos removed from a ceiling cavity, with wall sheet removal and a soft strip, in a venue that stayed in use.',
    points: [
      'Friable removal from the ceiling cavity',
      'Work area enclosed and staged around the venue',
      'Air monitoring and independent clearance before handback',
    ],
    photo: { file: null, alt: 'Enclosed asbestos work area inside a club' },
    confirmed: false,
  },
  {
    slug: 'unexpected-find-port',
    title: 'Unexpected asbestos find on a working site',
    kind: 'Asbestos response',
    suburb: 'Port of Brisbane, QLD',
    summary:
      'Suspect material turned up during other works. We inspected, sampled and closed the find out so the job could restart.',
    points: [
      'Area made safe and inspected',
      'Samples taken and results reported',
      'Find closed out with a written record',
    ],
    photo: { file: null, alt: 'Sampling suspect material on a work site' },
    confirmed: false,
  },
  {
    slug: 'garage-gable-sheeting',
    title: 'Bonded asbestos sheeting on a residential garage',
    kind: 'Asbestos removal',
    suburb: 'Moonee Beach, NSW',
    summary:
      'Bonded asbestos gable sheeting removed from a garage and taken to a licensed facility.',
    points: [
      'Up to 10 square metres of bonded sheeting',
      'Removed, wrapped and transported the same visit',
      'Disposal docket supplied to the owner',
    ],
    photo: { file: null, alt: 'Garage gable after asbestos sheeting removal' },
    confirmed: false,
  },
  {
    slug: 'mould-remediation',
    title: 'Mould remediation',
    kind: 'Hazardous materials',
    suburb: 'Hamilton, QLD',
    summary:
      'Mould-affected materials removed and the affected rooms cleaned and dried.',
    points: [
      'Affected area contained',
      'Damaged materials removed and surfaces treated',
      'Area handed back clean and dry',
    ],
    photo: { file: null, alt: 'Room after mould remediation' },
    confirmed: false,
  },
]
