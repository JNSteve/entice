// CP3 notifications — the event-driven senders (fired via next/server
// `after()` so they NEVER block or fail the action that triggered them) and
// the daily digest engine consumed by /api/cron/notify.
//
// Recipient rules (documented decisions):
//   * Office alerts go to the company email (settings.email). When it is not
//     set, the attempt is logged as 'skipped' — visible in Settings → Email.
//   * Client emails go to the client's PRIMARY contact: the first contact
//     (ordered by name, matching the office contacts table) with an email
//     address. No contact email → logged skip, never an error.
//   * Portal links in client emails use the request's own link when it is
//     still live, else the newest live link; no live link → no button.
//   * notifications_enabled (per client link) gates ONLY the daily client
//     compliance digest. Transactional updates (request status, message
//     replies) always go out — they answer something the client did.
//
// Every send lands in email_log via src/lib/email.ts (sent|failed|skipped).

import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { createPublicClient } from '@/lib/supabase/public'
import { ENQUIRY_SERVICE_LABELS, type EnquiryService } from '@/lib/enquiries'
import {
  alreadySentToday,
  renderEmail,
  sendEmail,
  type SendEmailResult,
} from '@/lib/email'
import {
  REQUEST_STATUS_LABELS,
  REQUEST_URGENCY_LABELS,
  type RequestStatus,
  type RequestUrgency,
} from '@/lib/portal-interactions'
import {
  isClientLinkActive,
  linkCoversSite,
  PROPERTY_COMPLIANCE_KIND_LABELS,
  type ClientLinkSites,
  type PropertyComplianceKind,
} from '@/lib/portal'
import { clientPortalUrl } from '@/lib/client-portal-url'
import type { WorkSyncEvent } from '@/lib/request-sync'
import { fmtDate } from '@/lib/format'
import { dateAU, todayAU } from '@/lib/tz'

/** Origin for office links in emails; null → buttons omitted. */
function appBaseUrl(): string | null {
  const url = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (!url) return null
  return url.replace(/\/$/, '')
}

/** Truncated single-block preview of a free-text body for email quotes. */
function preview(body: string, max = 400): string {
  const trimmed = body.trim()
  return trimmed.length > max ? `${trimmed.slice(0, max)}…` : trimmed
}

type ContactRow = { name: string; email: string | null }

/** First contact (by name) with an email — the "primary" contact. */
export function primaryContactEmail(contacts: ContactRow[]): string | null {
  const withEmail = [...contacts]
    .sort((a, b) => a.name.localeCompare(b.name))
    .find((c) => c.email && c.email.trim() !== '')
  return withEmail?.email?.trim() ?? null
}

type LinkRow = ClientLinkSites & {
  id: string
  token: string
  revoked_at: string | null
  expires_at: string | null
  notifications_enabled?: boolean
}

/**
 * The live link to deep-link a client email to (prefer `preferredId`). Only a
 * link that shows `siteId` will do; register poster links are never emailed.
 */
export function pickLiveLink(
  links: LinkRow[],
  siteId: string | null,
  preferredId?: string | null
): LinkRow | null {
  const live = links.filter(
    (l) => isClientLinkActive(l) && l.scope !== 'register' && linkCoversSite(l, siteId)
  )
  if (live.length === 0) return null
  return live.find((l) => l.id === preferredId) ?? live[0]
}

// ─── Event-driven: portal → office ───────────────────────────────────────────

type PortalBrandingLite = {
  client_name: string
  company_name: string
  company_email: string | null
}

/**
 * Office alert: a client posted a message through the portal. Runs in the
 * ANONYMOUS portal action context — reads go through token-validated RPCs.
 */
export async function notifyOfficeNewMessage(input: {
  token: string
  siteId: string
  senderName: string
  body: string
}): Promise<void> {
  try {
    const supabase = createPublicClient()
    const [{ data: resolved }, { data: siteName }] = await Promise.all([
      supabase.rpc('portal_resolve_link', { p_token: input.token }),
      supabase.rpc('portal_site_name', { p_token: input.token, p_site: input.siteId }),
    ])
    const branding = (resolved ?? null) as PortalBrandingLite | null
    if (!branding) return

    const base = appBaseUrl()
    await sendEmail({
      to: branding.company_email,
      subject: `New portal message — ${branding.client_name}`,
      template: 'office_new_message',
      entityKind: 'portal_thread',
      entityId: input.siteId,
      html: renderEmail({
        companyName: branding.company_name,
        heading: 'New client message',
        intro: `${input.senderName} sent a message through the client portal.`,
        rows: [
          { label: 'Client', value: branding.client_name },
          { label: 'Property', value: (siteName as string | null) ?? '—' },
        ],
        quote: preview(input.body),
        cta: base ? { label: 'Open Entice', url: base } : null,
        footnote: 'Reply from the property page — the client is notified by email.',
      }),
    })
  } catch (err) {
    console.error('[notify] office new-message alert failed:', err)
  }
}

