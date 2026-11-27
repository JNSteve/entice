import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/PageHeader'
import { EnquiriesRegister, type EnquiryRow } from './enquiries-register'

/**
 * Website enquiries: everything sent through the contact form on the public
 * site, newest first, with a detail drawer and the create-quote action.
 * Admin and office only (RLS on website_enquiries enforces the same).
 */
export default async function EnquiriesPage() {
  await requireRole('admin', 'office')

  const supabase = await createClient()

  const [{ data: enquiries, error }, { data: clients }] = await Promise.all([
    supabase
      .from('website_enquiries')
      // source_hash is for rate limiting only and is never selected here.
      .select(
        `id, number, name, company, phone, email, service, location, message,
         status, office_note, quote_id, created_at, quotes(number)`
      )
      .order('created_at', { ascending: false }),
    supabase
      .from('clients')
      .select('id, name')
      .eq('archived', false)
      .order('name'),
  ])

  const rows: EnquiryRow[] = (enquiries ?? []).map((e) => {
    const quote = e.quotes as unknown as { number: string } | null
    return {
      id: e.id as string,
      number: e.number as string,
      name: e.name as string,
      company: (e.company as string | null) ?? null,
      phone: (e.phone as string | null) ?? null,
      email: (e.email as string | null) ?? null,
      service: e.service as string,
      location: (e.location as string | null) ?? null,
      message: e.message as string,
      status: e.status as string,
      office_note: (e.office_note as string | null) ?? null,
      quote_id: (e.quote_id as string | null) ?? null,
      quote_number: quote?.number ?? null,
      created_at: e.created_at as string,
    }
  })

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Website enquiries"
        description="Enquiries sent through the contact form on the public website."
      />
      {error ? (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {`Couldn't load enquiries: ${error.message}`}
        </p>
      ) : (
        <EnquiriesRegister
          enquiries={rows}
          clients={(clients ?? []).map((c) => ({
            id: c.id as string,
            name: c.name as string,
          }))}
        />
      )}
    </div>
  )
}
