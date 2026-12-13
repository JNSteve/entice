import { randomUUID } from 'node:crypto'
import { PDFDocument } from 'pdf-lib'
import { requireRole } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/server'
import { readUpload } from '@/lib/subbie-server'
import { digestAgreement } from '@/pdf/subbie-agreement'
import { revalidatePath } from 'next/cache'

export async function POST(request: Request) {
  const profile = await requireRole('admin', 'office')
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return new Response('Private storage is unavailable.', { status: 503 })
  if (request.headers.get('x-document') !== 'IMS-F-05') return new Response(null, { status: 400 })
  const file = await readUpload(request, true)
  const pdf = file && await PDFDocument.load(file.bytes).catch(() => null)
  if (!file || !pdf?.getPageCount()) return new Response('Choose an unlocked PDF up to 4 MB.', { status: 400 })
  const db = createAdminClient()
  const path = 'subbie-agreements/' + randomUUID() + '.pdf'
  const bucket = db.storage.from('attachments')
  const { error } = await bucket.upload(path, file.bytes, { contentType: file.mime })
  if (error) return new Response('Could not store the agreement.', { status: 500 })
  const result = await db.from('subbie_agreements').insert({ path, sha256: digestAgreement(file.bytes), created_by: profile.id })
  if (result.error) {
    await bucket.remove([path])
    return new Response('Could not register the agreement.', { status: 500 })
  }
  revalidatePath('/vendors')
  return new Response(null, { status: 204 })
}