/**
 * Office alert: a client submitted a work request through the portal.
 * Anonymous portal action context.
 */
export async function notifyOfficeNewRequest(input: {
  token: string
  siteId: string
  requestId: string
  number: string
  title: string
  urgency: string
}): Promise<void> {
  try {
    const supabase = createPublicClient()
    const [{ data: resolved }, { data: siteName }] = await Promise.all([
      supabase.rpc('portal_resolve_link', { p_token: input.token }),
      supabase.rpc('portal_site_name', { p_token: input.token, p_site: input.siteId }),
    ])
    const branding = (resolved ?? null) as PortalBrandingLite | null
    if (!branding) return

    const base = appBaseUrl()
    await sendEmail({
      to: branding.company_email,
      subject: `${input.number} — new work request from ${branding.client_name}`,
      template: 'office_new_request',
      entityKind: 'portal_request',
      entityId: input.requestId,
      html: renderEmail({
        companyName: branding.company_name,
        heading: 'New work request',
        rows: [
          { label: 'Request', value: `${input.number} — ${input.title}` },
          { label: 'Client', value: branding.client_name },
          { label: 'Property', value: (siteName as string | null) ?? '—' },
          {
            label: 'Urgency',
            value:
              REQUEST_URGENCY_LABELS[input.urgency as RequestUrgency] ??
              input.urgency,
          },
        ],
        cta: base ? { label: 'Open the requests register', url: `${base}/clients/requests` } : null,
      }),
    })
  } catch (err) {
    console.error('[notify] office new-request alert failed:', err)
  }
}

/**
 * Office alert: someone sent an enquiry through the public website's contact
 * form. Runs after the anonymous form action, where there is no session and
 * no portal token to resolve the company's details with, so it reads Settings
 * through the service role. Where that key is absent (local development) the
 * alert is skipped; the enquiry itself is already saved either way.
 */
export async function notifyOfficeNewEnquiry(input: {
  id: string
  number: string
  name: string
  company: string | null
  service: string
  location: string | null
  message: string
}): Promise<void> {
  try {
    let admin: SupabaseClient
    try {
      admin = createAdminClient()
    } catch {
      console.warn(
        `[notify] ${input.number}: no service role key, office enquiry alert skipped`
      )
      return
    }
    const { data: settings } = await admin
      .from('settings')
      .select('company_name, email')
      .eq('id', 1)
      .single()

    const base = appBaseUrl()
    await sendEmail({
      to: (settings?.email as string | null) ?? null,
      subject: `${input.number}: new website enquiry from ${input.name}`,
      template: 'office_new_enquiry',
      entityKind: 'website_enquiry',
      entityId: input.id,
      html: renderEmail({
        companyName: (settings?.company_name as string | null) ?? 'Entice',
        heading: 'New website enquiry',
        intro: 'Someone sent an enquiry through the contact form on the website.',
        rows: [
          { label: 'Enquiry', value: input.number },
          {
            label: 'From',
            value: input.company ? `${input.name}, ${input.company}` : input.name,
          },
          {
            label: 'Service',
            value:
              ENQUIRY_SERVICE_LABELS[input.service as EnquiryService] ??
              input.service,
          },
          { label: 'Site', value: input.location ?? 'Not given' },
        ],
        quote: preview(input.message),
        cta: base ? { label: 'Open enquiries', url: `${base}/enquiries` } : null,
      }),
    })
  } catch (err) {
    console.error('[notify] office new-enquiry alert failed:', err)
  }
}

/**
 * Office alert: a client filed a compliance document for review through the
 * portal. Anonymous portal action context.
 */
