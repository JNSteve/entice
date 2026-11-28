// Website enquiries: the public contact form on ecr.com.au and the office
// register at /enquiries. Pure rules and labels only, shared by the server
// actions and the (client-side) register, so nothing here imports node:*.
//
// Table, policies and the guarded submit function: migration 0082.
// Spec: docs/superpowers/specs/2026-11-28-public-website-design.md

export const ENQUIRY_STATUSES = [
  'new',
  'contacted',
  'quoted',
  'closed',
  'spam',
] as const
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number]

export const ENQUIRY_STATUS_LABELS: Record<EnquiryStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  quoted: 'Quoted',
  closed: 'Closed',
  spam: 'Spam',
}

/** Mirrors the CHECK on website_enquiries.service (0082). */
export const ENQUIRY_SERVICES = [
  'asbestos',
  'demolition',
  'civil',
  'contaminated_land',
  'hazmat',
  'other',
] as const
export type EnquiryService = (typeof ENQUIRY_SERVICES)[number]

/** The names match the public Services page (src/content/site/services.ts). */
export const ENQUIRY_SERVICE_LABELS: Record<EnquiryService, string> = {
  asbestos: 'Asbestos removal and remediation',
  demolition: 'Demolition and strip-out',
  civil: 'Civil works',
  contaminated_land: 'Contaminated land remediation',
  hazmat: 'Hazardous materials',
  other: 'Something else',
}

/**
 * The moves the office can make by hand. `quoted` is never a target: an
 * enquiry becomes Quoted only by creating a quote from it.
 */
export const ENQUIRY_TRANSITIONS: Record<EnquiryStatus, EnquiryStatus[]> = {
  new: ['contacted', 'closed', 'spam'],
  contacted: ['closed'],
  quoted: ['closed'],
  closed: ['new'],
  spam: ['new'],
}

export function canTransitionEnquiry(from: string, to: string): boolean {
  return (
    ENQUIRY_TRANSITIONS[from as EnquiryStatus]?.includes(to as EnquiryStatus) ??
    false
  )
}

/** "Create quote" is offered on open enquiries that have no quote yet. */
export function canQuoteEnquiry(status: string, quoteId: string | null): boolean {
  return (status === 'new' || status === 'contacted') && !quoteId
}

/** Button wording for a manual move. */
export function enquiryActionLabel(from: EnquiryStatus, to: EnquiryStatus): string {
  if (to === 'new') return 'Reopen'
  if (to === 'contacted') return 'Mark contacted'
  // Not just "Close": the dialog it sits in has its own close button.
  if (to === 'closed') return 'Close enquiry'
  if (to === 'spam') return 'Mark as spam'
  return ENQUIRY_STATUS_LABELS[to] ?? `${from} to ${to}`
}

/** A person cannot read the form and type a real enquiry faster than this. */
export const MIN_FILL_MS = 3000

/**
 * True when a submit looks automated: the hidden trap field was filled, or
 * the form was sent faster than a person could fill it in, or it carries no
 * believable start time. Such a submit is acknowledged and saved nowhere.
 */
export function looksAutomated(input: {
  honeypot: string
  startedAt: number
  now: number
}): boolean {
  if (input.honeypot.trim() !== '') return true
  if (!Number.isFinite(input.startedAt)) return true
  if (input.startedAt > input.now) return true
  return input.now - input.startedAt < MIN_FILL_MS
}

/** Draft quote title: the service and the place, or the person if no place. */
export function enquiryQuoteTitle(e: {
  service: string
  location: string | null
  name: string
}): string {
  const label =
    e.service === 'other'
      ? 'Website enquiry'
      : (ENQUIRY_SERVICE_LABELS[e.service as EnquiryService] ?? 'Website enquiry')
  return `${label}, ${e.location?.trim() || e.name}`
}

/** Quote notes: where the quote came from, who asked and what they said. */
export function enquiryQuoteNotes(e: {
  number: string
  name: string
  company: string | null
  phone: string | null
  email: string | null
  location: string | null
  message: string
}): string {
  const lines = [
    `From website enquiry ${e.number}`,
    `Name: ${e.name}`,
    e.company && `Company: ${e.company}`,
    e.phone && `Phone: ${e.phone}`,
    e.email && `Email: ${e.email}`,
    e.location && `Site: ${e.location}`,
  ].filter(Boolean)
  return `${lines.join('\n')}\n\n${e.message}`
}
