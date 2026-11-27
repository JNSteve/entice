'use client'

import React, { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { FileTextIcon, InboxIcon, MailIcon, PhoneIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { EmptyState } from '@/components/EmptyState'
import { fmtDate } from '@/lib/format'
import { CLIENT_TYPES, type ClientType } from '@/lib/zod'
import {
  canQuoteEnquiry,
  ENQUIRY_SERVICE_LABELS,
  ENQUIRY_STATUS_LABELS,
  ENQUIRY_STATUSES,
  ENQUIRY_TRANSITIONS,
  enquiryActionLabel,
  enquiryQuoteTitle,
  type EnquiryService,
  type EnquiryStatus,
} from '@/lib/enquiries'
import {
  createQuoteFromEnquiry,
  setEnquiryNote,
  setEnquiryStatus,
} from './actions'

export interface EnquiryRow {
  id: string
  number: string
  name: string
  company: string | null
  phone: string | null
  email: string | null
  service: string
  location: string | null
  message: string
  status: string
  office_note: string | null
  quote_id: string | null
  quote_number: string | null
  created_at: string
}

type ClientOption = { id: string; name: string }
type Filter = 'open' | 'all' | EnquiryStatus

const STATUS_BADGE: Record<string, string> = {
  new: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300',
  contacted: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300',
  quoted: 'bg-green-50 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-300',
  closed: 'bg-gray-100 text-gray-600 border-gray-200 dark:bg-gray-800 dark:text-gray-300',
  spam: 'bg-gray-50 text-gray-400 border-gray-200 dark:bg-gray-900 dark:text-gray-500',
}

const SELECT_CLASS =
  'h-9 w-full rounded-lg border border-input bg-transparent px-2 text-base md:text-sm'

function EnquiryStatusBadge({ status }: { status: string }) {
  return (
    <Badge
      variant="outline"
      className={`border font-medium ${STATUS_BADGE[status] ?? STATUS_BADGE.closed}`}
    >
      {ENQUIRY_STATUS_LABELS[status as EnquiryStatus] ?? status}
    </Badge>
  )
}

function serviceLabel(service: string): string {
  return ENQUIRY_SERVICE_LABELS[service as EnquiryService] ?? service
}

function clientTypeLabel(type: string): string {
  const spaced = type.replace(/_/g, ' ')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1)
}

function matchesFilter(e: EnquiryRow, filter: Filter): boolean {
  if (filter === 'open') return e.status !== 'spam' && e.status !== 'closed'
  if (filter === 'all') return e.status !== 'spam'
  return e.status === filter
}

export function EnquiriesRegister({
  enquiries,
  clients,
}: {
  enquiries: EnquiryRow[]
  clients: ClientOption[]
}) {
  const router = useRouter()
  const [filter, setFilter] = useState<Filter>('open')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  // Create-quote dialog.
  const [quoteOpen, setQuoteOpen] = useState(false)
  const [quoteTitle, setQuoteTitle] = useState('')
  const [quoteMode, setQuoteMode] = useState<'existing' | 'new'>('existing')
  const [quoteClientId, setQuoteClientId] = useState('')
  const [quoteClientName, setQuoteClientName] = useState('')
  const [quoteClientType, setQuoteClientType] = useState<ClientType>('private')

  const selected = enquiries.find((e) => e.id === selectedId) ?? null
  const filtered = enquiries.filter((e) => matchesFilter(e, filter))

  const countByStatus = enquiries.reduce<Record<string, number>>((acc, e) => {
    acc[e.status] = (acc[e.status] ?? 0) + 1
    return acc
  }, {})
  const openCount = enquiries.filter((e) => matchesFilter(e, 'open')).length
  const allCount = enquiries.filter((e) => matchesFilter(e, 'all')).length

  function handleTransition(enquiry: EnquiryRow, status: EnquiryStatus) {
    if (
      status === 'spam' &&
      !confirm(`Mark ${enquiry.number} as spam? It will be hidden from the list.`)
    ) {
      return
    }
    startTransition(async () => {
      const result = await setEnquiryStatus(enquiry.id, { status })
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success(`${enquiry.number} moved to ${ENQUIRY_STATUS_LABELS[status]}`)
      router.refresh()
    })
  }

  function handleSaveNote(enquiry: EnquiryRow, note: string) {
    startTransition(async () => {
      const result = await setEnquiryNote(enquiry.id, { office_note: note })
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success('Note saved')
      router.refresh()
    })
  }

  function openQuoteDialog(enquiry: EnquiryRow) {
    setQuoteTitle(
      enquiryQuoteTitle({
        service: enquiry.service,
        location: enquiry.location,
        name: enquiry.name,
      })
    )
    setQuoteMode(clients.length === 0 ? 'new' : 'existing')
    setQuoteClientId('')
    setQuoteClientName(enquiry.company ?? enquiry.name)
    setQuoteClientType('private')
    setQuoteOpen(true)
  }

  function handleCreateQuote(enquiry: EnquiryRow) {
    const payload =
      quoteMode === 'existing'
        ? { mode: 'existing' as const, title: quoteTitle, client_id: quoteClientId }
        : {
            mode: 'new' as const,
            title: quoteTitle,
            client_name: quoteClientName,
            client_type: quoteClientType,
          }
    startTransition(async () => {
      const result = await createQuoteFromEnquiry(enquiry.id, payload)
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success('Quote created')
      if (result.quoteId) router.push(`/quotes/${result.quoteId}`)
    })
  }

  const chips: { key: Filter; label: string; count: number }[] = [
    { key: 'open', label: 'Open', count: openCount },
    { key: 'all', label: 'All', count: allCount },
    ...ENQUIRY_STATUSES.map((s) => ({
      key: s,
      label: ENQUIRY_STATUS_LABELS[s],
      count: countByStatus[s] ?? 0,
    })),
  ]

  return (
    <div className="flex flex-col gap-4">
      {/* Status filter */}
      <div className="flex flex-wrap items-center gap-1.5">
        {chips.map((c) => (
          <Button
            key={c.key}
            variant={filter === c.key ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter(c.key)}
          >
            {`${c.label} (${c.count})`}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<InboxIcon className="size-8" />}
          title="No enquiries here"
          description="Enquiries sent through the website's contact form appear in this list."
        />
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Number</TableHead>
                <TableHead>Received</TableHead>
                <TableHead>From</TableHead>
                <TableHead>Service</TableHead>
                <TableHead>Site</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((e) => (
                <TableRow
                  key={e.id}
                  className="cursor-pointer"
                  onClick={() => setSelectedId(e.id)}
                >
                  <TableCell className="font-medium">{e.number}</TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {fmtDate(e.created_at)}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span>{e.name}</span>
                      {e.company && (
                        <span className="text-xs text-muted-foreground">{e.company}</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {serviceLabel(e.service)}
                  </TableCell>
                  <TableCell className="max-w-56 truncate text-muted-foreground">
                    {e.location ?? 'Not given'}
                  </TableCell>
                  <TableCell>
                    <EnquiryStatusBadge status={e.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Detail drawer */}
      <Dialog open={selected !== null} onOpenChange={(o) => !o && setSelectedId(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {selected && (
            <EnquiryDetail
              key={selected.id}
              enquiry={selected}
              pending={pending}
              onTransition={(s) => handleTransition(selected, s)}
              onSaveNote={(note) => handleSaveNote(selected, note)}
              onCreateQuote={() => openQuoteDialog(selected)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Create-quote dialog */}
      <Dialog open={quoteOpen && selected !== null} onOpenChange={setQuoteOpen}>
        <DialogContent className="sm:max-w-md">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{`Create quote from ${selected.number}`}</DialogTitle>
              </DialogHeader>

              <form
                className="flex flex-col gap-4"
                onSubmit={(ev) => {
                  ev.preventDefault()
                  handleCreateQuote(selected)
                }}
              >
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="enquiry-quote-title">Quote title</Label>
                  <Input
                    id="enquiry-quote-title"
                    value={quoteTitle}
                    onChange={(ev) => setQuoteTitle(ev.target.value)}
                    required
                  />
                </div>

                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={quoteMode === 'existing' ? 'default' : 'outline'}
                    disabled={pending || clients.length === 0}
                    onClick={() => setQuoteMode('existing')}
                  >
                    Existing client
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={quoteMode === 'new' ? 'default' : 'outline'}
                    disabled={pending}
                    onClick={() => setQuoteMode('new')}
                  >
                    New client
                  </Button>
                </div>

                {quoteMode === 'existing' ? (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="enquiry-quote-client">Client</Label>
                    <select
                      id="enquiry-quote-client"
                      className={SELECT_CLASS}
                      value={quoteClientId}
                      onChange={(ev) => setQuoteClientId(ev.target.value)}
                      required
                    >
                      <option value="" disabled>
                        Choose a client
                      </option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="enquiry-quote-client-name">Client name</Label>
                      <Input
                        id="enquiry-quote-client-name"
                        value={quoteClientName}
                        onChange={(ev) => setQuoteClientName(ev.target.value)}
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <Label htmlFor="enquiry-quote-client-type">Client type</Label>
                      <select
                        id="enquiry-quote-client-type"
                        className={SELECT_CLASS}
                        value={quoteClientType}
                        onChange={(ev) =>
                          setQuoteClientType(ev.target.value as ClientType)
                        }
                      >
                        {CLIENT_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {clientTypeLabel(t)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {`A contact is added from the enquiry: ${[
                        selected.name,
                        selected.phone,
                        selected.email,
                      ]
                        .filter(Boolean)
                        .join(', ')}`}
                    </p>
                  </div>
                )}

                <DialogFooter>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={pending}
                    onClick={() => setQuoteOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={pending}>
                    Create quote
                  </Button>
                </DialogFooter>
              </form>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** Drawer body. Keyed by enquiry id so the note field resets per enquiry. */
function EnquiryDetail({
  enquiry,
  pending,
  onTransition,
  onSaveNote,
  onCreateQuote,
}: {
  enquiry: EnquiryRow
  pending: boolean
  onTransition: (status: EnquiryStatus) => void
  onSaveNote: (note: string) => void
  onCreateQuote: () => void
}) {
  const [note, setNote] = useState(enquiry.office_note ?? '')
  const status = enquiry.status as EnquiryStatus
  const transitions = ENQUIRY_TRANSITIONS[status] ?? []

  return (
    <>
      <DialogHeader>
        <div className="flex flex-wrap items-center gap-2">
          <DialogTitle className="font-mono">{enquiry.number}</DialogTitle>
          <EnquiryStatusBadge status={enquiry.status} />
        </div>
      </DialogHeader>

      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          {`Received ${fmtDate(enquiry.created_at)}`}
        </p>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt className="text-muted-foreground">From</dt>
          <dd>
            {enquiry.company ? `${enquiry.name}, ${enquiry.company}` : enquiry.name}
          </dd>

          {enquiry.phone && (
            <>
              <dt className="text-muted-foreground">Phone</dt>
              <dd>
                <a
                  href={`tel:${enquiry.phone.replace(/\s/g, '')}`}
                  className="inline-flex items-center gap-1.5 text-primary hover:underline"
                >
                  <PhoneIcon className="size-3.5" />
                  {enquiry.phone}
                </a>
              </dd>
            </>
          )}

          {enquiry.email && (
            <>
              <dt className="text-muted-foreground">Email</dt>
              <dd className="min-w-0">
                <a
                  href={`mailto:${enquiry.email}`}
                  className="inline-flex items-center gap-1.5 break-all text-primary hover:underline"
                >
                  <MailIcon className="size-3.5 shrink-0" />
                  {enquiry.email}
                </a>
              </dd>
            </>
          )}

          <dt className="text-muted-foreground">Service</dt>
          <dd>{serviceLabel(enquiry.service)}</dd>

          <dt className="text-muted-foreground">Site</dt>
          <dd>{enquiry.location ?? 'Not given'}</dd>
        </dl>

        <p className="whitespace-pre-wrap rounded-lg border bg-muted/40 p-3 text-sm">
          {enquiry.message}
        </p>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="enquiry-office-note">Internal note</Label>
          <Textarea
            id="enquiry-office-note"
            value={note}
            onChange={(ev) => setNote(ev.target.value)}
            maxLength={2000}
            rows={3}
          />
          <div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pending}
              onClick={() => onSaveNote(note)}
            >
              Save
            </Button>
          </div>
        </div>

        {enquiry.quote_id && (
          <p className="flex items-center gap-2 text-sm">
            <FileTextIcon className="size-4 text-muted-foreground" />
            <Link
              href={`/quotes/${enquiry.quote_id}`}
              className="font-medium text-primary hover:underline"
            >
              {`Open quote ${enquiry.quote_number ?? ''}`.trim()}
            </Link>
          </p>
        )}
      </div>

      <DialogFooter className="flex-col gap-2 sm:flex-row">
        {canQuoteEnquiry(enquiry.status, enquiry.quote_id) && (
          <Button type="button" disabled={pending} onClick={onCreateQuote}>
            <FileTextIcon className="size-4" />
            Create quote
          </Button>
        )}
        {transitions.map((s) => (
          <Button
            key={s}
            type="button"
            variant={s === 'spam' ? 'destructive' : 'outline'}
            disabled={pending}
            onClick={() => onTransition(s)}
          >
            {enquiryActionLabel(status, s)}
          </Button>
        ))}
      </DialogFooter>
    </>
  )
}