export async function notifyOfficeNewUpload(input: {
  token: string
  siteId: string
  title: string
  kind: string
}): Promise<void> {
  try {
    const supabase = createPublicClient()
    const [{ data: resolved }, { data: siteName }] = await Promise.all([
      supabase.rpc('portal_resolve_link', { p_token: input.token }),
      supabase.rpc('portal_site_name', { p_token: input.token, p_site: input.siteId }),
    ])
    const branding = (resolved ?? null) as PortalBrandingLite | null
    if (!branding) return

    const base = appBaseUrl()
    const kindLabel =
      PROPERTY_COMPLIANCE_KIND_LABELS[input.kind as PropertyComplianceKind] ??
      input.kind
    await sendEmail({
      to: branding.company_email,
      subject: `Document awaiting review — ${branding.client_name}`,
      template: 'office_new_upload',
      entityKind: 'portal_upload',
      entityId: null,
      html: renderEmail({
        companyName: branding.company_name,
        heading: 'Client filed a compliance document',
        rows: [
          { label: 'Document', value: `${kindLabel} — ${input.title}` },
          { label: 'Client', value: branding.client_name },
          { label: 'Property', value: (siteName as string | null) ?? '—' },
        ],
        intro:
          'It stays out of the property register until you approve it on the site compliance page.',
        cta: base ? { label: 'Open the client', url: `${base}/clients` } : null,
      }),
    })
  } catch (err) {
    console.error('[notify] office new-upload alert failed:', err)
  }
}

// ─── Event-driven: office → client ───────────────────────────────────────────

/**
 * Client update: a work request changed status (reviewed/quoted/scheduled/
 * completed/declined, incl. convert-to-quote). Runs in the OFFICE action
 * context (authenticated admin/office session).
 */
export async function notifyClientRequestStatus(input: {
  requestId: string
  status: string
}): Promise<void> {
  try {
    const supabase = await createClient()
    const { data: request } = await supabase
      .from('portal_requests')
      .select('id, number, title, client_id, site_id, client_link_id')
      .eq('id', input.requestId)
      .single()
    if (!request) return

    const [{ data: site }, { data: contacts }, { data: links }, { data: settings }] =
      await Promise.all([
        supabase.from('sites').select('name').eq('id', request.site_id).single(),
        supabase
          .from('contacts')
          .select('name, email')
          .eq('client_id', request.client_id)
          .order('name'),
        supabase
          .from('client_links')
          .select('id, token, revoked_at, expires_at, scope, site_id, site_ids')
          .eq('client_id', request.client_id)
          .order('created_at', { ascending: false }),
        supabase.from('settings').select('company_name').eq('id', 1).single(),
      ])

    const statusLabel =
      REQUEST_STATUS_LABELS[input.status as RequestStatus] ?? input.status
    const link = pickLiveLink(
      (links ?? []) as LinkRow[],
      request.site_id,
      request.client_link_id
    )
    const portalUrl = link
      ? clientPortalUrl(link.token, `/sites/${request.site_id}?tab=requests`)
      : null

    await sendEmail({
      to: primaryContactEmail((contacts ?? []) as ContactRow[]),
      subject: `${request.number} update — ${statusLabel}`,
      template: 'client_request_status',
      entityKind: 'portal_request',
      entityId: request.id,
      html: renderEmail({
        companyName: settings?.company_name ?? 'Entice',
        heading: `Your request is now ${statusLabel.toLowerCase()}`,
        intro: `An update on the work request you raised with ${settings?.company_name ?? 'us'}.`,
        rows: [
          { label: 'Request', value: `${request.number} — ${request.title}` },
          { label: 'Property', value: site?.name ?? '—' },
          { label: 'Status', value: statusLabel },
        ],
        cta: portalUrl ? { label: 'View in your portal', url: portalUrl } : null,
      }),
    })
  } catch (err) {
    console.error('[notify] client request-status email failed:', err)
  }
}

/**
 * Client update: an invoice was issued (marked sent). Points at the portal
 * billing tab where the watermarked PDF can be downloaded — no attachment,
 * the portal is the delivery surface. Office action context.
 */
