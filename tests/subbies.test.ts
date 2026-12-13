import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { batchProblem, batchSchema, gmailDraft, requiredKinds, subbieStatus,
  type Batch, type Invitation, type StatusInput } from '@/lib/subbies'
import { digestAgreement, signedAgreement } from '@/pdf/subbie-agreement'
import { readUpload, stageFile } from '@/lib/subbie-server'

const today = '2026-12-13'
const type = randomUUID()
const revision = randomUUID()
const invite: Invitation = {
  revision, first: true, company: 'zz Test', asbestos: true, needsCover: true, people: [],
  types: [{ id: type, name: 'White card', category: 'induction' }], certificates: [], reason: null,
}
const worker = { name: 'zz Worker', tickets: [{ type, file: randomUUID(), issued: today, expiry: '2027-05-05' }] }
const documents = requiredKinds.map(kind => ({ kind, reference: 'zz', expiry: '2027-02-12', file: randomUUID() }))
const business = { name: 'zz Test', abn: '11000000000', contact: 'zz Boss', phone: '0400000000', email: 'zz@example.com' }
const signature = { signer: 'zz Boss', position: 'Manager', agreed: true as const, png: 'data:image/png;base64,AAAA' }
const batch: Batch = { revision, business, documents, workers: [worker], signature, cover: false }
const renewal = { ...invite, first: false, needsCover: false, people: [{ id: randomUUID(), name: worker.name }] }

describe('supplier onboarding', () => {
  it('accepts a negative cover answer for review, never silently assumes one', () => {
    expect(batchProblem(batchSchema.parse(batch), invite, today)).toBeNull()
    expect(batchProblem({ ...batch, cover: undefined }, invite, today)).toMatch(/cover/)
  })
  it('requires the initial bundle and agreement, with no trusted vendor fields from the browser', () => {
    expect(batchProblem({ ...batch, documents: documents.slice(1) }, invite, today)).toMatch(/licence/)
    expect(batchProblem({ ...batch, signature: undefined }, invite, today)).toMatch(/sign/)
    expect(batchSchema.safeParse({ ...batch, vendor_id: randomUUID() }).success).toBe(false)
    expect(batchSchema.safeParse({ ...batch, signature: { ...signature, agreed: false } }).success).toBe(false)
    expect(batchSchema.safeParse({ ...batch, documents: [{ ...documents[0], expiry: '2027-02-29' }] }).success).toBe(false)
  })
  it('takes worker requirements from this invitation and rejects stale or duplicate files', () => {
    expect(batchProblem({ ...batch, revision: randomUUID() }, invite, today)).toMatch(/changed/)
    expect(batchProblem(batch, { ...invite, types: [] }, today)).toMatch(/tickets/)
    expect(batchProblem({ ...batch, workers: [{ ...worker, tickets: [] }] }, invite, today)).toMatch(/tickets/)
    expect(batchProblem({ ...batch, documents: [...documents, { ...documents[0], kind: 'pi' }] }, invite, today)).toMatch(/upload/)
    expect(batchProblem({ ...batch, workers: [{ ...worker, tickets: [{ ...worker.tickets[0], issued: '2026-12-14' }] }] }, invite, today)).toMatch(/dates/)
  })
  it('allows one renewal or a new worker without signing again and checks worker identity', () => {
    const input = { revision, workers: [], documents: [documents[1]] }
    expect(batchProblem(input, renewal, today)).toBeNull()
    expect(batchProblem({ ...input, documents: [{ ...documents[1], replaces: randomUUID() }] }, renewal, today)).toMatch(/existing certificate/)
    expect(batchProblem({ ...input, documents: [documents[0]] }, renewal, today)).toMatch(/cover/)
    expect(batchProblem({ ...input, workers: [{ ...worker, id: randomUUID() }] }, renewal, today)).toMatch(/linked/)
    expect(batchProblem({ ...input, documents: [], workers: [{ ...worker, id: renewal.people[0].id }] }, renewal, today)).toBeNull()
    expect(batchProblem({ ...input, documents: [], workers: [{ ...worker, name: 'New worker' }] }, renewal, today)).toBeNull()
    expect(batchProblem({ ...input, documents: [] }, renewal, today)).toMatch(/Choose/)
  })
  it('creates a draft even without an address', () => {
    const url = new URL(gmailDraft('', 'https://example.com/submit/subbie/token'))
    expect(url.searchParams.get('to')).toBe('')
    expect(url.searchParams.get('body')).toContain('https://example.com/submit/subbie/token')
  })
})

