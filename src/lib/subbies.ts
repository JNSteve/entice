import { z } from 'zod'
import { addDaysISO, type ComplianceStatus } from '@/lib/compliance'
import { fmtDate } from '@/lib/format'

export const companyKinds = ['public_liability', 'workers_comp', 'licence', 'pi', 'vehicle', 'plant'] as const
export type CompanyKind = typeof companyKinds[number]
export const requiredKinds = companyKinds.slice(0, 3)
export const companyLabels: Record<CompanyKind, string> = {
  public_liability: 'Public liability', workers_comp: 'Workers compensation', licence: 'Licence',
  pi: 'Professional indemnity', vehicle: 'Vehicle cover', plant: 'Plant cover',
}
export const MAX_FILE_BYTES = 4 * 1024 * 1024
export type Option = { id: string; name: string }
export type TicketOption = Option & { category: string }
export type Certificate = { id: string; kind: CompanyKind; reference: string; expiry: string }
export type Invitation = {
  revision: string
  company: string
  first: boolean
  asbestos: boolean
  needsCover: boolean
  types: TicketOption[]
  people: Option[]
  certificates: Certificate[]
  reason: string | null
}

const name = z.string().trim().min(1).max(120)
const business = z.object({
  name, abn: z.string().trim().transform(s => s.replace(/\s/g, '')).pipe(z.string().regex(/^\d{11}$/, 'Enter an 11-digit ABN')),
  contact: name, phone: z.string().trim().min(6).max(30), email: z.email().max(254),
})
const document = z.object({
  kind: z.enum(companyKinds), reference: name, expiry: z.iso.date(), file: z.uuid(), replaces: z.uuid().optional(),
})
const ticket = z.object({ type: z.uuid(), issued: z.iso.date(), expiry: z.iso.date(), file: z.uuid() })
const worker = z.object({ id: z.uuid().optional(), name, tickets: z.array(ticket).max(30) })
const signature = z.object({
  signer: name, position: name, agreed: z.literal(true),
  png: z.string().max(180000).regex(/^data:image\/png;base64,[A-Za-z0-9+/]+=*$/),
})
export const batchSchema = z.object({
  revision: z.uuid(), business: business.optional(), cover: z.boolean().optional(),
  documents: z.array(document).max(20), workers: z.array(worker).max(30), signature: signature.optional(),
}).strict()
export type Batch = z.infer<typeof batchSchema>
export type ReviewData = Omit<Batch, 'signature'> & {
  signedFile?: string; signedAt?: string; signer?: string; position?: string
  typeNames: Record<string, string>
}

function duplicate(values: string[]) { return new Set(values).size !== values.length }