export async function notifyClientInvoiceSent(input: {
  invoiceId: string
}): Promise<void> {
  try {
    const supabase = await createClient()
    const { data: invoice } = await supabase
      .from('invoices')
      .select('id, number, client_id, jobs(site_id, number, title)')
      .eq('id', input.invoiceId)
      .single()
    if (!invoice) return

    const jobRel = invoice.jobs as unknown as {
      site_id: string | null
      number: string
      title: string
    } | null

    const [{ data: contacts }, { data: links }, { data: settings }] =
      await Promise.all([
        supabase
          .from('contacts')
          .select('name, email')
          .eq('client_id', invoice.client_id)
          .order('name'),
        supabase
          .from('client_links')
          .select('id, token, revoked_at, expires_at, show_financials, scope, site_id, site_ids')
          .eq('client_id', invoice.client_id)
          .order('created_at', { ascending: false }),
        supabase.from('settings').select('company_name').eq('id', 1).single(),
      ])

    // Only deep-link when a live link actually shows billing.
    const liveLinks = ((links ?? []) as (LinkRow & { show_financials?: boolean })[]).filter(
      (l) =>
        isClientLinkActive(l) &&
        l.show_financials &&
        linkCoversSite(l, jobRel?.site_id ?? null)
    )
    const link = liveLinks[0] ?? null
    const portalUrl =
      link && jobRel?.site_id
        ? clientPortalUrl(link.token, `/sites/${jobRel.site_id}?tab=billing`)
        : null

    await sendEmail({
      to: primaryContactEmail((contacts ?? []) as ContactRow[]),
      subject: `Invoice ${invoice.number} from ${settings?.company_name ?? 'Entice'}`,
      template: 'client_invoice_sent',
      entityKind: 'invoice',
      entityId: invoice.id as string,
      html: renderEmail({
        companyName: settings?.company_name ?? 'Entice',
        heading: 'Your invoice is ready',
        intro: jobRel
          ? `Invoice ${invoice.number} for ${jobRel.number} — ${jobRel.title} has been issued.`
          : `Invoice ${invoice.number} has been issued.`,
        cta: portalUrl
          ? { label: 'View & download in your portal', url: portalUrl }
          : null,
        footnote: portalUrl
          ? null
          : 'Ask us for a portal link to view and download your invoices online.',
      }),
    })
  } catch (err) {
    console.error('[notify] client invoice-sent email failed:', err)
  }
}

/**
 * Client update: a quote was marked sent (and therefore published to the
 * portal). Deep-links to the sign-on-the-glass page. Office action context.
 */
export async function notifyClientQuoteSent(input: { quoteId: string }): Promise<void> {
  try {
    const supabase = await createClient()
    const { data: quote } = await supabase
      .from('quotes')
      .select('id, number, title, client_id, site_id')
      .eq('id', input.quoteId)
      .single()
    if (!quote) return

    const [{ data: contacts }, { data: links }, { data: settings }] = await Promise.all([
      supabase.from('contacts').select('name, email').eq('client_id', quote.client_id).order('name'),
      supabase
        .from('client_links')
        .select('id, token, revoked_at, expires_at, scope, site_id, site_ids')
        .eq('client_id', quote.client_id)
        .eq('scope', 'full')
        .order('created_at', { ascending: false }),
      supabase.from('settings').select('company_name').eq('id', 1).single(),
    ])

    const link = pickLiveLink((links ?? []) as LinkRow[], quote.site_id)
    const portalUrl = link
      ? clientPortalUrl(link.token, `/approvals/quote/${quote.id}`)
      : null
    const company = settings?.company_name ?? 'Entice'

    await sendEmail({
      to: primaryContactEmail((contacts ?? []) as ContactRow[]),
      subject: `Quotation ${quote.number} from ${company}`,
      template: 'client_quote_sent',
      entityKind: 'quote',
      entityId: quote.id as string,
      html: renderEmail({
        companyName: company,
        heading: 'Your quotation is ready',
        intro: `${company} has issued quotation ${quote.number} — ${quote.title}. You can review the full document and accept it online.`,
        cta: portalUrl ? { label: 'Review and sign in your portal', url: portalUrl } : null,
        footnote: portalUrl
          ? null
          : 'Ask us for a portal link to review and sign your quotations online.',
      }),
    })
  } catch (err) {
    console.error('[notify] client quote-sent email failed:', err)
  }
}

/**
 * Client update: the PM released a daily sign-off to the portal. Deep-links
 * to the sign page. Office action context.
 */
