import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { fmtDate } from '@/lib/format'
import { StatusActions } from './job-actions'
import { EditJobDialog } from './edit-job-dialog'
import { ScheduleWorkDialog } from './schedule-work-dialog'
import { ChecklistSection } from './checklist-section'
import { WorkLogSection } from './work-log-section'
import { SignoffRegister } from '@/components/signoffs/SignoffRegister'
import { SiteDaysRecent } from '@/components/site-days/SiteDaysRecent'
import { SubbiesCard } from '@/components/subbies/SubbieCards'
import { PnlPanel } from '@/components/pnl/PnlPanel'
import { loadPnl, type PnlData } from '@/lib/pnl-queries'
import { InvoiceSection, type JobInvoiceRow } from './invoice-section'
import { docTotals } from '@/lib/money'
import { PhotoUpload } from '@/components/PhotoUpload'
import { AttachmentList } from '@/components/AttachmentList'
import { HandoverPackButton } from '@/components/HandoverPackButton'
import { ShareWithClientSwitch } from '@/components/ShareWithClientSwitch'
import { handoverEligible } from '@/lib/feedback'
import { fetchAttachmentsWithUrls } from '@/lib/attachment-queries'
import {
  MaintenanceLogList,
  type MaintenanceLogListEntry,
} from '@/components/MaintenanceLog'
import {
  fetchReplacedSwmsDocumentIds,
  fetchSwmsInstances,
  toSwmsDocumentOptions,
} from '@/lib/swms-queries'
import { swmsIssueState } from '@/lib/swms-document'
import { SwmsInstancesSection } from '@/components/SwmsInstancesSection'
import {
  buildSwmsTitlePagePrefill,
  type TitlePageContactOption,
} from '@/lib/swms-title-page'
import { DocketTable, type DocketRow, type CostCodeOption } from '@/components/DocketTable'
import { ArchiveBanner, ArchiveButton } from '@/components/ArchiveControl'
import { todayAU } from '@/lib/tz'
import { isSwmsRecordName, lastShiftOnSite, type LicensedRemoval } from '@/lib/job-records'
import { JobRecordsCard } from './job-records-card'


