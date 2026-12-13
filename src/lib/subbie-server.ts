import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/server'
import { companyKinds, MAX_FILE_BYTES, type Certificate, type Invitation } from '@/lib/subbies'
import { digestAgreement } from '@/pdf/subbie-agreement'

type Admin = ReturnType<typeof createAdminClient>

export async function loadInvitation(token: string) {
  if (!z.uuid().safeParse(token).success) return null
  const db = createAdminClient()
  const { data: account, error } = await db.from('subbie_accounts')
    .select('vendor_id,revision,agreement_id,asbestos,asbestos_cover,accepted_at,required_types')
    .eq('token', token).maybeSingle()
  if (error) throw new Error('Invitation lookup failed')
  if (!account) return null
  const vendorId: string = account.vendor_id
  const { data: vendor, error: vendorError } = await db.from('vendors').select('name')
    .eq('id', vendorId).eq('archived', false).maybeSingle()
  if (vendorError) throw new Error('Supplier lookup failed')
  if (!vendor) return null
  const [types, workers, docs, last] = await Promise.all([
    db.from('competency_types').select('id,name,category').eq('active', true).order('name'),
    db.from('workers').select('id,name').eq('vendor_id', vendorId).is('profile_id', null).eq('active', true).order('name'),
    db.from('vendor_compliance_docs').select('id,kind,subbie_kind,reference,expiry_date')
      .eq('vendor_id', vendorId).not('subbie_file_id', 'is', null),
    db.from('subbie_submissions').select('status,reason').eq('vendor_id', vendorId)
      .order('submitted_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  if (types.error || workers.error || docs.error || last.error) throw new Error('Incomplete invitation')
  const selected = types.data.filter(t => account.required_types.includes(t.id))
  if (selected.length !== account.required_types.length) throw new Error('Inactive ticket type')
  const invite: Invitation = {
    revision: account.revision, company: vendor.name, first: !account.accepted_at,
    asbestos: account.asbestos, needsCover: account.asbestos && account.asbestos_cover === null,
    types: selected, people: workers.data,
    certificates: docs.data.flatMap(d => {
      const kind = d.subbie_kind ?? d.kind
      return companyKinds.includes(kind)
        ? [{ id: d.id, kind, reference: d.reference ?? '', expiry: d.expiry_date } as Certificate] : []
    }),
    reason: last.data?.status === 'returned' ? last.data.reason : null,
  }
  return { db, vendorId, invite, agreementId: account.agreement_id as string, pending: last.data?.status === 'pending' }
}

export async function readAgreement(db: Admin, id: string) {
  const { data: row } = await db.from('subbie_agreements').select('path,sha256').eq('id', id).single()
  if (!row) throw new Error('Agreement missing')
  const { data } = await db.storage.from('attachments').download(row.path)
  if (!data) throw new Error('Agreement unavailable')
  const bytes = new Uint8Array(await data.arrayBuffer())
  if (digestAgreement(bytes) !== row.sha256) throw new Error('Agreement changed')
  return { bytes, hash: row.sha256 as string }
}

export async function readUpload(request: Request, pdfOnly = false) {
  const size = Number(request.headers.get('content-length'))
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_FILE_BYTES) return null
  const bytes = Buffer.from(await request.arrayBuffer())
  if (bytes.length !== size) return null
  const head = bytes.subarray(0, 8).toString('hex')
  if (head.startsWith('255044462d')) return { bytes, ext: 'pdf', mime: 'application/pdf' }
  if (!pdfOnly && head.startsWith('ffd8ff')) return { bytes, ext: 'jpg', mime: 'image/jpeg' }
  if (!pdfOnly && head === '89504e470d0a1a0a') return { bytes, ext: 'png', mime: 'image/png' }
  return null
}

export async function stageFile(db: Admin, token: string, revision: string, purpose: string,
  file: { bytes: Uint8Array; ext: string; mime: string }) {
  const id = randomUUID()
  const { data: path, error } = await db.rpc('reserve_subbie_file', {
    p_token: token, p_revision: revision, p_id: id, p_purpose: purpose, p_ext: file.ext,
  })
  if (error || !path) return null
  const { error: uploadError } = await db.storage.from('attachments').upload(path, file.bytes, { contentType: file.mime })
  if (uploadError) {
    await db.from('subbie_files').delete().eq('id', id).is('submission_id', null)
    return null
  }
  return id
}

// Claiming also checks the 24-hour deadline. No accepted or reviewable object can be swept.
export async function cleanSubbieUploads(db: Admin) {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  const { data } = await db.from('subbie_files').select('id,path').is('submission_id', null)
    .lt('created_at', cutoff).limit(500)
  if (!data?.length) return
  const { error } = await db.storage.from('attachments').remove(data.map(f => f.path))
  if (!error) await db.from('subbie_files').delete().in('id', data.map(f => f.id)).is('submission_id', null)
}