export async function notifyClientSignoffReleased(input: { signoffId: string }): Promise<void> {
  try {
    const supabase = await createClient()
    const { data: signoff } = await supabase
      .from('daily_signoffs')
      .select('id, date, version, jobs(number, title, client_id, site_id), projects(number, name, client_id, site_id)')
      .eq('id', input.signoffId)
      .single()
    if (!signoff) return
    const job = (Array.isArray(signoff.jobs) ? signoff.jobs[0] : signoff.jobs) as
      | { number: string; title: string; client_id: string; site_id: string | null }
      | null
    const project = (Array.isArray(signoff.projects) ? signoff.projects[0] : signoff.projects) as
      | { number: string; name: string; client_id: string; site_id: string | null }
      | null
    const clientId = job?.client_id ?? project?.client_id
    if (!clientId) return
    const workLabel = job ? `${job.number} — ${job.title}` : `${project!.number} — ${project!.name}`

    const [{ data: contacts }, { data: links }, { data: settings }] = await Promise.all([
      supabase.from('contacts').select('name, email').eq('client_id', clientId).order('name'),
      supabase
        .from('client_links')
        .select('id, token, revoked_at, expires_at, scope, site_id, site_ids')
        .eq('client_id', clientId)
        .eq('scope', 'full')
        .order('created_at', { ascending: false }),
      supabase.from('settings').select('company_name').eq('id', 1).single(),
    ])

    const link = pickLiveLink(
      (links ?? []) as LinkRow[],
      job?.site_id ?? project?.site_id ?? null
    )
    const portalUrl = link ? clientPortalUrl(link.token, `/signoffs/${signoff.id}`) : null
    const company = settings?.company_name ?? 'Entice'
    const day = fmtDate(signoff.date as string)
    const revised = Number(signoff.version) > 1

    await sendEmail({
      to: primaryContactEmail((contacts ?? []) as ContactRow[]),
      subject: `${revised ? 'Revised daily' : 'Daily'} sign-off for ${day} — ${job?.number ?? project!.number}`,
      template: 'client_signoff_released',
      entityKind: 'daily_signoff',
      entityId: signoff.id as string,
      html: renderEmail({
        companyName: company,
        heading: revised ? 'Revised daily sign-off ready' : 'Daily sign-off ready to review',
        intro: `${company} has recorded the labour, plant and materials for ${day}. Please review the quantities and sign, or dispute any line you don't agree with.`,
        rows: [
          { label: 'Work', value: workLabel },
          { label: 'Day', value: day },
        ],
        cta: portalUrl ? { label: 'Review and sign in your portal', url: portalUrl } : null,
        footnote: portalUrl ? null : 'Ask us for a portal link to review and sign daily sign-offs online.',
      }),
    })
  } catch (err) {
    console.error('[notify] client signoff-released email failed:', err)
  }
}

/**
 * Office alert: a client signed or disputed a daily sign-off. Runs in the
 * ANONYMOUS portal action context — reads go through token-validated RPCs.
 */
export async function notifyOfficeSignoffResponse(input: {
  token: string
  signoffId: string
}): Promise<void> {
  try {
    const supabase = createPublicClient()
    const [{ data: resolved }, { data: detail }] = await Promise.all([
      supabase.rpc('portal_resolve_link', { p_token: input.token }),
      supabase.rpc('portal_signoff', { p_token: input.token, p_id: input.signoffId }),
    ])
    const branding = (resolved ?? null) as PortalBrandingLite | null
    const signoff = (detail ?? null) as {
      id: string
      work_number: string
      work_title: string
      date: string
      status: string
      response: { signer_name: string; disputes: unknown[] } | null
    } | null
    if (!branding || !signoff) return

    const disputed = signoff.status === 'disputed'
    const disputeCount = signoff.response?.disputes?.length ?? 0
    const base = appBaseUrl()
    await sendEmail({
      to: branding.company_email,
      subject: `${disputed ? 'Disputed' : 'Signed'}: daily sign-off ${signoff.work_number} ${fmtDate(signoff.date)}`,
      template: 'office_signoff_response',
      entityKind: 'daily_signoff',
      entityId: signoff.id,
      html: renderEmail({
        companyName: branding.company_name,
        heading: disputed ? 'Client disputed a daily sign-off' : 'Client signed a daily sign-off',
        intro: disputed
          ? `${signoff.response?.signer_name ?? 'The client'} disputed ${disputeCount} line${disputeCount === 1 ? '' : 's'} and signed the rest.`
          : `${signoff.response?.signer_name ?? 'The client'} signed the sheet with no disputes.`,
        rows: [
          { label: 'Client', value: branding.client_name },
          { label: 'Work', value: `${signoff.work_number} — ${signoff.work_title}` },
          { label: 'Day', value: fmtDate(signoff.date) },
        ],
        cta: base ? { label: 'Open the sign-off', url: `${base}/signoffs/${signoff.id}` } : null,
        footnote: disputed ? 'Open it and use Revise to send a corrected version.' : null,
      }),
    })
  } catch (err) {
    console.error('[notify] office signoff-response alert failed:', err)
  }
}

/**
 * Client update: the office replied on a property's message thread.
 * Office action context.
 */