describe('advisory status', () => {
  const green: StatusInput = {
    required: invite.types, workers: [{ ...renewal.people[0], tickets: [{ competency_type_id: type, expiry_date: '2027-01-13' }] }],
    pending: false, coverOk: true, accepted: true,
    documents: documents.map(d => ({ ...d, expiry_date: d.expiry })),
  }
  const status = (overrides: Partial<StatusInput>) => subbieStatus({ ...green, ...overrides }, today)
  it('distinguishes current, missing, pending and negative answers', () => {
    expect(status({}).colour).toBe('green')
    expect(status({ coverOk: false }).colour).toBe('red')
    expect(status({ accepted: false }).colour).toBe('red')
    expect(status({ documents: green.documents.slice(1) }).colour).toBe('red')
    expect(status({ workers: [] }).colour).toBe('red')
    expect(status({ required: [{ id: randomUUID(), name: 'Face fit' }] }).colour).toBe('red')
    expect(status({ pending: true }).colour).toBe('amber')
  })
  it.each([['2026-12-12','red'], [today,'amber'], ['2027-01-12','amber'], ['2027-01-13','green']])('checks expiry %s', (expiry, colour) => {
    const result = status({ documents: [...green.documents, { kind: 'pi', reference: null, expiry_date: expiry }] })
    expect(result.colour).toBe(colour)
    expect(result.dates.length).toBe(colour === 'green' ? 0 : 1)
  })
})

describe('upload bounds', () => {
  const request = (body: string, length = body.length) => new Request('https://example.com', {
    method: 'POST', body, headers: { 'content-length': String(length), 'content-type': 'application/pdf' },
  })
  it('rejects spoofed PDF headers, incorrect sizes and oversized objects', async () => {
    expect(await readUpload(request('not pdf'))).toBeNull()
    expect(await readUpload(request('%PDF-1.7', 9000000))).toBeNull()
    expect(await readUpload(request('%PDF-1.7', 4))).toBeNull()
    expect((await readUpload(request('%PDF-1.7')))?.ext).toBe('pdf')
  })
  it('does not upload to storage if the database refuses the link or purpose', async () => {
    const db = { rpc: async () => ({ data: null, error: { message: 'revoked' } }) }
    expect(await stageFile(db as unknown as Parameters<typeof stageFile>[0], randomUUID(), revision, type,
      { bytes: Buffer.from('file'), ext: 'pdf', mime: 'application/pdf' })).toBeNull()
  })
})

describe('IMS-F-05', () => {
  it('preserves the source pages, adds the signature and refuses a different PDF or malformed signature', async () => {
    const pdf = await PDFDocument.create()
    pdf.addPage([340, 610]).drawText('zz TEST ONLY')
    pdf.addPage([500, 640])
    const bytes = await pdf.save()
    const hash = digestAgreement(bytes)
    const mark = { ...signature, png: 'data:image/png;base64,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' }
    const signed = await signedAgreement(bytes, hash, business, mark, '2026-12-12T21:00:00Z')
    const result = await PDFDocument.load(signed)
    expect(result.getPageCount()).toBe(3)
    expect(result.getPage(0).getSize()).toEqual({ width: 340, height: 610 })
    expect(result.getPage(1).getSize()).toEqual({ width: 500, height: 640 })
    await expect(signedAgreement(bytes, 'wrong', business, mark, today)).rejects.toThrow('changed')
    await expect(signedAgreement(bytes, hash, business, signature, today)).rejects.toThrow('signature')
  })
})
