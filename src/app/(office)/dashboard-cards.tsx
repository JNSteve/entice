import Link from 'next/link'
import {
  ActivityIcon,
  BadgeCheckIcon,
  CalendarClockIcon,
  ClipboardCheckIcon,
  DollarSignIcon,
  FileClockIcon,
  FileSignatureIcon,
  FileWarningIcon,
  HardHatIcon,
  HeartHandshakeIcon,
  LeafIcon,
  MailIcon,
  MessagesSquareIcon,
  NotebookPenIcon,
  PiggyBankIcon,
  ReceiptIcon,
  ServerIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  TimerIcon,
} from 'lucide-react'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { cn } from '@/lib/utils'
import { aud, fmtDate } from '@/lib/format'
import { StatusBadge } from '@/components/StatusBadge'

/**
 * Dashboard card components (server components). Each card receives its data
 * pre-fetched by the page; `null` means the query failed and the card shows a
 * load-error note instead of breaking the page.
 */

// ─── Shared shell ─────────────────────────────────────────────────────────────

const MAX_ROWS = 8

/**
 * Presentational icon-chip lookup, keyed off each card's existing `title` so no
 * card has to change its data/props. Harmonised category colours:
 *   money → emerald · safety → amber/red · quality → blue ·
 *   compliance/legal/property → navy/gold · portal → navy · environment → green.
 * `tint` = chip background, `fg` = icon colour. Additive only.
 */
const CARD_CHIP: Record<
  string,
  { icon: React.ComponentType<{ className?: string }>; tint: string; fg: string }
> = {
  'Claims due': { icon: DollarSignIcon, tint: 'bg-emerald-100 dark:bg-emerald-950', fg: 'text-emerald-700 dark:text-emerald-300' },
  'Quotes awaiting': { icon: FileClockIcon, tint: 'bg-emerald-100 dark:bg-emerald-950', fg: 'text-emerald-700 dark:text-emerald-300' },
  'Unpaid invoices': { icon: ReceiptIcon, tint: 'bg-emerald-100 dark:bg-emerald-950', fg: 'text-emerald-700 dark:text-emerald-300' },
  'Time-bar warnings': { icon: TimerIcon, tint: 'bg-amber-100 dark:bg-amber-950', fg: 'text-amber-700 dark:text-amber-300' },
  'Compliance expiries': { icon: BadgeCheckIcon, tint: 'bg-[oklch(0.945_0.021_86)] dark:bg-amber-950/40', fg: 'text-[oklch(0.55_0.09_82)] dark:text-amber-200' },
  'Property compliance due': { icon: ClipboardCheckIcon, tint: 'bg-primary/10', fg: 'text-primary' },
  'Retention due': { icon: PiggyBankIcon, tint: 'bg-emerald-100 dark:bg-emerald-950', fg: 'text-emerald-700 dark:text-emerald-300' },
  'Active work': { icon: ActivityIcon, tint: 'bg-primary/10', fg: 'text-primary' },
  'Today on site': { icon: CalendarClockIcon, tint: 'bg-primary/10', fg: 'text-primary' },
  'SWMS outstanding': { icon: FileSignatureIcon, tint: 'bg-amber-100 dark:bg-amber-950', fg: 'text-amber-700 dark:text-amber-300' },
  'Hold points': { icon: FileWarningIcon, tint: 'bg-blue-100 dark:bg-blue-950', fg: 'text-blue-700 dark:text-blue-300' },
  'Diaries missing': { icon: NotebookPenIcon, tint: 'bg-amber-100 dark:bg-amber-950', fg: 'text-amber-700 dark:text-amber-300' },
  'Job records to file': { icon: FileClockIcon, tint: 'bg-blue-100 dark:bg-blue-950', fg: 'text-blue-700 dark:text-blue-300' },
  'Portal engagement': { icon: HeartHandshakeIcon, tint: 'bg-amber-100 dark:bg-amber-950', fg: 'text-amber-700 dark:text-amber-300' },
  'Pre-starts today': { icon: ShieldCheckIcon, tint: 'bg-amber-100 dark:bg-amber-950', fg: 'text-amber-700 dark:text-amber-300' },
  Safety: { icon: ShieldAlertIcon, tint: 'bg-red-100 dark:bg-red-950', fg: 'text-red-700 dark:text-red-300' },
  'Corrective actions': { icon: HardHatIcon, tint: 'bg-amber-100 dark:bg-amber-950', fg: 'text-amber-700 dark:text-amber-300' },
  Environment: { icon: LeafIcon, tint: 'bg-green-100 dark:bg-green-950', fg: 'text-green-700 dark:text-green-300' },
  'System health': { icon: ServerIcon, tint: 'bg-primary/10', fg: 'text-primary' },
  'Client portal': { icon: MessagesSquareIcon, tint: 'bg-primary/10', fg: 'text-primary' },
  'Website enquiries': { icon: MailIcon, tint: 'bg-primary/10', fg: 'text-primary' },
  'Quality (ITP / lots)': { icon: ClipboardCheckIcon, tint: 'bg-blue-100 dark:bg-blue-950', fg: 'text-blue-700 dark:text-blue-300' },
}

function CardChip({ title }: { title: string }) {
  const chip = CARD_CHIP[title] ?? { icon: HeartHandshakeIcon, tint: 'bg-muted', fg: 'text-muted-foreground' }
  const Icon = chip.icon
  return (
    <span
      aria-hidden
      className={cn(
        'flex size-6 shrink-0 items-center justify-center rounded-md',
        chip.tint
      )}
    >
      <Icon className={cn('size-3.5', chip.fg)} />
    </span>
  )
}