export async function notifyClientMessageReply(input: {
  clientId: string
  siteId: string
  body: string
}): Promise<void> {
  try {
    const supabase = await createClient()
    const [
      { data: client },
      { data: site },
      { data: contacts },
      { data: links },
      { data: settings },
    ] = await Promise.all([
      supabase.from('clients').select('name').eq('id', input.clientId).single(),
      supabase.from('sites').select('name').eq('id', input.siteId).single(),
      supabase
        .from('contacts')
        .select('name, email')
        .eq('client_id', input.clientId)
        .order('name'),
      supabase
        .from('client_links')
        .select('id, token, revoked_at, expires_at, scope, site_id, site_ids')
        .eq('client_id', input.clientId)
        .order('created_at', { ascending: false }),
      supabase.from('settings').select('company_name').eq('id', 1).single(),
    ])
    if (!client) return

    const link = pickLiveLink((links ?? []) as LinkRow[], input.siteId)
    const portalUrl = link
      ? clientPortalUrl(link.token, `/sites/${input.siteId}?tab=messages`)
      : null
    const companyName = settings?.company_name ?? 'Entice'

    await sendEmail({
      to: primaryContactEmail((contacts ?? []) as ContactRow[]),
      subject: `New message from ${companyName}${site?.name ? ` — ${site.name}` : ''}`,
      template: 'client_message_reply',
      entityKind: 'portal_thread',
      entityId: input.siteId,
      html: renderEmail({
        companyName,
        heading: `${companyName} replied`,
        intro: site?.name
          ? `There is a new message on ${site.name}.`
          : 'There is a new message on one of your properties.',
        quote: preview(input.body),
        cta: portalUrl ? { label: 'Read and reply in your portal', url: portalUrl } : null,
      }),
    })
  } catch (err) {
    console.error('[notify] client message-reply email failed:', err)
  }
}

// ─── Auto-sync: downstream work drives linked requests ───────────────────────

/**
 * Advances portal requests linked to `quoteId` when downstream work moves
 * (quote converted → 'scheduled'; job completed / project closed →
 * 'completed'). The SQL definer fn owns the forward-only gating (mirrors
 * REQUEST_TRANSITIONS — see src/lib/request-sync.ts); each request it
 * actually moved gets the same CP3 status email a manual transition sends.
 * Callers wire this via next/server after() so it never blocks or fails the
 * parent action; the try/catch is belt and braces on top.
 */
export async function syncRequestsForQuote(
  quoteId: string | null | undefined,
  event: WorkSyncEvent
): Promise<void> {
  if (!quoteId) return
  try {
    const supabase = await createClient()
    const { data, error } = await supabase.rpc('sync_portal_requests_for_quote', {
      p_quote: quoteId,
      p_event: event,
    })
    if (error) {
      console.error('[notify] request auto-sync failed:', error.message)
      return
    }
    const moved = (data ?? []) as { id: string; number: string; status: string }[]
    for (const request of moved) {
      await notifyClientRequestStatus({
        requestId: request.id,
        status: request.status,
      })
    }
  } catch (err) {
    console.error('[notify] request auto-sync failed:', err)
  }
}

// ─── Daily digests (cron) ────────────────────────────────────────────────────

type DigestItem = {
  siteId?: string
  siteName: string
  clientId: string
  title: string
  kind: string
  reviewDue: string
}

/** One human line per digest item: property — title (kind): overdue/due. */
export function digestLine(item: DigestItem, today: string): string {
  const kindLabel =
    PROPERTY_COMPLIANCE_KIND_LABELS[item.kind as PropertyComplianceKind] ??
    item.kind
  const due =
    item.reviewDue < today
      ? `overdue since ${fmtDate(item.reviewDue)}`
      : `due ${fmtDate(item.reviewDue)}`
  return `${item.siteName} — ${item.title} (${kindLabel}): ${due}`
}

export type DigestClientOutcome =
  | 'sent'
  | 'skipped'
  | 'failed'
  | 'already_sent'
  | 'notifications_off'
  | 'no_live_link'

export type DigestRunResult = {
  date: string
  clients: { client: string; items: number; outcome: DigestClientOutcome }[]
  office:
    | { outcome: 'sent' | 'skipped' | 'failed' | 'already_sent' | 'nothing_to_report' }
  errors: string[]
}

/** UTC instant of Brisbane midnight today — the dedup window start. */
function todayStartInstant(today: string): string {
  return new Date(`${today}T00:00:00+10:00`).toISOString()
}

async function digestDone(
  admin: SupabaseClient,
  template: string,
  entityKind: string,
  entityId: string | null,
  today: string
): Promise<boolean> {
  let query = admin
    .from('email_log')
    .select('created_at, status')
    .eq('template', template)
    .eq('entity_kind', entityKind)
    .gte('created_at', todayStartInstant(today))
  query = entityId ? query.eq('entity_id', entityId) : query.is('entity_id', null)
  const { data, error } = await query
  if (error) throw new Error(`email_log dedup query failed: ${error.message}`)
  return alreadySentToday((data ?? []) as { created_at: string; status: string }[], today)
}