// Supplier-invoice import reads PDFs with AI from this page (30–60s+).
export const maxDuration = 300
export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const profile = await requireRole('admin', 'office', 'supervisor')

  const { id } = await params
  const supabase = await createClient()

  const [
    { data: job },
    { data: checklistItems },
    { data: workLogs },
    { data: sites },
    { data: supervisors },
    { data: pms },
    { data: templates },
    { data: costCodes },
    attachments,
    swmsInstances,
    { data: swmsTemplates },
    { data: maintenanceRows },
  ] = await Promise.all([
    supabase
      .from('jobs')
      .select(
        `*,
         clients(id, name, address, contacts(id, name, role, phone, email)),
         sites(id, name, address, suburb, state, postcode),
         supervisor:profiles!jobs_supervisor_id_fkey(id, full_name),
         pm:profiles!jobs_pm_id_fkey(id, full_name),
         quotes(id, number, status)`
      )
      .eq('id', id)
      .single(),
    supabase
      .from('job_checklist_items')
      .select('id, text, done, done_at, position, done_by, profiles!job_checklist_items_done_by_fkey(full_name)')
      .eq('job_id', id)
      .order('position'),
    supabase
      .from('work_logs')
      .select('id, date, notes, created_by, profiles!work_logs_created_by_fkey(full_name)')
      .eq('job_id', id)
      .order('date', { ascending: false }),
    supabase.from('sites').select('id, client_id, name').order('name'),
    supabase
      .from('profiles')
      .select('id, full_name')
      .in('role', ['admin', 'office', 'supervisor'])
      .eq('active', true)
      .order('full_name'),
    supabase
      .from('profiles')
      .select('id, full_name')
      .in('role', ['admin', 'office'])
      .eq('active', true)
      .order('full_name'),
    supabase.from('checklist_templates').select('id, title').order('title'),
    supabase
      .from('cost_codes')
      .select('id, code, name')
      .eq('active', true)
      .order('code'),
    fetchAttachmentsWithUrls(supabase, 'job', id),
    fetchSwmsInstances(supabase, 'job', id),
    supabase
      .from('swms_templates')
      .select('id, title, version, hrcw_items')
      .eq('active', true)
      .order('title'),
    supabase
      .from('maintenance_entries')
      .select('id, kind, title, done_at, status, site_id, sites(client_id)')
      .eq('job_id', id)
      .order('done_at', { ascending: false })
      .order('created_at', { ascending: false }),
  ])

  if (!job) notFound()

  const clientRel = job.clients as unknown as {
    id: string
    name: string
    address: string | null
    contacts: TitlePageContactOption[] | null
  } | null
  const siteRel = job.sites as unknown as {
    id: string
    name: string
    address: string | null
    suburb: string | null
    state: string | null
    postcode: string | null
  } | null
  const swmsTitlePagePrefill = buildSwmsTitlePagePrefill({
    parentRef: `${job.number} — ${job.title}`,
    client: clientRel,
    site: siteRel,
    start: job.scheduled_start,
    end: job.scheduled_end,
    contacts: [...(clientRel?.contacts ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
  })
  const supervisorRel = job.supervisor as unknown as { id: string; full_name: string } | null
  const pmRel = job.pm as unknown as { id: string; full_name: string } | null
  const quoteRel = job.quotes as unknown as { id: string; number: string; status: string } | null

  const checklistData = (checklistItems ?? []).map((item) => {
    const doneByProfile = item.profiles as unknown as { full_name: string } | null
    return {
      id: item.id,
      text: item.text,
      done: item.done,
      done_at: item.done_at ?? null,
      done_by_name: doneByProfile?.full_name ?? null,
      position: item.position,
    }
  })

  const workLogData = (workLogs ?? []).map((entry) => {
    const createdByProfile = entry.profiles as unknown as { full_name: string } | null
    return {
      id: entry.id,
      date: entry.date,
      notes: entry.notes,
      created_by_name: createdByProfile?.full_name ?? null,
    }
  })

  const canMutate = profile.role === 'admin' || profile.role === 'office' || profile.role === 'supervisor'
  const canSeeCosts = profile.role === 'admin' || profile.role === 'office'
  const canDeleteAttachment = profile.role === 'admin' || profile.role === 'office'

  // Job records: where each file filed under the SWMS code stands with the
  // crew. A SWMS issued from an uploaded PDF points at its file; the files a
  // revision moved on from come from the audit trail.
  const documentSwms = swmsInstances.filter((s) => s.document)
  const replacedSwmsDocIds = await fetchReplacedSwmsDocumentIds(
    supabase,
    documentSwms.map((s) => s.id)
  )
  const swmsDocumentRefs = swmsInstances.map((s) => ({
    status: s.status,
    documentId: s.document?.id ?? null,
  }))
  const swmsRecordIds = new Set(
    attachments.filter((a) => isSwmsRecordName(job.number, a.filename)).map((a) => a.id)
  )

  // Invoices — admin/office only (money data).
  let invoiceRows: JobInvoiceRow[] = []
  let hasQuoteBasis = false
  let pnl: PnlData | null = null
  if (canSeeCosts) {
    const [{ data: invoices }, { count: quoteLineCount }, pnlData] = await Promise.all([
      supabase
        .from('invoices')
        .select('id, number, status, gst_rate, issue_date, paid_at, origin, invoice_lines(qty, unit_sell)')
        .eq('job_id', id)
        .order('created_at'),
      job.quote_id
        ? supabase
            .from('quote_lines')
            .select('id', { count: 'exact', head: true })
            .eq('quote_id', job.quote_id)
        : Promise.resolve({ count: 0 }),
      loadPnl(supabase, 'job', id),
    ])
    pnl = pnlData

    invoiceRows = (invoices ?? []).map((inv) => {
      const { total } = docTotals(
        ((inv.invoice_lines ?? []) as { qty: number; unit_sell: number }[]).map((l) => ({
          qty: Number(l.qty),
          unitSell: Number(l.unit_sell),
        })),
        Number(inv.gst_rate)
      )
      return {
        id: inv.id,
        number: inv.number,
        status: inv.status,
        total,
        issue_date: inv.issue_date,
        paid_at: inv.paid_at,
        origin: (inv.origin as 'ecr' | 'xero') ?? 'ecr',
      }
    })

    hasQuoteBasis = quoteRel?.status === 'accepted' && (quoteLineCount ?? 0) > 0
  }

  const photoItems = attachments.filter((a) => a.kind === 'photo')
  const docketItems = attachments.filter((a) => a.kind === 'docket')
  const docItems = attachments.filter((a) => a.kind !== 'photo' && a.kind !== 'docket')

  const maintenanceEntries: MaintenanceLogListEntry[] = (maintenanceRows ?? []).map(
    (m) => {
      const siteRel = m.sites as unknown as { client_id: string | null } | null
      return {
        id: m.id as string,
        kind: m.kind as MaintenanceLogListEntry['kind'],
        title: m.title as string,
        done_at: m.done_at as string,
        status: m.status as MaintenanceLogListEntry['status'],
        clientId: siteRel?.client_id ?? '',
        siteId: m.site_id as string,
      }
    }
  )

  const dateRange = job.scheduled_start
    ? `${fmtDate(job.scheduled_start)}${job.scheduled_end ? ` – ${fmtDate(job.scheduled_end)}` : ''}`
    : null

  // The signed quote is the contract review record (IMS-03): a quote accepted in
  // the quote module is filed.
  const { data: acceptedQuote } = job.quote_id
    ? await supabase
        .from('quotes')
        .select('id, number')
        .eq('id', job.quote_id)
        .eq('status', 'accepted')
        .maybeSingle()
    : { data: null }

  // SMS-02 filing clock: records are due 7 days after the last shift on site.
  const lastShift = lastShiftOnSite(
    job.scheduled_start ?? null,
    job.scheduled_end ?? null,
    job.completed_at ? todayAU(new Date(job.completed_at)) : null
  )

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <PageHeader
          title={`${job.number} — ${job.title}`}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {canMutate && (
                <ScheduleWorkDialog
                  jobId={job.id}
                  status={job.status}
                  scheduledStart={job.scheduled_start ?? null}
                  scheduledEnd={job.scheduled_end ?? null}
                />
              )}
              {canMutate && (
                <EditJobDialog
                  jobId={job.id}
                  clientId={job.client_id}
                  title={job.title}
                  description={job.description ?? null}
                  siteId={job.site_id ?? null}
                  supervisorId={job.supervisor_id ?? null}
                  pmId={job.pm_id ?? null}
                  scheduledStart={job.scheduled_start ?? null}
                  scheduledEnd={job.scheduled_end ?? null}
                  sites={(sites ?? []).map((s) => ({ id: s.id, name: s.name, client_id: s.client_id }))}
                  supervisors={supervisors ?? []}
                  pms={pms ?? []}
                />
              )}
              {canMutate && !job.archived && (
                <ArchiveButton kind="job" id={job.id} />
              )}
            </div>
          }
        />

        {job.archived && <ArchiveBanner kind="job" id={job.id} />}

        {/* Meta row */}
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <StatusBadge status={job.status} />
          {clientRel && (
            <Link href={`/clients/${clientRel.id}`} className="text-muted-foreground hover:text-foreground underline underline-offset-2">
              {clientRel.name}
            </Link>
          )}
          {siteRel && (
            <span className="text-muted-foreground">{siteRel.name}</span>
          )}
          {supervisorRel && (
            <span className="text-muted-foreground">{supervisorRel.full_name}</span>
          )}
          {pmRel && (
            <span className="text-muted-foreground">PM: {pmRel.full_name}</span>
          )}
          {dateRange && (
            <span className="text-muted-foreground tabular-nums">{dateRange}</span>
          )}
          {quoteRel && (
            <Link
              href={`/quotes/${quoteRel.id}`}
              className="font-mono text-xs text-muted-foreground hover:text-foreground underline underline-offset-2"
            >
              {quoteRel.number}
            </Link>
          )}
        </div>

        {/* Status stepper actions + client portal sharing */}
        {canMutate && (
          <div className="flex flex-wrap items-center gap-2">
            <StatusActions
              jobId={job.id}
              status={job.status}
              scheduledStart={job.scheduled_start ?? null}
            />
            {canDeleteAttachment && (
              <ShareWithClientSwitch
                kind="job"
                id={job.id}
                shared={Boolean(job.client_shared)}
                clientName={clientRel?.name ?? 'the client'}
              />
            )}
          </div>
        )}

        {/* Description */}
        {job.description && (
          <p className="text-sm text-muted-foreground whitespace-pre-wrap max-w-2xl">
            {job.description}
          </p>
        )}
      </div>

      <div className="border-t" />

      {/* Checklist */}
      <ChecklistSection
        jobId={job.id}
        items={checklistData}
        templates={(templates ?? []).map((t) => ({ id: t.id, title: t.title }))}
      />

      <div className="border-t" />

      {/* Work log */}
      <WorkLogSection jobId={job.id} entries={workLogData} />

      <div className="border-t" />

      {/* Site days — what the crew recorded, by day */}
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-semibold">Site days</h2>
        <SiteDaysRecent kind="job" workId={job.id} />
      </section>

      <div className="border-t" />

      {/* Daily sign-offs */}
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-semibold">Daily sign-offs</h2>
        <SignoffRegister
          kind="job"
          workId={job.id}
          canManage={profile.role === 'admin' || profile.role === 'office'}
        />
      </section>

      {/* Maintenance log — read-only; managed on the property page */}
      {maintenanceEntries.length > 0 && (
        <>
          <div className="border-t" />
          <section className="flex flex-col gap-4">
            <h2 className="text-base font-semibold">Maintenance log</h2>
            <MaintenanceLogList entries={maintenanceEntries} />
          </section>
        </>
      )}

      {/* SWMS — anchor for portal SWMS links in Job records */}
      <div id="swms" className="scroll-mt-20 border-t" />
      <SwmsInstancesSection
        parentType="job"
        parentId={job.id}
        instances={swmsInstances}
        templates={swmsTemplates ?? []}
        documents={toSwmsDocumentOptions(attachments)}
        canManage={canMutate}
        canSupersede={canSeeCosts}
        titlePagePrefill={swmsTitlePagePrefill}
      />

      {/* Costs & P&L — admin/office only */}
      {canSeeCosts && pnl && (
        <>
          <div className="border-t" />
          <section className="flex flex-col gap-4">
            <h2 className="text-base font-semibold">Costs &amp; P&amp;L</h2>
            <PnlPanel parentType="job" parentId={job.id} data={pnl} parentLabel={job.number} />
          </section>
        </>
      )}

      {/* Invoices — admin/office only */}
      {canSeeCosts && (
        <>
          <div className="border-t" />
          <InvoiceSection
            jobId={job.id}
            jobStatus={job.status}
            hasQuoteBasis={hasQuoteBasis}
            invoices={invoiceRows}
          />
        </>
      )}

      {/* Photos — anchor for "Add photos" in Job records */}
      <div className="border-t" />
      <section id="photos" className="flex flex-col gap-4 scroll-mt-20">
        <h2 className="text-base font-semibold">Photos</h2>
        <PhotoUpload
          parentType="job"
          parentId={job.id}
          kind="photo"
          capture
          multiple
        />
        <AttachmentList
          items={photoItems}
          canDelete={canDeleteAttachment}
          canCurate={canDeleteAttachment}
        />
      </section>

      {/* Dockets */}
      <div className="border-t" />
      <section className="flex flex-col gap-4">
        <h2 className="text-base font-semibold">Dockets</h2>
        <DocketTable
          rows={docketItems.map((a) => ({
            id: a.id,
            filename: a.filename,
            caption: a.caption,
            signedUrl: a.signedUrl,
            created_at: a.created_at,
            created_by_name: a.created_by_name,
            meta: a.meta as DocketRow['meta'],
          }))}
          parentType="job"
          parentId={job.id}
          costCodes={(costCodes ?? []).map<CostCodeOption>((cc) => ({
            id: cc.id,
            code: cc.code,
            name: cc.name,
          }))}
          canCreateCost={canSeeCosts}
        />
      </section>

      <SubbiesCard kind="job" id={job.id} manage={canSeeCosts} />

      {/* Job records — the SMS-02 job folder; edits admin/office only */}
      <div className="border-t" />
      <JobRecordsCard
        jobId={job.id}
        jobNumber={job.number}
        scheduledStart={job.scheduled_start ?? null}
        scheduledEnd={job.scheduled_end ?? null}
        lastShift={lastShift}
        licensedRemoval={(job.licensed_removal as LicensedRemoval | null) ?? 'none'}
        regulatedWaste={Boolean(job.regulated_waste)}
        files={[
          ...attachments.map((a) => ({
            id: a.id,
            filename: a.filename,
            caption: a.caption,
            kind: a.kind,
            url: a.signedUrl,
            swms: swmsRecordIds.has(a.id)
              ? swmsIssueState(a, swmsDocumentRefs, replacedSwmsDocIds)
              : undefined,
          })),
          // A SWMS built in the portal and in force is the job's SWMS. One
          // issued from a file already listed above under its SWMS code is
          // that file, so it is not listed a second time.
          ...swmsInstances
            .filter(
              (s) => s.status === 'active' && !(s.document && swmsRecordIds.has(s.document.id))
            )
            .map((s) => ({ filename: s.title, caption: null, kind: 'swms', url: '#swms' })),
          ...(acceptedQuote
            ? [{
                filename: `${acceptedQuote.number} accepted`,
                caption: null,
                kind: 'quote',
                url: `/quotes/${acceptedQuote.id}`,
              }]
            : []),
        ]}
        today={todayAU()}
        canManage={canDeleteAttachment}
        canIssueSwms={canMutate}
        swmsTargets={documentSwms
          .filter((s) => s.status === 'active')
          .map((s) => ({ id: s.id, title: s.title }))}
      />

      {/* Documents */}
      <div className="border-t" />
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Documents</h2>
          {canSeeCosts && handoverEligible('job', job.status) && (
            <HandoverPackButton kind="job" id={job.id} />
          )}
        </div>
        <PhotoUpload
          parentType="job"
          parentId={job.id}
          kind="document"
          multiple
        />
        <AttachmentList
          items={docItems}
          canDelete={canDeleteAttachment}
          canCurate={canDeleteAttachment}
          canCrew={canDeleteAttachment}
        />
      </section>
    </div>
  )
}
