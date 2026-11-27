'use server'

import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { createPublicClient } from '@/lib/supabase/public'
import { looksAutomated } from '@/lib/enquiries'
import { notifyOfficeNewEnquiry } from '@/lib/notify'
import { enquirySubmitSchema } from '@/lib/zod'

// The public enquiry form's only server action. It runs for anonymous
// visitors, so it trusts nothing: input is validated here AND again inside
// submit_website_enquiry() (migration 0082), which is the only way a row can
// be written and which carries the real rate limits.

export type EnquiryFormState =
  | { status: 'idle' }
  | { status: 'sent'; number: string | null }
  | {
      status: 'error'
      message: string
      fieldErrors?: Record<string, string>
      values: Record<string, string>
    }

const FIELDS = [
  'name',
  'company',
  'phone',
  'email',
  'service',
  'location',
  'message',
] as const

const UNAVAILABLE =
  'The form is not available right now. Please call or email us instead.'

/**
 * A salted hash of the sender's network address, used only by the database
 * function to limit repeat submissions. The address itself is never stored.
 */
async function sourceHash(): Promise<string | null> {
  const h = await headers()
  const ip =
    (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || h.get('x-real-ip')
  if (!ip) return null
  const salt = process.env.ENQUIRY_SALT ?? 'ecr-website-enquiry'
  return createHash('sha256').update(`${salt}|${ip}`).digest('hex').slice(0, 48)
}

export async function submitEnquiry(
  _prev: EnquiryFormState,
  formData: FormData
): Promise<EnquiryFormState> {
  const values = Object.fromEntries(
    FIELDS.map((f) => [f, String(formData.get(f) ?? '')])
  ) as Record<(typeof FIELDS)[number], string>

  // An automated submit gets the same confirmation a person would, and
  // nothing is saved. Telling a bot it was caught only teaches it.
  if (
    looksAutomated({
      honeypot: String(formData.get('website') ?? ''),
      startedAt: Number(formData.get('started') || NaN),
      now: Date.now(),
    })
  ) {
    return { status: 'sent', number: null }
  }

  const parsed = enquirySubmitSchema.safeParse(values)
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? 'message')
      fieldErrors[key] ??= issue.message
    }
    return {
      status: 'error',
      message: 'Please check the highlighted fields.',
      fieldErrors,
      values,
    }
  }

  const supabase = createPublicClient()
  const { data, error } = await supabase.rpc('submit_website_enquiry', {
    p_name: parsed.data.name,
    p_company: parsed.data.company,
    p_phone: parsed.data.phone,
    p_email: parsed.data.email,
    p_service: parsed.data.service,
    p_location: parsed.data.location,
    p_message: parsed.data.message,
    p_source_hash: await sourceHash(),
  })

  const result = data as {
    ok?: boolean
    number?: string
    id?: string
    error?: string
  } | null

  if (error || !result?.ok || !result.number || !result.id) {
    // 'rate_limited' and 'invalid' from the function land here too: either
    // way the visitor's next step is to phone, and what they typed is kept.
    if (error) console.error('[enquiry] submit failed:', error.message)
    return { status: 'error', message: UNAVAILABLE, values }
  }

  const { number, id } = result
  const enquiry = parsed.data
  after(() =>
    notifyOfficeNewEnquiry({
      id,
      number,
      name: enquiry.name,
      company: enquiry.company,
      service: enquiry.service,
      location: enquiry.location,
      message: enquiry.message,
    })
  )

  return { status: 'sent', number }
}