/**
 * The daily notify run (6 am Brisbane via Vercel cron):
 *   1. Per client: compliance items due within 30 days or overdue across
 *      their properties → ONE digest email to the client's primary contact,
 *      gated by an active portal link with notifications_enabled.
 *   2. Office: a focused daily digest — portal-facing compliance counts,
 *      open work requests, unread client messages and expiring facility
 *      licences/permits — to the company email. Only sent when something
 *      needs attention.
 * Both are idempotent per Brisbane day via email_log (sent/skipped count as
 * done; failures retry on the next run). Requires the service-role client —
 * the cron has no user session.
 */
export async function runDailyDigests(admin: SupabaseClient): Promise<DigestRunResult> {
  const today = todayAU()
  const horizon = dateAU(30)
  const result: DigestRunResult = {
    date: today,
    clients: [],
    office: { outcome: 'nothing_to_report' },
    errors: [],
  }

  const [{ data: settings }, { data: dueItems }, { data: allLinks }] =
    await Promise.all([
      admin.from('settings').select('company_name, email').eq('id', 1).single(),
      admin
        .from('property_compliance_items')
        .select('title, kind, review_due, sites(id, name, client_id)')
        .eq('status', 'active')
        .not('review_due', 'is', null)
        .lte('review_due', horizon),
      admin
        .from('client_links')
        .select('id, client_id, token, revoked_at, expires_at, notifications_enabled, scope, site_id, site_ids')
        .order('created_at', { ascending: false }),
    ])
  const companyName = settings?.company_name ?? 'Entice'
  const base = appBaseUrl()

  // ── 1. Client digests ──────────────────────────────────────────────────────
  const itemsByClient = new Map<string, DigestItem[]>()
  for (const row of dueItems ?? []) {
    const site = row.sites as unknown as {
      id: string
      name: string
      client_id: string
    } | null
    if (!site) continue
    const item: DigestItem = {
      siteId: site.id,
      siteName: site.name,
      clientId: site.client_id,
      title: row.title as string,
      kind: row.kind as string,
      reviewDue: row.review_due as string,
    }
    const list = itemsByClient.get(site.client_id)
    if (list) list.push(item)
    else itemsByClient.set(site.client_id, [item])
  }

  const linksByClient = new Map<string, LinkRow[]>()
  for (const link of (allLinks ?? []) as (LinkRow & { client_id: string })[]) {
    const list = linksByClient.get(link.client_id)
    if (list) list.push(link)
    else linksByClient.set(link.client_id, [link])
  }

  const clientIds = [...itemsByClient.keys()]
  const [{ data: clients }, { data: contacts }] =
    clientIds.length > 0
      ? await Promise.all([
          admin.from('clients').select('id, name, archived').in('id', clientIds),
          admin
            .from('contacts')
            .select('client_id, name, email')
            .in('client_id', clientIds)
            .order('name'),
        ])
      : [{ data: [] }, { data: [] }]

  for (const [clientId, dueForClient] of itemsByClient) {
    let items = dueForClient
    const client = (clients ?? []).find((c) => c.id === clientId)
    if (!client || client.archived) continue
    const clientName = client.name as string

    try {
      const clientLinks = linksByClient.get(clientId) ?? []
      const liveLinks = clientLinks.filter((l) => isClientLinkActive(l))
      if (liveLinks.length === 0) {
        result.clients.push({ client: clientName, items: items.length, outcome: 'no_live_link' })
        continue
      }
      // Only what the digest-enabled links can show; the button opens whichever
      // of them shows the most of it.
      const showing = liveLinks
        .filter((l) => l.notifications_enabled !== false && l.scope !== 'register')
        .map((link) => ({
          link,
          items: dueForClient.filter((i) => linkCoversSite(link, i.siteId ?? null)),
        }))
        .sort((a, b) => b.items.length - a.items.length)
      items = dueForClient.filter((i) => showing.some((s) => s.items.includes(i)))
      const enabledLink = showing[0]?.link
      if (!enabledLink || items.length === 0) {
        result.clients.push({
          client: clientName,
          items: items.length,
          outcome: 'notifications_off',
        })
        continue
      }

      if (await digestDone(admin, 'client_compliance_digest', 'client', clientId, today)) {
        result.clients.push({ client: clientName, items: items.length, outcome: 'already_sent' })
        continue
      }

      const overdue = items.filter((i) => i.reviewDue < today).length
      const lines = [...items]
        .sort((a, b) => a.reviewDue.localeCompare(b.reviewDue))
        .map((i) => digestLine(i, today))
      const subjectBits = [
        overdue > 0 ? `${overdue} overdue` : null,
        items.length - overdue > 0 ? `${items.length - overdue} due soon` : null,
      ].filter(Boolean)

      const send: SendEmailResult = await sendEmail({
        to: primaryContactEmail(
          ((contacts ?? []) as (ContactRow & { client_id: string })[]).filter(
            (c) => c.client_id === clientId
          )
        ),
        subject: `Property compliance — ${subjectBits.join(', ')}`,
        template: 'client_compliance_digest',
        entityKind: 'client',
        entityId: clientId,
        html: renderEmail({
          companyName,
          heading: 'Property compliance needs attention',
          intro: `Across your properties, ${items.length} compliance ${items.length === 1 ? 'item' : 'items'} ${items.length === 1 ? 'is' : 'are'} due within 30 days or overdue.`,
          listItems: lines,
          cta: {
            label: 'Review & request re-inspections',
            url: clientPortalUrl(enabledLink.token),
          },
          footnote:
            'Tap "Request re-inspection" on any due item in your portal to book its renewal in one step. You receive this daily summary while compliance reminders are enabled on your portal link — ask us to turn it off any time.',
        }),
      })
      result.clients.push({ client: clientName, items: items.length, outcome: send.status })
    } catch (err) {
      result.errors.push(
        `client ${clientName}: ${err instanceof Error ? err.message : String(err)}`
      )
      result.clients.push({ client: clientName, items: items.length, outcome: 'failed' })
    }
  }

  // ── 2. Office digest ───────────────────────────────────────────────────────
  try {
    const [
      { count: openRequests },
      { count: unreadMessages },
      { data: facilities },
      { data: permits },
    ] = await Promise.all([
      admin
        .from('portal_requests')
        .select('id', { count: 'exact', head: true })
        .not('status', 'in', '(completed,declined)'),
      admin
        .from('portal_messages')
        .select('id', { count: 'exact', head: true })
        .eq('sender', 'client')
        .eq('read_by_office', false),
      admin
        .from('env_facilities')
        .select('name, licence_expiry')
        .eq('active', true)
        .not('licence_expiry', 'is', null)
        .lte('licence_expiry', horizon),
      admin
        .from('env_permits')
        .select('reference, expiry')
        .not('expiry', 'is', null)
        .lte('expiry', horizon),
    ])

    const dueCount = (dueItems ?? []).length
    const overdueCount = (dueItems ?? []).filter(
      (i) => (i.review_due as string) < today
    ).length
    const expiring = [
      ...(facilities ?? []).map(
        (f) => `Facility licence — ${f.name}: expires ${fmtDate(f.licence_expiry as string)}`
      ),
      ...(permits ?? []).map(
        (p) => `Permit ${p.reference}: expires ${fmtDate(p.expiry as string)}`
      ),
    ]

    const total =
      dueCount + (openRequests ?? 0) + (unreadMessages ?? 0) + expiring.length
    if (total === 0) {
      result.office = { outcome: 'nothing_to_report' }
    } else if (
      await digestDone(admin, 'office_daily_digest', 'office', null, today)
    ) {
      result.office = { outcome: 'already_sent' }
    } else {
      const lines = [
        dueCount > 0
          ? `Property compliance: ${dueCount} ${dueCount === 1 ? 'item' : 'items'} due within 30 days${overdueCount > 0 ? ` (${overdueCount} overdue)` : ''}`
          : null,
        (openRequests ?? 0) > 0
          ? `Work requests: ${openRequests} open`
          : null,
        (unreadMessages ?? 0) > 0
          ? `Portal messages: ${unreadMessages} unread`
          : null,
        ...expiring,
      ].filter((l): l is string => l !== null)

      const send = await sendEmail({
        to: settings?.email ?? null,
        subject: `Daily digest — ${lines.length} ${lines.length === 1 ? 'item needs' : 'items need'} attention`,
        template: 'office_daily_digest',
        entityKind: 'office',
        entityId: null,
        html: renderEmail({
          companyName,
          heading: 'Daily digest',
          intro: 'What needs attention across the client portal and registers today.',
          listItems: lines,
          cta: base ? { label: 'Open Entice', url: base } : null,
        }),
      })
      result.office = { outcome: send.status }
    }
  } catch (err) {
    result.errors.push(
      `office digest: ${err instanceof Error ? err.message : String(err)}`
    )
    result.office = { outcome: 'failed' }
  }

  return result
}
