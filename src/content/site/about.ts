import { claim, type Claim } from './claims'

/** `name` is null while a director is shown by role only. */
export type Director = { name: string | null; title: string; bio: string }
export type Credential = { label: string; detail: string }

export const about: {
  intro: string[]
  experience: Claim
  reasons: { title: string; body: string }[]
  howWeWork: { title: string; body: string }[]
  directors: Claim<Director>[]
  credentials: Claim<Credential>[]
} = {
  intro: [
    'Entice Civil & Remediation, ECR for short, is a head contractor for the jobs that start with a hazard: asbestos in a ceiling, contaminated ground, a building that has to come down before another can go up.',
    'We work for insurers and loss adjusters, builders, property managers, schools, clubs and government. A lot of that work happens in buildings that stay open, so planning, isolation and communication matter as much as the removal itself.',
    'ECR works under both Queensland and NSW work health and safety law and runs one management system across both, certified to ISO 9001, ISO 14001 and ISO 45001.',
  ],

  // The team's experience. The owner asked for this line (2026-11-30) and
  // set its tone on 2026-12-02: no "before ECR", confident, "that's our
  // experience". Confirmed. The subject must stay the team: those jobs were
  // delivered under other companies, so it must never name a job or say
  // that ECR itself delivered them.
  experience: claim(
    'Our team’s experience runs from tier one infrastructure projects to residential builds. We bring that tier one standard of planning, safety and record keeping to every job, whatever its size.',
    true
  ),

  // The three reasons on the home page.
  reasons: [
    {
      title: 'Directors on the job',
      body: 'ECR is run by its working directors. The person who prices your job helps plan it and answers the phone while it runs.',
    },
    {
      title: 'Used to occupied buildings',
      body: 'Clubs, schools, shops and homes often stay open around us. We stage the work, seal the work area and keep the people who use the building informed.',
    },
    {
      title: 'Records you can hand on',
      body: 'Every job leaves a record: the plan, the monitoring results, the clearance certificate and the waste dockets. Clients get a secure link to the documents for each property.',
    },
  ],

  howWeWork: [
    {
      title: 'Plan first',
      body: 'High-risk work starts with a written safe work method statement and, for asbestos, a removal control plan. The crew signs on to it before the first tool comes out.',
    },
    {
      title: 'A pre-start every shift',
      body: 'Each day on site opens with a pre-start meeting covering the day’s tasks, the hazards and the controls.',
    },
    {
      title: 'Independent clearance',
      body: 'An asbestos work area is not handed back until an independent assessor has inspected it and issued a clearance certificate. Air monitoring runs wherever the regulations or the job call for it.',
    },
    {
      title: 'Waste tracked to the gate',
      body: 'Asbestos and regulated waste goes to a licensed facility. We keep the dockets and give you copies.',
    },
  ],

  // The three directors, shown by role. Their names (Nick, Jake, Edward, in
  // this order) are left off until the owner says each is happy to be named
  // in public: put the name back in `name` then.
  directors: [
    claim(
      {
        name: null,
        title: 'Director, Compliance and Technical',
        bio: 'Licensed Asbestos Assessor. Looks after planning, approvals and the management system.',
      },
      true
    ),
    claim(
      {
        name: null,
        title: 'Director, Site Delivery',
        bio: 'Licensed builder and electrician. Runs the work on site.',
      },
      true
    ),
    claim(
      {
        name: null,
        title: 'Director, Operations',
        bio: 'Plant, logistics and scheduling.',
      },
      true
    ),
  ],

  // Licences and insurances. The two asbestos licences are confirmed from
  // the regulator's letters (Workplace Health and Safety Queensland, 2026).
  // The rest are prompts for the owner: replace each with the real number,
  // state or amount, then confirm it. Unconfirmed ones do not render in
  // production. The ISO certification has its own file (certification.ts)
  // and its own band on the site, so it is not repeated in this list.
  credentials: [
    claim(
      {
        label: 'Class A asbestos removal licence',
        detail: 'Queensland licence No. 3030484, for friable and bonded asbestos',
      },
      true
    ),
    claim(
      {
        label: 'Class B asbestos removal licence',
        detail: 'Queensland licence No. 3030450, for bonded asbestos',
      },
      true
    ),
    claim({
      label: 'Demolition licence',
      detail: 'Licence number and state to be supplied',
    }),
    claim({
      label: 'Contractor licence',
      detail: 'QBCC and NSW licence numbers to be supplied',
    }),
    claim({
      label: 'Public liability insurance',
      detail: 'Cover amount to be supplied',
    }),
    claim({
      label: 'Workers compensation',
      detail: 'Queensland and NSW policies to be confirmed',
    }),
  ],
}
