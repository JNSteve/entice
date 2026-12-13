'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { emailConfig, renderEmail, sendEmail } from '@/lib/email'

function refresh(id: string) {
  revalidatePath('/vendors/' + id)
  revalidatePath('/vendors')
  revalidatePath('/')
  revalidatePath('/jobs/[id]', 'page')
  revalidatePath('/projects/[id]', 'page')
}

export async function manageLink(vendor: string, action: 'save' | 'revoke', types: string[], asbestos: boolean) {
  await requireRole('admin', 'office')
  if (action === 'save' && !process.env.SUPABASE_SERVICE_ROLE_KEY) return { error: 'Configure private uploads before creating invitations.' }
  const db = await createClient()
  const { error } = await db.rpc('manage_subbie_link', {
    p_vendor: vendor, p_action: action, p_types: types, p_asbestos: asbestos,
  })
  if (error) return { error: error.message }
  refresh(vendor)
  return {}
}

export async function linkWorker(vendor: string, worker: string) {
  await requireRole('admin', 'office')
  const db = await createClient()
  const { data: supplier } = await db.from('vendors').select('name').eq('id', vendor).eq('archived', false).single()
  if (!supplier) return { error: 'Supplier unavailable.' }
  const { error } = await db.from('workers').update({ vendor_id: vendor, company: supplier.name })
    .eq('id', worker).is('vendor_id', null).is('profile_id', null).eq('active', true).select('id').single()
  if (error) return { error: 'This worker is no longer available.' }
  refresh(vendor)
  revalidatePath('/whs/training')
  return {}
}

export async function sendInvite(vendor: string) {
  await requireRole('admin', 'office')
  const db = await createClient()
  const [{ data: account }, { data: supplier }] = await Promise.all([
    db.from('subbie_accounts').select('token').eq('vendor_id', vendor).single(),
    db.from('vendors').select('email').eq('id', vendor).eq('archived', false).single(),
  ])
  const base = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, '')
  if (!base || !account?.token || !process.env.SUPABASE_SERVICE_ROLE_KEY || !emailConfig().configured || !z.email().safeParse(supplier?.email).success)
    return { error: 'Check the link, recipient and email settings, or use the Gmail draft.' }
  const result = await sendEmail({
    to: supplier?.email, subject: 'ECR subcontractor onboarding', template: 'subbie_invite',
    entityKind: 'vendor', entityId: vendor,
    html: renderEmail({
      companyName: 'ECR', heading: 'Subcontractor paperwork',
      intro: 'Please complete your details and upload your paperwork. Keep this private link for renewals and new workers.',
      cta: { label: 'Open paperwork', url: base + '/submit/subbie/' + account.token },
    }),
  })
  return result.status === 'sent' ? {} : { error: 'Email was not sent. Try the Gmail draft.' }
}

export async function reviewBatch(vendor: string, id: string, accept: boolean, reason: string) {
  await requireRole('admin', 'office')
  const db = await createClient()
  const { error } = await db.rpc('review_subbie_batch', { p_id: id, p_accept: accept, p_reason: reason })
  if (error) return { error: error.message }
  refresh(vendor)
  revalidatePath('/whs/training')
  revalidatePath('/whs')
  return {}
}

export async function assignSubbie(kind: 'job' | 'project', id: string, vendor: string, add: boolean) {
  await requireRole('admin', 'office')
  if (kind !== 'job' && kind !== 'project') return { error: 'Unknown work type.' }
  const db = await createClient()
  const column = kind === 'job' ? 'job_id' : 'project_id'
  const table = db.from('subbie_assignments')
  const { error } = add
    ? await table.insert({ vendor_id: vendor, [column]: id })
    : await table.delete().eq('vendor_id', vendor).eq(column, id)
  if (error) return { error: 'Could not change this assignment. Refresh and try again.' }
  revalidatePath('/' + kind + 's/' + id)
  return {}
}
