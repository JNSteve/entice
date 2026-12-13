import { z } from 'zod'
import { createAdminClient } from '@/lib/supabase/server'
import { loadInvitation, readAgreement, readUpload, stageFile } from '@/lib/subbie-server'

type Context = { params: Promise<{ token: string }> }

export async function GET(request: Request, { params }: Context) {
  const { token } = await params
  const link = await loadInvitation(token)
  if (!link || link.pending || !link.invite.first ||
      link.invite.revision !== new URL(request.url).searchParams.get('revision')) {
    return new Response('This link is no longer available.', { status: 404 })
  }
  const { bytes } = await readAgreement(link.db, link.agreementId)
  return new Response(bytes, { headers: {
    'Content-Type': 'application/pdf', 'Cache-Control': 'private, no-store',
    'Content-Disposition': 'inline; filename="IMS-F-05.pdf"', 'Referrer-Policy': 'no-referrer',
  } })
}

export async function POST(request: Request, { params }: Context) {
  const { token } = await params
  const revision = request.headers.get('x-revision')
  const purpose = request.headers.get('x-purpose')
  if (!z.uuid().safeParse(token).success || !revision || !z.uuid().safeParse(revision).success ||
      !purpose || (purpose !== 'company' && !z.uuid().safeParse(purpose).success)) {
    return Response.json({ error: 'Invalid upload.' }, { status: 400 })
  }
  const file = await readUpload(request)
  if (!file) return Response.json({ error: 'Use a PDF, JPG or PNG up to 4 MB.' }, { status: 400 })
  const id = await stageFile(createAdminClient(), token, revision, purpose, file)
  return id ? Response.json({ id }) : Response.json({ error: 'Upload refused. Check the link or contact ECR.' }, { status: 409 })
}
