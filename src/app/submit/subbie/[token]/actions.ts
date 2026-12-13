'use server'

import { after } from 'next/server'
import { revalidatePath } from 'next/cache'
import { batchProblem, batchSchema, type ReviewData } from '@/lib/subbies'
import { loadInvitation, readAgreement, stageFile } from '@/lib/subbie-server'
import { signedAgreement } from '@/pdf/subbie-agreement'
import { todayAU } from '@/lib/tz'
import { emailConfig, renderEmail, sendEmail } from '@/lib/email'

export async function submitSubbie(token: string, input: unknown): Promise<{ error?: string }> {
  const parsed = batchSchema.safeParse(input)
  if (!parsed.success) return { error: 'Check the business details, dates, uploads and signature.' }
  const link = await loadInvitation(token)
  if (!link || link.pending) return { error: 'This link is unavailable or a submission is already awaiting review.' }
  const { db, vendorId, invite } = link
  const problem = batchProblem(parsed.data, invite, todayAU())
  if (problem) return { error: problem }
  const { signature, ...fields } = parsed.data
  const data: ReviewData = { ...fields, typeNames: Object.fromEntries(invite.types.map(t => [t.id, t.name])) }
  if (signature && fields.business) {
    try {
      const original = await readAgreement(db, link.agreementId)
      const signedAt = new Date().toISOString()
      const bytes = await signedAgreement(original.bytes, original.hash, fields.business, signature, signedAt)
      const id = await stageFile(db, token, invite.revision, 'signed', { bytes, mime: 'application/pdf', ext: 'pdf' })
      if (!id) return { error: 'Could not file the signed agreement. Please contact ECR.' }
      Object.assign(data, { signedFile: id, signedAt, signer: signature.signer, position: signature.position })
    } catch {
      return { error: 'Could not sign IMS-F-05. Check your signature or contact ECR.' }
    }
  }
  const { error, data: id } = await db.rpc('submit_subbie_batch', {
    p_token: token, p_revision: invite.revision, p_data: data,
  })
  if (error || !id) return { error: 'Could not submit. Reload to check the link and upload any expired files again.' }
  revalidatePath('/vendors/' + vendorId)
  revalidatePath('/')
  if (emailConfig().configured) after(async () => {
    const { data: settings } = await db.from('settings').select('company_name,email').eq('id', 1).single()
    const base = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, '')
    await sendEmail({
      to: settings?.email, template: 'office_subbie_submission', subject: 'Subcontractor paperwork for review',
      entityKind: 'subbie_submission', entityId: id,
      html: renderEmail({
        companyName: settings?.company_name ?? 'ECR', heading: 'Subcontractor paperwork for review',
        intro: invite.company + ' has sent paperwork for your review.',
        cta: base ? { label: 'Review paperwork', url: base + '/vendors/' + vendorId + '#onboarding' } : null,
      }),
    })
  })
  return {}
}