function DashboardCard({
  title,
  href,
  className,
  children,
}: {
  title: string
  href: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <Card size="sm" className={className}>
      <CardHeader>
        <CardTitle className="text-sm">
          <span className="flex items-center gap-2">
            <CardChip title={title} />
            <Link href={href} className="hover:underline">
              {title}
            </Link>
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">{children}</CardContent>
    </Card>
  )
}

function Muted({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>
}

function LoadError() {
  return <Muted>Couldn&apos;t load this card.</Muted>
}

function MoreNote({ total }: { total: number }) {
  if (total <= MAX_ROWS) return null
  return (
    <p className="text-xs text-muted-foreground">+{total - MAX_ROWS} more</p>
  )
}

// ─── 0a. Portal engagement (dormancy radar) ───────────────────────────────────

export interface PortalEngagementRow {
  clientId: string
  clientName: string
  /** Days since the client last opened their portal; null = never viewed. */
  daysSince: number | null
  overdueItems: number
}

export function PortalEngagementCard({
  data,
}: {
  data: PortalEngagementRow[] | null
}) {
  return (
    <DashboardCard title="Portal engagement" href="/clients">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>Everyone with a live link has been in recently.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((row) => (
            <div
              key={row.clientId}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <Link
                href={`/clients/${row.clientId}`}
                className="min-w-0 truncate hover:underline"
              >
                {row.clientName}
              </Link>
              <span
                className={cn(
                  'shrink-0 text-xs tabular-nums',
                  row.overdueItems > 0
                    ? 'font-medium text-red-600 dark:text-red-400'
                    : 'text-muted-foreground'
                )}
              >
                {row.daysSince === null ? 'never viewed' : `${row.daysSince}d quiet`}
                {row.overdueItems > 0 ? ` · ${row.overdueItems} overdue` : ''}
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── Website enquiries (public contact form) ─────────────────────────────────

export type WebsiteEnquiryRow = {
  id: string
  number: string
  name: string
  /** Display label for the service asked about. */
  service: string
  /** ISO timestamp. */
  createdAt: string
}

/** New enquiries from the public website's contact form, newest first. */
export function WebsiteEnquiriesCard({
  data,
}: {
  data: WebsiteEnquiryRow[] | null
}) {
  return (
    <DashboardCard title="Website enquiries" href="/enquiries">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>No new enquiries.</Muted>
      ) : (
        <>
          <p className="text-sm font-medium text-blue-700 dark:text-blue-300">
            {`${data.length} new ${data.length === 1 ? 'enquiry' : 'enquiries'} to answer`}
          </p>
          {data.slice(0, MAX_ROWS).map((row) => (
            <div
              key={row.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <Link href="/enquiries" className="min-w-0 truncate hover:underline">
                {`${row.number} · ${row.name}`}
              </Link>
              <span className="shrink-0 text-xs text-muted-foreground">
                {`${row.service} · ${fmtDate(row.createdAt)}`}
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 0. Pre-starts today ──────────────────────────────────────────────────────

export interface PrestartTodayRow {
  key: string
  label: string
  crew: number
  done: boolean
  href: string
}

export function PrestartTodayCard({ data }: { data: PrestartTodayRow[] | null }) {
  return (
    <DashboardCard title="Pre-starts today" href="/whs/forms">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>No crew assigned today.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((row) => (
            <div
              key={row.key}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <Link
                href={row.href}
                className="min-w-0 truncate hover:underline"
              >
                {row.label}
              </Link>
              <span
                className={cn(
                  'shrink-0 text-xs font-medium',
                  row.done
                    ? 'text-green-700 dark:text-green-400'
                    : 'text-red-600 dark:text-red-400'
                )}
              >
                {row.done
                  ? 'Done'
                  : `${row.crew} on site — none`}
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 1. Claims due ────────────────────────────────────────────────────────────

export type ClaimDueRow = {
  projectId: string
  projectLabel: string
  claimDate: string
}

export type SubmittedClaimRow = {
  claimId: string
  projectId: string
  projectLabel: string
  number: number
  total: number | null
  daysSince: number
}

export type ClaimsDueData = {
  due: ClaimDueRow[]
  submitted: SubmittedClaimRow[]
}

export function ClaimsDueCard({ data }: { data: ClaimsDueData | null }) {
  return (
    <DashboardCard title="Claims due" href="/money">
      {data === null ? (
        <LoadError />
      ) : data.due.length === 0 && data.submitted.length === 0 ? (
        <Muted>Nothing due.</Muted>
      ) : (
        <>
          {data.due.slice(0, MAX_ROWS).map((r) => (
            <div
              key={r.projectId}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <Link
                href={`/projects/${r.projectId}`}
                className="min-w-0 truncate hover:underline"
              >
                {r.projectLabel}
              </Link>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {fmtDate(r.claimDate)}
              </span>
              <Link
                href={`/projects/${r.projectId}/claims`}
                className="shrink-0 text-xs font-medium text-primary hover:underline"
              >
                Start claim
              </Link>
            </div>
          ))}
          <MoreNote total={data.due.length} />
          {data.submitted.length > 0 && (
            <>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                Submitted, awaiting certification
              </p>
              {data.submitted.slice(0, MAX_ROWS).map((r) => (
                <div
                  key={r.claimId}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <Link
                    href={`/projects/${r.projectId}/claims/${r.claimId}`}
                    className="min-w-0 truncate hover:underline"
                  >
                    {r.projectLabel} — PC-{r.number}
                  </Link>
                  <span className="shrink-0 text-xs tabular-nums">
                    {r.total != null ? aud(r.total) : '—'}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {r.daysSince}d
                  </span>
                </div>
              ))}
              <MoreNote total={data.submitted.length} />
            </>
          )}
        </>
      )}
    </DashboardCard>
  )
}

// ─── 2. Quotes awaiting ───────────────────────────────────────────────────────

export type QuoteAwaitingRow = {
  id: string
  number: string
  title: string
  value: number
  ageDays: number
}

export function QuotesAwaitingCard({
  data,
}: {
  data: QuoteAwaitingRow[] | null
}) {
  return (
    <DashboardCard title="Quotes awaiting" href="/quotes?status=sent">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>No quotes awaiting acceptance.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((q) => (
            <div
              key={q.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <Link
                href={`/quotes/${q.id}`}
                className="min-w-0 truncate hover:underline"
              >
                <span className="font-mono">{q.number}</span> — {q.title}
              </Link>
              <span className="shrink-0 text-xs tabular-nums">
                {aud(q.value)}
              </span>
              <span
                className={cn(
                  'shrink-0 text-xs tabular-nums',
                  q.ageDays > 14
                    ? 'font-medium text-red-600 dark:text-red-400'
                    : q.ageDays > 7
                      ? 'font-medium text-amber-600 dark:text-amber-400'
                      : 'text-muted-foreground'
                )}
              >
                {q.ageDays}d
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 3. Unpaid invoices ───────────────────────────────────────────────────────

export type UnpaidInvoiceRow = {
  id: string
  number: string
  client: string
  total: number
  dueDate: string | null
  overdue: boolean
}

export type UnpaidInvoicesData = {
  rows: UnpaidInvoiceRow[]
  outstandingTotal: number
}

export function UnpaidInvoicesCard({
  data,
}: {
  data: UnpaidInvoicesData | null
}) {
  return (
    <DashboardCard title="Unpaid invoices" href="/money?filter=unpaid">
      {data === null ? (
        <LoadError />
      ) : data.rows.length === 0 ? (
        <Muted>No unpaid invoices.</Muted>
      ) : (
        <>
          {data.rows.slice(0, MAX_ROWS).map((inv) => (
            <div
              key={inv.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <Link
                href={`/invoices/${inv.id}`}
                className="min-w-0 truncate hover:underline"
              >
                <span className="font-mono">{inv.number}</span> — {inv.client}
              </Link>
              <span className="shrink-0 text-xs tabular-nums">
                {aud(inv.total)}
              </span>
              <span
                className={cn(
                  'shrink-0 text-xs tabular-nums',
                  inv.overdue
                    ? 'font-medium text-red-600 dark:text-red-400'
                    : 'text-muted-foreground'
                )}
              >
                {inv.dueDate ? fmtDate(inv.dueDate) : '—'}
              </span>
            </div>
          ))}
          <MoreNote total={data.rows.length} />
          <div className="mt-1 flex items-center justify-between border-t pt-2 text-sm">
            <span className="text-muted-foreground">Outstanding</span>
            <span className="font-semibold tabular-nums">
              {aud(data.outstandingTotal)}
            </span>
          </div>
        </>
      )}
    </DashboardCard>
  )
}

// ─── 4. Time-bar warnings ─────────────────────────────────────────────────────

export type TimeBarRow = {
  id: string
  projectId: string
  projectLabel: string
  number: number
  title: string
  daysLeft: number
}

function timeBarBadge(daysLeft: number) {
  const className =
    daysLeft <= 3
      ? 'font-medium text-red-600 dark:text-red-400'
      : 'font-medium text-amber-600 dark:text-amber-400'
  const label =
    daysLeft < 0
      ? `${Math.abs(daysLeft)}d past`
      : daysLeft === 0
        ? 'Today'
        : `${daysLeft}d left`
  return (
    <span className={cn('shrink-0 text-xs tabular-nums', className)}>
      {label}
    </span>
  )
}

export function TimeBarCard({ data }: { data: TimeBarRow[] | null }) {
  return (
    <DashboardCard title="Time-bar warnings" href="/projects">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>No time-bar warnings.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((v) => (
            <div
              key={v.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <div className="flex min-w-0 flex-col">
                <Link
                  href={`/projects/${v.projectId}/variations`}
                  className="truncate hover:underline"
                >
                  V{v.number} — {v.title}
                </Link>
                <span className="truncate text-xs text-muted-foreground">
                  {v.projectLabel}
                </span>
              </div>
              {timeBarBadge(v.daysLeft)}
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 5. Compliance expiries ───────────────────────────────────────────────────

export type ComplianceRow = {
  id: string
  vendorId: string
  vendor: string
  kind: string
  expiry: string
  expired: boolean
}

const COMPLIANCE_KIND_LABELS: Record<string, string> = {
  public_liability: 'Public liability',
  workers_comp: 'Workers comp',
  licence: 'Licence',
  other: 'Other',
}

export function ComplianceCard({ data }: { data: ComplianceRow[] | null }) {
  return (
    <DashboardCard title="Compliance expiries" href="/vendors">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>Nothing expiring in the next 30 days.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((d) => (
            <div
              key={d.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <Link
                href={`/vendors/${d.vendorId}`}
                className="min-w-0 truncate hover:underline"
              >
                {d.vendor}
              </Link>
              <span className="shrink-0 text-xs text-muted-foreground">
                {COMPLIANCE_KIND_LABELS[d.kind] ?? d.kind}
              </span>
              <span
                className={cn(
                  'shrink-0 text-xs tabular-nums',
                  d.expired
                    ? 'font-medium text-red-600 dark:text-red-400'
                    : 'text-muted-foreground'
                )}
              >
                {fmtDate(d.expiry)}
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 5b. Property compliance due (client portal recall surface) ───────────────

export type PropertyComplianceDueRow = {
  id: string
  clientId: string
  siteId: string
  siteName: string
  clientName: string
  kindLabel: string
  title: string
  reviewDue: string
  overdue: boolean
}

export function PropertyComplianceCard({
  data,
}: {
  data: PropertyComplianceDueRow[] | null
}) {
  return (
    <DashboardCard title="Property compliance due" href="/clients">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>No property compliance items due in the next 30 days.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <div className="flex min-w-0 flex-col">
                <Link
                  href={`/clients/${r.clientId}/sites/${r.siteId}`}
                  className="truncate hover:underline"
                >
                  {r.title}
                </Link>
                <span className="truncate text-xs text-muted-foreground">
                  {r.siteName} · {r.clientName} · {r.kindLabel}
                </span>
              </div>
              <span
                className={cn(
                  'shrink-0 text-xs tabular-nums',
                  r.overdue
                    ? 'font-medium text-red-600 dark:text-red-400'
                    : 'font-medium text-amber-600 dark:text-amber-400'
                )}
              >
                {fmtDate(r.reviewDue)}
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

export type OpenMaintenanceRow = {
  id: string
  clientId: string
  siteId: string
  siteName: string
  clientName: string
  kindLabel: string
  title: string
  followUpDue: string | null
  overdue: boolean
  flagged: boolean
}

/** Every open (unresolved) maintenance item company-wide — nothing forgotten. */
export function OpenMaintenanceCard({
  data,
}: {
  data: OpenMaintenanceRow[] | null
}) {
  return (
    <DashboardCard title="Open maintenance" href="/clients">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>No open make-safes or follow-ups across your properties.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <div className="flex min-w-0 flex-col">
                <Link
                  href={`/clients/${r.clientId}/sites/${r.siteId}`}
                  className="truncate hover:underline"
                >
                  {r.flagged ? '⚑ ' : ''}
                  {r.title}
                </Link>
                <span className="truncate text-xs text-muted-foreground">
                  {r.siteName} · {r.clientName} · {r.kindLabel}
                </span>
              </div>
              <span
                className={cn(
                  'shrink-0 text-xs tabular-nums',
                  r.followUpDue === null
                    ? 'text-muted-foreground'
                    : r.overdue
                      ? 'font-medium text-red-600 dark:text-red-400'
                      : 'font-medium text-amber-600 dark:text-amber-400'
                )}
              >
                {r.followUpDue ? fmtDate(r.followUpDue) : 'no due date'}
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 6. Retention due ─────────────────────────────────────────────────────────

export type RetentionDueRow = {
  projectId: string
  projectLabel: string
  type: 'PC release' | 'Final release'
  amount: number
  date: string
}

export function RetentionDueCard({ data }: { data: RetentionDueRow[] | null }) {
  return (
    <DashboardCard title="Retention due" href="/projects">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>No releases due in the next 60 days.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((r) => (
            <div
              key={`${r.projectId}:${r.type}`}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <div className="flex min-w-0 flex-col">
                <Link
                  href={`/projects/${r.projectId}`}
                  className="truncate hover:underline"
                >
                  {r.projectLabel}
                </Link>
                <span className="text-xs text-muted-foreground">{r.type}</span>
              </div>
              <span className="shrink-0 text-xs tabular-nums">
                {aud(r.amount)}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {fmtDate(r.date)}
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 7. Active work summary ───────────────────────────────────────────────────

export type ActiveProjectRow = {
  id: string
  number: string
  name: string
  pctClaimed: number
  spend: number
  budget: number
  health: 'green' | 'amber' | 'red'
}

export type JobCounts = {
  scheduled: number
  in_progress: number
  completed: number
}

export type ActiveWorkData = {
  projects: ActiveProjectRow[]
  jobCounts: JobCounts
}

const HEALTH_DOT: Record<ActiveProjectRow['health'], string> = {
  green: 'bg-green-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
}

const JOB_CHIPS: { status: keyof JobCounts; label: string; className: string }[] =
  [
    {
      status: 'scheduled',
      label: 'Scheduled',
      className:
        'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
    },
    {
      status: 'in_progress',
      label: 'In progress',
      className:
        'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    },
    {
      status: 'completed',
      label: 'Completed (uninvoiced)',
      className:
        'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300',
    },
  ]

export function ActiveWorkCard({ data }: { data: ActiveWorkData | null }) {
  return (
    <DashboardCard
      title="Active work"
      href="/projects"
      className="md:col-span-2 xl:col-span-3"
    >
      {data === null ? (
        <LoadError />
      ) : (
        <>
          {data.projects.length === 0 ? (
            <Muted>No active projects.</Muted>
          ) : (
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Project</TableHead>
                    <TableHead className="text-right">% claimed</TableHead>
                    <TableHead className="text-right">
                      Committed + actual
                    </TableHead>
                    <TableHead className="text-right">Budget</TableHead>
                    <TableHead className="text-center">Health</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.projects.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>
                        <Link
                          href={`/projects/${p.id}`}
                          className="hover:underline"
                        >
                          <span className="font-mono">{p.number}</span> —{' '}
                          {p.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {p.pctClaimed}%
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {aud(p.spend)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {aud(p.budget)}
                      </TableCell>
                      <TableCell className="text-center">
                        <span
                          className={cn(
                            'inline-block size-2.5 rounded-full',
                            HEALTH_DOT[p.health]
                          )}
                          title={`Spend is ${p.budget > 0 ? Math.round((p.spend / p.budget) * 100) : '—'}% of budget`}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-muted-foreground">Jobs:</span>
            {JOB_CHIPS.map((chip) => (
              <Link
                key={chip.status}
                href={`/jobs?status=${chip.status}`}
                className={cn(
                  'rounded-full px-2.5 py-0.5 text-xs font-medium hover:opacity-80',
                  chip.className
                )}
              >
                {chip.label} {data.jobCounts[chip.status]}
              </Link>
            ))}
          </div>
        </>
      )}
    </DashboardCard>
  )
}

// ─── 8. Today on site ─────────────────────────────────────────────────────────

export type TodayOnSiteGroup = {
  key: string
  targetLabel: string
  people: string[]
}

export function TodayOnSiteCard({
  data,
}: {
  data: TodayOnSiteGroup[] | null
}) {
  return (
    <DashboardCard title="Today on site" href="/schedule">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>No one on site today.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((g) => (
            <div key={g.key} className="flex flex-col gap-0.5 text-sm">
              <span className="truncate font-medium">{g.targetLabel}</span>
              <span className="text-xs text-muted-foreground">
                {g.people.join(', ')}
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 9. SWMS outstanding ──────────────────────────────────────────────────────

export type SwmsOutstandingRow = {
  id: string
  title: string
  parentLabel: string
  href: string
  signed: number
  total: number
}

export function SwmsOutstandingCard({
  data,
}: {
  data: SwmsOutstandingRow[] | null
}) {
  return (
    <DashboardCard title="SWMS outstanding" href="/projects">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>No outstanding signatures.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((s) => (
            <div
              key={s.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <div className="flex min-w-0 flex-col">
                <Link href={s.href} className="truncate hover:underline">
                  {s.title}
                </Link>
                <span className="truncate text-xs text-muted-foreground">
                  {s.parentLabel}
                </span>
              </div>
              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                {s.signed}/{s.total} signed
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 10. Hold points ──────────────────────────────────────────────────────────

export type HoldPointDueRow = {
  id: string
  projectId: string
  projectLabel: string
  title: string
  date: string
  status: string
  overdue: boolean
}

export function HoldPointsCard({ data }: { data: HoldPointDueRow[] | null }) {
  return (
    <DashboardCard title="Hold points" href="/projects">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>No hold points due in the next 7 days.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((hp) => (
            <div
              key={hp.id}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <div className="flex min-w-0 flex-col">
                <Link
                  href={`/projects/${hp.projectId}/programme`}
                  className="truncate hover:underline"
                >
                  {hp.title}
                </Link>
                <span className="truncate text-xs text-muted-foreground">
                  {hp.projectLabel}
                </span>
              </div>
              <span
                className={cn(
                  'shrink-0 text-xs tabular-nums',
                  hp.overdue
                    ? 'font-medium text-red-600 dark:text-red-400'
                    : 'text-muted-foreground'
                )}
              >
                {fmtDate(hp.date)}
              </span>
              <span className="shrink-0">
                <StatusBadge status={hp.status} />
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 12. Safety ──────────────────────────────────────────────────────────────

export type SafetyOverdueRow = {
  actionId: string
  incidentId: string
  incidentNumber: string
  description: string
  daysOverdue: number
}

export type SafetyData = {
  openCount: number
  investigatingCount: number
  highSeverityCount: number
  overdueActions: SafetyOverdueRow[]
}

export function SafetyCard({ data }: { data: SafetyData | null }) {
  return (
    <DashboardCard title="Safety" href="/whs/incidents">
      {data === null ? (
        <LoadError />
      ) : (
        <>
          <div className="flex items-center gap-4 text-sm">
            {data.openCount > 0 ? (
              <span className="font-medium text-red-600 dark:text-red-400">
                {data.openCount} open
              </span>
            ) : null}
            {data.investigatingCount > 0 ? (
              <span className="font-medium text-amber-600 dark:text-amber-400">
                {data.investigatingCount} investigating
              </span>
            ) : null}
            {data.highSeverityCount > 0 ? (
              <span className="font-medium text-red-600 dark:text-red-400">
                {data.highSeverityCount} high severity
              </span>
            ) : null}
            {data.openCount === 0 && data.investigatingCount === 0 ? (
              <Muted>No open incidents.</Muted>
            ) : null}
          </div>

          {data.overdueActions.length > 0 && (
            <>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                Overdue corrective actions
              </p>
              {data.overdueActions.slice(0, MAX_ROWS).map((a) => (
                <div
                  key={a.actionId}
                  className="flex items-start justify-between gap-2 text-sm"
                >
                  <div className="flex min-w-0 flex-col">
                    <Link
                      href={`/whs/incidents/${a.incidentId}`}
                      className="truncate hover:underline"
                    >
                      {a.description}
                    </Link>
                    <span className="truncate text-xs text-muted-foreground">
                      {a.incidentNumber}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-red-600 tabular-nums dark:text-red-400">
                    {a.daysOverdue}d overdue
                  </span>
                </div>
              ))}
              <MoreNote total={data.overdueActions.length} />
            </>
          )}
        </>
      )}
    </DashboardCard>
  )
}

// ─── 13. NCRs (nonconformances + CAPA) ────────────────────────────────────────

export type NcrOverdueCapaRow = {
  capaId: string
  ncrId: string
  ncrNumber: string
  description: string
  daysOverdue: number
}

export type NcrData = {
  openCount: number
  investigatingCount: number
  actionsCount: number
  overdueCapas: NcrOverdueCapaRow[]
}

export function NcrCard({ data }: { data: NcrData | null }) {
  return (
    <DashboardCard title="Corrective actions" href="/whs/ncr">
      {data === null ? (
        <LoadError />
      ) : (
        <>
          <div className="flex items-center gap-4 text-sm">
            {data.openCount > 0 ? (
              <span className="font-medium text-red-600 dark:text-red-400">
                {data.openCount} open
              </span>
            ) : null}
            {data.investigatingCount > 0 ? (
              <span className="font-medium text-amber-600 dark:text-amber-400">
                {data.investigatingCount} investigating
              </span>
            ) : null}
            {data.actionsCount > 0 ? (
              <span className="font-medium text-amber-600 dark:text-amber-400">
                {data.actionsCount} in actions
              </span>
            ) : null}
            {data.openCount === 0 &&
            data.investigatingCount === 0 &&
            data.actionsCount === 0 ? (
              <Muted>No open corrective actions.</Muted>
            ) : null}
          </div>

          {data.overdueCapas.length > 0 && (
            <>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                Overdue CAPA actions
              </p>
              {data.overdueCapas.slice(0, MAX_ROWS).map((c) => (
                <div
                  key={c.capaId}
                  className="flex items-start justify-between gap-2 text-sm"
                >
                  <div className="flex min-w-0 flex-col">
                    <Link
                      href={`/whs/ncr/${c.ncrId}`}
                      className="truncate hover:underline"
                    >
                      {c.description}
                    </Link>
                    <span className="truncate text-xs text-muted-foreground">
                      {c.ncrNumber}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-red-600 tabular-nums dark:text-red-400">
                    {c.daysOverdue}d overdue
                  </span>
                </div>
              ))}
              <MoreNote total={data.overdueCapas.length} />
            </>
          )}
        </>
      )}
    </DashboardCard>
  )
}

// ─── 11. Diaries missing ──────────────────────────────────────────────────────

export type DiaryMissingRow = {
  projectId: string
  projectLabel: string
  missingDate: string
}

export function DiariesMissingCard({
  data,
}: {
  data: DiaryMissingRow[] | null
}) {
  return (
    <DashboardCard title="Diaries missing" href="/projects">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>Nothing missing.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((d) => (
            <div
              key={d.projectId}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <Link
                href={`/projects/${d.projectId}/diary`}
                className="min-w-0 truncate hover:underline"
              >
                {d.projectLabel}
              </Link>
              <span className="shrink-0 text-xs font-medium text-amber-600 tabular-nums dark:text-amber-400">
                {fmtDate(d.missingDate)}
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 11b. Job records to file (SMS-02, 7 days after the last shift) ───────────

export type JobRecordsDueRow = {
  jobId: string
  jobNumber: string
  title: string
  /** Labels of the records still to file, in filing order. */
  missing: string[]
  /** Filing due date (last shift + 7 days) — today or earlier. */
  due: string
}

export function JobRecordsDueCard({
  data,
}: {
  data: JobRecordsDueRow[] | null
}) {
  return (
    <DashboardCard title="Job records to file" href="/jobs">
      {data === null ? (
        <LoadError />
      ) : data.length === 0 ? (
        <Muted>All job records filed.</Muted>
      ) : (
        <>
          {data.slice(0, MAX_ROWS).map((j) => (
            <div
              key={j.jobId}
              className="flex items-center justify-between gap-2 text-sm"
            >
              <div className="flex min-w-0 flex-col">
                <Link
                  href={`/jobs/${j.jobId}`}
                  className="truncate hover:underline"
                >
                  {j.jobNumber} — {j.title}
                </Link>
                <span className="truncate text-xs text-muted-foreground">
                  {`${j.missing.length} to file: ${j.missing.slice(0, 3).join(', ')}${j.missing.length > 3 ? ', …' : ''}`}
                </span>
              </div>
              <span className="shrink-0 text-xs font-medium text-red-600 tabular-nums dark:text-red-400">
                {fmtDate(j.due)}
              </span>
            </div>
          ))}
          <MoreNote total={data.length} />
        </>
      )}
    </DashboardCard>
  )
}

// ─── 14. System health (go-live hardening needs-attention rows) ───────────────

export type SystemHealthData = {
  /** 26-hour staleness rule (src/lib/backup.ts isBackupStale). */
  backupStale: boolean
  /** started_at of the latest successful backup run, if any. */
  lastBackupAt: string | null
  /** Unresolved app_errors in the last 7 days — null when not queried (office). */
  unresolvedErrors: number | null
  /** The latest access review, when its next_review_due has passed. */
  accessReviewOverdue: { number: string; due: string } | null
  /** Xero connection needing attention (null when connected/healthy or not configured). */
  xero: { label: string; detail: string } | null
}

export function SystemHealthCard({ data }: { data: SystemHealthData | null }) {
  const allClear =
    data !== null &&
    !data.backupStale &&
    (data.unresolvedErrors ?? 0) === 0 &&
    data.accessReviewOverdue === null &&
    data.xero === null

  return (
    <DashboardCard title="System health" href="/settings?tab=backup">
      {data === null ? (
        <LoadError />
      ) : allClear ? (
        <Muted>Backups, error capture and access reviews are in order.</Muted>
      ) : (
        <>
          {data.xero && (
            <div className="flex items-start justify-between gap-2 text-sm">
              <div className="flex min-w-0 flex-col">
                <Link href="/settings?tab=xero" className="truncate hover:underline">{data.xero.label}</Link>
                <span className="text-xs text-muted-foreground">{data.xero.detail}</span>
              </div>
              <span className="shrink-0 text-xs font-medium text-red-600 dark:text-red-400">Xero</span>
            </div>
          )}
          {data.backupStale && (
            <div className="flex items-start justify-between gap-2 text-sm">
              <div className="flex min-w-0 flex-col">
                <Link href="/settings?tab=backup" className="truncate hover:underline">
                  Daily backup stale
                </Link>
                <span className="text-xs text-muted-foreground">
                  No successful backup in the last 26 hours
                </span>
              </div>
              <span className="shrink-0 text-xs font-medium text-red-600 tabular-nums dark:text-red-400">
                {data.lastBackupAt ? fmtDate(data.lastBackupAt) : 'Never run'}
              </span>
            </div>
          )}
          {(data.unresolvedErrors ?? 0) > 0 && (
            <div className="flex items-start justify-between gap-2 text-sm">
              <div className="flex min-w-0 flex-col">
                <Link href="/settings?tab=errors" className="truncate hover:underline">
                  Unresolved app errors
                </Link>
                <span className="text-xs text-muted-foreground">
                  Captured in the last 7 days
                </span>
              </div>
              <span className="shrink-0 text-xs font-medium text-red-600 tabular-nums dark:text-red-400">
                {data.unresolvedErrors}
              </span>
            </div>
          )}
          {data.accessReviewOverdue && (
            <div className="flex items-start justify-between gap-2 text-sm">
              <div className="flex min-w-0 flex-col">
                <Link href="/settings?tab=security" className="truncate hover:underline">
                  Access review overdue
                </Link>
                <span className="text-xs text-muted-foreground">
                  {`${data.accessReviewOverdue.number} · next review was due`}
                </span>
              </div>
              <span className="shrink-0 text-xs font-medium text-red-600 tabular-nums dark:text-red-400">
                {fmtDate(data.accessReviewOverdue.due)}
              </span>
            </div>
          )}
        </>
      )}
    </DashboardCard>
  )
}

// ─── 15. Client portal activity (CP2b — messages / requests / decisions) ─────

export type PortalUnreadThreadRow = {
  clientId: string
  siteId: string
  clientName: string
  siteName: string
  count: number
}

export type PortalNewRequestRow = {
  id: string
  number: string
  title: string
  urgency: string
  clientName: string
  createdAt: string
}

export type PortalDecisionRow = {
  id: string
  kind: 'quote' | 'variation'
  action: 'accepted' | 'declined'
  label: string
  href: string
  signerName: string
  reason: string | null
  signedAt: string
}

export type PortalFeedbackLiteRow = {
  id: string
  rating: number
  clientId: string
  clientName: string
  work: string
  createdAt: string
}

export type PortalActivityData = {
  unreadThreads: PortalUnreadThreadRow[]
  newRequests: PortalNewRequestRow[]
  decisions: PortalDecisionRow[]
  recentFeedback: PortalFeedbackLiteRow[]
  /** Client-filed compliance documents awaiting office review. */
  pendingUploads: number
}

export function PortalActivityCard({ data }: { data: PortalActivityData | null }) {
  const empty =
    data !== null &&
    data.unreadThreads.length === 0 &&
    data.newRequests.length === 0 &&
    data.decisions.length === 0 &&
    data.recentFeedback.length === 0 &&
    data.pendingUploads === 0

  return (
    <DashboardCard title="Client portal" href="/clients/requests">
      {data === null ? (
        <LoadError />
      ) : empty ? (
        <Muted>No portal activity needing attention.</Muted>
      ) : (
        <>
          {data.pendingUploads > 0 && (
            <p className="text-sm font-medium text-amber-700 dark:text-amber-300">
              {data.pendingUploads} client{' '}
              {data.pendingUploads === 1 ? 'document' : 'documents'} awaiting
              review
            </p>
          )}
          {data.unreadThreads.length > 0 && (
            <>
              <p className="text-xs font-medium text-muted-foreground">
                Unread client messages (
                {data.unreadThreads.reduce((s, t) => s + t.count, 0)})
              </p>
              {data.unreadThreads.slice(0, MAX_ROWS).map((t) => (
                <div
                  key={`${t.clientId}-${t.siteId}`}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <Link
                    href={`/clients/${t.clientId}/sites/${t.siteId}`}
                    className="min-w-0 truncate hover:underline"
                  >
                    {t.clientName} — {t.siteName}
                  </Link>
                  <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700 tabular-nums dark:bg-blue-950 dark:text-blue-300">
                    {t.count}
                  </span>
                </div>
              ))}
              <MoreNote total={data.unreadThreads.length} />
            </>
          )}

          {data.newRequests.length > 0 && (
            <>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                New work requests
              </p>
              {data.newRequests.slice(0, MAX_ROWS).map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <Link
                    href="/clients/requests"
                    className="min-w-0 truncate hover:underline"
                  >
                    {r.number} — {r.title}
                  </Link>
                  <span
                    className={cn(
                      'shrink-0 text-xs tabular-nums',
                      r.urgency === 'urgent' || r.urgency === 'high'
                        ? 'font-semibold text-red-600 dark:text-red-400'
                        : 'text-muted-foreground'
                    )}
                  >
                    {r.urgency === 'urgent' || r.urgency === 'high'
                      ? r.urgency
                      : fmtDate(r.createdAt)}
                  </span>
                </div>
              ))}
              <MoreNote total={data.newRequests.length} />
            </>
          )}

          {data.decisions.length > 0 && (
            <>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                Signed via portal (last 14 days)
              </p>
              {data.decisions.slice(0, MAX_ROWS).map((d) => (
                <div key={d.id} className="flex flex-col gap-0.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <Link href={d.href} className="min-w-0 truncate hover:underline">
                      {d.label}
                    </Link>
                    <span
                      className={cn(
                        'shrink-0 text-xs font-medium',
                        d.action === 'accepted'
                          ? 'text-green-700 dark:text-green-400'
                          : 'text-red-600 dark:text-red-400'
                      )}
                    >
                      {d.action === 'accepted' ? 'Accepted' : 'Declined'} ·{' '}
                      {fmtDate(d.signedAt)}
                    </span>
                  </div>
                  <span className="truncate text-xs text-muted-foreground">
                    {d.signerName}
                    {d.reason ? ` — “${d.reason}”` : ''}
                  </span>
                </div>
              ))}
              <MoreNote total={data.decisions.length} />
            </>
          )}

          {data.recentFeedback.length > 0 && (
            <>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                Client feedback (last 14 days)
              </p>
              {data.recentFeedback.slice(0, MAX_ROWS).map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <Link
                    href={`/clients/${f.clientId}`}
                    className="min-w-0 truncate hover:underline"
                  >
                    {f.clientName} — {f.work}
                  </Link>
                  <span className="shrink-0 text-xs tabular-nums">
                    <span className="text-amber-500">{'★'.repeat(f.rating)}</span>
                    <span className="text-muted-foreground/40">
                      {'★'.repeat(5 - f.rating)}
                    </span>
                  </span>
                </div>
              ))}
              <MoreNote total={data.recentFeedback.length} />
            </>
          )}
        </>
      )}
    </DashboardCard>
  )
}

// ─── 16. Environment (facility/permit expiries + permit allowance usage) ─────

export type EnvExpiryRow = {
  id: string
  label: string
  detail: string
  href: string
  expiry: string
  expired: boolean
}

export type EnvPermitUsageRow = {
  id: string
  projectId: string
  reference: string
  projectLabel: string
  pctUsed: number
  level: 'warn' | 'over'
}

export type EnvironmentData = {
  expiries: EnvExpiryRow[]
  permitUsage: EnvPermitUsageRow[]
}

export function EnvironmentCard({ data }: { data: EnvironmentData | null }) {
  const empty =
    data !== null && data.expiries.length === 0 && data.permitUsage.length === 0

  return (
    <DashboardCard title="Environment" href="/whs/env">
      {data === null ? (
        <LoadError />
      ) : empty ? (
        <Muted>No facility, permit or allowance warnings.</Muted>
      ) : (
        <>
          {data.permitUsage.length > 0 && (
            <>
              <p className="text-xs font-medium text-muted-foreground">
                Permit allowances
              </p>
              {data.permitUsage.slice(0, MAX_ROWS).map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <div className="flex min-w-0 flex-col">
                    <Link
                      href={`/projects/${p.projectId}/env`}
                      className="truncate hover:underline"
                    >
                      {p.reference}
                    </Link>
                    <span className="truncate text-xs text-muted-foreground">
                      {p.projectLabel}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 text-xs font-medium tabular-nums',
                      p.level === 'over'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-600 dark:text-amber-400'
                    )}
                  >
                    {p.pctUsed}% used
                  </span>
                </div>
              ))}
              <MoreNote total={data.permitUsage.length} />
            </>
          )}

          {data.expiries.length > 0 && (
            <>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                Licences / permits expiring
              </p>
              {data.expiries.slice(0, MAX_ROWS).map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <div className="flex min-w-0 flex-col">
                    <Link href={e.href} className="truncate hover:underline">
                      {e.label}
                    </Link>
                    <span className="truncate text-xs text-muted-foreground">
                      {e.detail}
                    </span>
                  </div>
                  <span
                    className={cn(
                      'shrink-0 text-xs tabular-nums',
                      e.expired
                        ? 'font-medium text-red-600 dark:text-red-400'
                        : 'font-medium text-amber-600 dark:text-amber-400'
                    )}
                  >
                    {fmtDate(e.expiry)}
                  </span>
                </div>
              ))}
              <MoreNote total={data.expiries.length} />
            </>
          )}
        </>
      )}
    </DashboardCard>
  )
}

// ─── Quality (ITP / lots) ─────────────────────────────────────────────────────

export type QualityLotRow = {
  id: string
  projectId: string
  number: string
  description: string
  projectLabel: string
}

export type QualityHoldPointRow = {
  id: string
  projectId: string
  lotId: string
  title: string
  projectLabel: string
  date: string
}

export type QualityData = {
  nonconformingLots: QualityLotRow[]
  openHoldPoints: QualityHoldPointRow[]
}

export function QualityCard({ data }: { data: QualityData | null }) {
  return (
    <DashboardCard title="Quality (ITP / lots)" href="/projects">
      {data === null ? (
        <LoadError />
      ) : data.nonconformingLots.length === 0 &&
        data.openHoldPoints.length === 0 ? (
        <Muted>No nonconforming lots or unreleased quality hold points.</Muted>
      ) : (
        <>
          {data.nonconformingLots.length > 0 && (
            <>
              <p className="text-xs font-medium text-muted-foreground">
                Nonconforming lots
              </p>
              {data.nonconformingLots.slice(0, MAX_ROWS).map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <div className="flex min-w-0 flex-col">
                    <Link
                      href={`/projects/${l.projectId}/quality/lots/${l.id}`}
                      className="truncate hover:underline"
                    >
                      {l.number} — {l.description}
                    </Link>
                    <span className="truncate text-xs text-muted-foreground">
                      {l.projectLabel}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs font-medium text-red-600 dark:text-red-400">
                    Nonconforming
                  </span>
                </div>
              ))}
              <MoreNote total={data.nonconformingLots.length} />
            </>
          )}

          {data.openHoldPoints.length > 0 && (
            <>
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                Unreleased quality hold points
              </p>
              {data.openHoldPoints.slice(0, MAX_ROWS).map((hp) => (
                <div
                  key={hp.id}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <div className="flex min-w-0 flex-col">
                    <Link
                      href={`/projects/${hp.projectId}/quality/lots/${hp.lotId}`}
                      className="truncate hover:underline"
                    >
                      {hp.title}
                    </Link>
                    <span className="truncate text-xs text-muted-foreground">
                      {hp.projectLabel}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                    {fmtDate(hp.date)}
                  </span>
                </div>
              ))}
              <MoreNote total={data.openHoldPoints.length} />
            </>
          )}
        </>
      )}
    </DashboardCard>
  )
}
