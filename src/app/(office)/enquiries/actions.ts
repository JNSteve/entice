'use server'

import { revalidatePath } from 'next/cache'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  canQuoteEnquiry,
  canTransitionEnquiry,
  enquiryQuoteNotes,
} from '@/lib/enquiries'
import {
  enquiryNoteSchema,
  enquiryQuoteSchema,
  enquiryStatusSchema,
} from '@/lib/zod'
import { createQuote } from '../quotes/actions'

// Office side of website enquiries (the public contact form on ecr.com.au).
// Admin and office only: RLS on website_enquiries (0082) enforces the same.

type Result = { error?: string }

function revalidateEnquiries() {
  revalidatePath('/enquiries')
  revalidatePath('/')
}

/** Moves an enquiry by hand. `quoted` is never a valid target here. */
export async function setEnquiryStatus(id: string, data: unknown): Promise<Result> {
  const profile = await requireRole('admin', 'office')

  const parsed = enquiryStatusSchema.safeParse(data)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid data' }
  }

  const supabase = await createClient()
  const { data: enquiry } = await supabase
    .from('website_enquiries')
    .select('id, status')
    .eq('id', id)
    .single()
  if (!enquiry) return { error: 'Enquiry not found' }

  if (!canTransitionEnquiry(enquiry.status, parsed.data.status)) {
    return {
      error: `Can't move a ${enquiry.status} enquiry to ${parsed.data.status}`,
    }
  }

  const { error } = await supabase
    .from('website_enquiries')
    .update({
      status: parsed.data.status,
      handled_by: profile.id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    // Guard against a stale drawer: only move from the status we checked.
    .eq('status', enquiry.status)
  if (error) return { error: error.message }

  revalidateEnquiries()
  return {}
}

/** Saves the internal note. An empty note clears it. */
export async function setEnquiryNote(id: string, data: unknown): Promise<Result> {
  const profile = await requireRole('admin', 'office')

  const parsed = enquiryNoteSchema.safeParse(data)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid data' }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from('website_enquiries')
    .update({
      office_note: parsed.data.office_note,
      handled_by: profile.id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
  if (error) return { error: error.message }

  revalidatePath('/enquiries')
  return {}
}

/**
 * Create a draft quote from an enquiry.
 *
 * The enquirer is usually a stranger, so the office either picks an existing
 * client or has one made from the enquiry (client + a contact carrying the
 * person's name, phone and email). The quote itself goes through createQuote,
 * the same path as the New quote dialog, so numbering, PM default and GST
 * snapshot stay in one place. The enquiry's details land in the quote notes
 * and the enquiry is linked and moved to Quoted.
 */
export async function createQuoteFromEnquiry(
  id: string,
  data: unknown
): Promise<{ error?: string; quoteId?: string }> {
  const profile = await requireRole('admin', 'office')

  const parsed = enquiryQuoteSchema.safeParse(data)
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'Invalid data' }
  }

  const supabase = await createClient()
  const { data: enquiry } = await supabase
    .from('website_enquiries')
    .select(
      'id, number, status, quote_id, name, company, phone, email, location, message'
    )
    .eq('id', id)
    .single()
  if (!enquiry) return { error: 'Enquiry not found' }

  if (!canQuoteEnquiry(enquiry.status, enquiry.quote_id)) {
    return {
      error: enquiry.quote_id
        ? 'This enquiry already has a quote'
        : `A ${enquiry.status} enquiry can no longer be quoted`,
    }
  }

  let clientId: string
  let contactId: string | null = null
  let createdClient = false

  if (parsed.data.mode === 'existing') {
    const { data: client } = await supabase
      .from('clients')
      .select('id')
      .eq('id', parsed.data.client_id)
      .eq('archived', false)
      .single()
    if (!client) return { error: 'Client not found or archived' }
    clientId = client.id
  } else {
    const { data: client, error: clientError } = await supabase
      .from('clients')
      .insert({ name: parsed.data.client_name, type: parsed.data.client_type })
      .select('id')
      .single()
    if (clientError || !client) {
      return { error: clientError?.message ?? 'Failed to create the client' }
    }
    clientId = client.id
    createdClient = true

    const { data: contact, error: contactError } = await supabase
      .from('contacts')
      .insert({
        client_id: clientId,
        name: enquiry.name,
        email: enquiry.email,
        phone: enquiry.phone,
      })
      .select('id')
      .single()
    if (contactError) {
      return {
        error: `The client was created but its contact was not: ${contactError.message}`,
      }
    }
    contactId = contact?.id ?? null
  }

  const quote = await createQuote({
    client_id: clientId,
    contact_id: contactId,
    title: parsed.data.title,
  })
  if (quote.error || !quote.id) {
    const base = quote.error ?? 'Failed to create the quote'
    return {
      error: createdClient ? `${base} (the new client was created)` : base,
    }
  }

  // Best effort: the quote exists either way, and the office can paste the
  // enquiry in by hand if this write fails.
  await supabase
    .from('quotes')
    .update({ notes: enquiryQuoteNotes(enquiry) })
    .eq('id', quote.id)

  const { error: linkError } = await supabase
    .from('website_enquiries')
    .update({
      quote_id: quote.id,
      status: 'quoted',
      handled_by: profile.id,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    // Two people quoting the same enquiry at once: the first link wins.
    .is('quote_id', null)
  if (linkError) return { error: linkError.message, quoteId: quote.id }

  revalidateEnquiries()
  revalidatePath('/quotes')
  if (createdClient) revalidatePath('/clients')
  return { quoteId: quote.id }
}