// Called on both sides. The server always reloads the invitation from the token.
export function batchProblem(batch: Batch, invite: Invitation, today: string): string | null {
  if (invite.revision !== batch.revision) return 'The invitation changed. Reload the page.'
  if (invite.first) {
    if (!batch.business || !batch.signature) return 'Complete the business details and sign IMS-F-05.'
    if (requiredKinds.some(k => !batch.documents.some(d => d.kind === k))) return 'Include public liability, workers compensation and a licence.'
    if (!batch.workers.length && !invite.people.length) return 'Add at least one worker.'
  } else if (batch.business || batch.signature) {
    return 'Your agreement is already on file. Reload the page.'
  }
  const liability = batch.documents.some(d => d.kind === 'public_liability')
  const askCover = invite.asbestos && (liability || invite.needsCover)
  if (askCover !== (batch.cover !== undefined)) return 'Check the asbestos cover answer.'
  if (!batch.documents.length && !batch.workers.length && !askCover) return 'Choose a certificate or worker to update.'
  const slots = batch.documents.map(d => d.kind === 'licence' ? d.replaces ?? d.reference.toLowerCase() : d.kind)
  if (duplicate(slots)) return 'Include each certificate only once.'
  for (const d of batch.documents) {
    if (d.replaces && !invite.certificates.some(c => c.id === d.replaces && c.kind === d.kind)) return 'Choose an existing certificate for this company.'
    if (d.kind === 'licence' && !d.replaces && invite.certificates.some(c => c.kind === 'licence' && c.reference.toLowerCase() === d.reference.toLowerCase()))
      return 'Select the existing licence to renew it.'
  }
  if (duplicate(batch.workers.map(w => w.id ?? w.name.toLowerCase()))) return 'Include each worker only once.'
  for (const w of batch.workers) {
    if (w.id) {
      if (!invite.people.some(p => p.id === w.id && p.name === w.name) || !w.tickets.length) return 'Select a linked worker and a ticket to renew.'
    } else {
      if (invite.people.some(p => p.name.trim().toLowerCase() === w.name.toLowerCase())) return 'Select the existing worker to renew their tickets.'
      if (w.tickets.length !== invite.types.length) return 'Include all requested tickets for each new worker.'
    }
    if (duplicate(w.tickets.map(t => t.type))) return 'Include each ticket only once per worker.'
    for (const t of w.tickets) {
      if (!invite.types.some(type => type.id === t.type)) return 'Choose a requested ticket.'
      if (t.issued > today || t.expiry < t.issued) return 'Check ticket dates. Issue dates cannot be in the future or after expiry.'
    }
  }
  const files = [...batch.documents.map(d => d.file), ...batch.workers.flatMap(w => w.tickets.map(t => t.file))]
  if (files.length > 140) return 'Send fewer than 141 files in one batch. Add more workers after review.'
  if (duplicate(files)) return 'Each upload must belong to one entry.'
  return null
}

export function gmailDraft(to: string, url: string) {
  const params = new URLSearchParams({
    view: 'cm', fs: '1', to, su: 'ECR subcontractor onboarding',
    body: 'Please complete your subcontractor paperwork for ECR using this private link. Keep it for renewals and new workers.\n\n' + url,
  })
  return 'https://mail.google.com/mail/?' + params.toString()
}

export type StatusInput = {
  accepted: boolean; coverOk: boolean; pending: boolean
  documents: { kind: string; expiry_date: string; reference: string | null }[]
  workers: (Option & { tickets: { competency_type_id: string; expiry_date: string | null }[] })[]
  required: Option[]
}
export function subbieStatus(input: StatusInput, today: string) {
  const missing: string[] = []
  const due: { label: string; expiry: string }[] = []
  const horizon = addDaysISO(today, 30)
  function check(label: string, expiry?: string | null) {
    if (!expiry) missing.push(label + ' missing')
    else if (expiry <= horizon) due.push({ label, expiry })
  }
  if (!input.accepted) missing.push('Onboarding incomplete')
  if (!input.coverOk) missing.push('Asbestos cover unconfirmed')
  for (const k of requiredKinds) {
    if (!input.documents.some(d => d.kind === k)) missing.push(companyLabels[k] + ' missing')
  }
  for (const d of input.documents) {
    const label = companyLabels[d.kind as CompanyKind] ?? d.kind.replaceAll('_', ' ')
    check(d.kind === 'licence' && d.reference ? label + ' ' + d.reference : label, d.expiry_date)
  }
  if (!input.workers.length) missing.push('No active workers')
  for (const w of input.workers) {
    for (const type of input.required) {
      const t = w.tickets.find(r => r.competency_type_id === type.id)
      check(w.name + ' · ' + type.name, t?.expiry_date)
    }
  }
  due.sort((a, b) => a.expiry.localeCompare(b.expiry))
  const overdue = due.some(d => d.expiry < today)
  const colour: ComplianceStatus = missing.length || overdue ? 'red' : due.length || input.pending ? 'amber' : 'green'
  const dates = due.map(d => d.label + (d.expiry < today ? ' expired ' : ' due ') + fmtDate(d.expiry))
  return { colour, missing, dates, pending: input.pending }
}
