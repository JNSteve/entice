'use client'

import React, { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { CopyIcon, LinkIcon, MailIcon, PlusIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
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
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { fmtDate } from '@/lib/format'
import {
  clientLinkState,
  portalInviteMessage,
  type ClientLinkState,
} from '@/lib/portal'
import {
  createClientLink,
  revokeClientLink,
  sendClientLinkInvite,
  setClientLinkFinancials,
  setClientLinkNotifications,
  setClientLinkSites,
} from '@/lib/client-links'
import { clientPortalUrl } from '@/lib/client-portal-url'
import {
  chosenSiteIds,
  NO_SITE_CHOICE,
  SiteChoice,
  type SiteChoiceValue,
  type SiteOption,
} from './site-choice'

export interface ClientLinkRow {
  id: string
  token: string
  label: string | null
  created_at: string
  expires_at: string | null
  revoked_at: string | null
  show_financials: boolean
  notifications_enabled: boolean
  scope: string
  /** Register links only: the one site the poster is for. */
  site_id: string | null
  /** Null = all of the client's sites. */
  site_ids: string[] | null
}

export interface ClientContactOption {
  id: string
  name: string
  email: string | null
}

function copyUrl(url: string) {
  navigator.clipboard
    .writeText(url)
    .then(() => toast.success('Portal link copied'))
    .catch(() => toast.error('Could not copy — copy it manually'))
}

const STATE_BADGE: Record<ClientLinkState, { label: string; className: string }> = {
  active: {
    label: 'Active',
    className:
      'bg-green-50 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-300',
  },
  revoked: {
    label: 'Revoked',
    className:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950 dark:text-red-300',
  },
  expired: {
    label: 'Expired',
    className:
      'bg-gray-100 text-gray-500 border-gray-200 dark:bg-gray-800 dark:text-gray-400',
  },
}

/**
 * Invite step: pick a contact with an email, add an optional note, send the
 * branded invite through the email engine (skip-logged until sending is
 * configured) — or copy a paste-ready message for office's own email/SMS.
 */
function InvitePanel({
  linkId,
  clientId,
  clientName,
  companyName,
  url,
  contacts,
  onDone,
}: {
  linkId: string
  clientId: string
  clientName: string
  companyName: string
  url: string
  contacts: ClientContactOption[]
  onDone?: () => void
}) {
  const [pending, startTransition] = useTransition()
  const withEmail = contacts.filter((c) => c.email && c.email.trim() !== '')
  const [contactId, setContactId] = useState(withEmail[0]?.id ?? '')
  const [note, setNote] = useState('')

  function copyMessage() {
    navigator.clipboard
      .writeText(portalInviteMessage(companyName, clientName, url))
      .then(() => toast.success('Invite message copied'))
      .catch(() => toast.error('Could not copy — copy it manually'))
  }

  function send(e: React.FormEvent) {
    e.preventDefault()
    startTransition(async () => {
      const result = await sendClientLinkInvite({
        link_id: linkId,
        client_id: clientId,
        contact_id: contactId,
        note: note || null,
      })
      if ('error' in result) {
        toast.error(result.error)
        return
      }
      if (result.status === 'sent') toast.success(`Invite emailed to ${result.to}`)
      else if (result.status === 'skipped')
        toast.warning(
          "Invite logged but not sent — email sending isn't configured yet (Settings → Email). Copy the invite message instead."
        )
      else toast.error('The email provider rejected the invite — see Settings → Email')
      onDone?.()
    })
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="invite-contact">Send to</Label>
        {withEmail.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No contacts with an email address — add one under Contacts, or copy the
            message.
          </p>
        ) : (
          <select
            id="invite-contact"
            value={contactId}
            onChange={(e) => setContactId(e.target.value)}
            className="h-9 rounded-md border bg-background px-2 text-base md:text-sm"
          >
            {withEmail.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} — {c.email}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="invite-note">Personal note (optional)</Label>
        <Textarea
          id="invite-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={1000}
          rows={3}
          placeholder="Hi Sam, here's the portal we talked about — your quote is ready to sign."
        />
      </div>
      <DialogFooter className="gap-2">
        <Button type="button" variant="outline" onClick={copyMessage}>
          <CopyIcon />
          Copy invite message
        </Button>
        <Button type="submit" disabled={pending || withEmail.length === 0}>
          <MailIcon />
          {pending ? 'Sending…' : 'Send invite'}
        </Button>
      </DialogFooter>
    </form>
  )
}

function sitesLabel(link: ClientLinkRow, sites: SiteOption[]): string {
  const ids = link.scope === 'register' ? [link.site_id] : link.site_ids
  if (!ids) return 'All sites'
  const names = sites.filter((s) => ids.includes(s.id)).map((s) => s.name)
  return names.length > 0 ? names.join(', ') : 'No current sites'
}

/** Change which sites an issued link shows, without sending a new address. */
function EditSitesForm({
  link,
  clientId,
  sites,
  onDone,
}: {
  link: ClientLinkRow
  clientId: string
  sites: SiteOption[]
  onDone: () => void
}) {
  const [pending, startTransition] = useTransition()
  const [choice, setChoice] = useState<SiteChoiceValue>({
    mode: link.site_ids ? 'some' : 'all',
    // Drop sites that have since been deleted or moved to another client.
    siteIds: (link.site_ids ?? []).filter((id) => sites.some((s) => s.id === id)),
  })
  const siteIds = chosenSiteIds(choice)

  function save(e: React.FormEvent) {
    e.preventDefault()
    if (siteIds === undefined) return
    startTransition(async () => {
      const result = await setClientLinkSites(link.id, clientId, siteIds)
      if (result.error) {
        toast.error(result.error)
        return
      }
      toast.success('Sites updated on this link')
      onDone()
    })
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <SiteChoice sites={sites} value={choice} onChange={setChoice} />
      <DialogFooter>
        <Button type="submit" disabled={pending || siteIds === undefined}>
          {pending ? 'Saving…' : 'Save sites'}
        </Button>
      </DialogFooter>
    </form>
  )
}

function IssueLinkDialog({
  clientId,
  clientName,
  companyName,
  contacts,
  sites,
  defaultLabel,
}: {
  clientId: string
  clientName: string
  companyName: string
  contacts: ClientContactOption[]
  sites: SiteOption[]
  defaultLabel: string
}) {
  const [open, setOpen] = useState(false)
  const [pending, startTransition] = useTransition()
  const [label, setLabel] = useState(defaultLabel)
  const [expiresDays, setExpiresDays] = useState('')
  const [choice, setChoice] = useState<SiteChoiceValue>(NO_SITE_CHOICE)
  // With one site (or none) there is nothing to choose between.
  const siteIds = sites.length > 1 ? chosenSiteIds(choice) : null
  const [issued, setIssued] = useState<{ id: string; url: string } | null>(null)

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (siteIds === undefined) return
    startTransition(async () => {
      const result = await createClientLink({
        client_id: clientId,
        label,
        expiresDays: expiresDays === '' ? null : Number(expiresDays),
        site_ids: siteIds,
      })
      if ('error' in result && result.error) {
        toast.error(result.error)
        return
      }
      if ('url' in result) {
        setIssued({ id: result.id, url: result.url })
        copyUrl(result.url)
      }
    })
  }

  function close() {
    setOpen(false)
    setIssued(null)
    setLabel(defaultLabel)
    setExpiresDays('')
    setChoice(NO_SITE_CHOICE)
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <PlusIcon />
        Issue portal link
      </Button>
      <Dialog open={open} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{issued ? 'Send the invite' : 'Issue portal link'}</DialogTitle>
          </DialogHeader>
          {issued ? (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-muted-foreground">
                Link issued and copied. Anyone with this URL can view the
                quotes, works, photos and property records for{' '}
                {siteIds
                  ? sites
                      .filter((s) => siteIds.includes(s.id))
                      .map((s) => s.name)
                      .join(', ')
                  : 'all of this client’s sites'}{' '}
                — treat it like a password.
              </p>
              <div className="flex items-center gap-2">
                <Input readOnly value={issued.url} className="font-mono text-xs" />
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  onClick={() => copyUrl(issued.url)}
                  aria-label="Copy portal link"
                >
                  <CopyIcon />
                </Button>
              </div>
              <InvitePanel
                linkId={issued.id}
                clientId={clientId}
                clientName={clientName}
                companyName={companyName}
                url={issued.url}
                contacts={contacts}
                onDone={close}
              />
              <div className="flex justify-end">
                <Button type="button" variant="ghost" onClick={close}>
                  Done
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cl-label">Label</Label>
                <Input
                  id="cl-label"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Facilities team"
                  required
                />
              </div>
              {sites.length > 1 && (
                <SiteChoice sites={sites} value={choice} onChange={setChoice} />
              )}
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="cl-expiry">Expires after (days, optional)</Label>
                <Input
                  id="cl-expiry"
                  type="number"
                  min={1}
                  max={3650}
                  value={expiresDays}
                  onChange={(e) => setExpiresDays(e.target.value)}
                  placeholder="Never"
                  className="max-w-32"
                />
              </div>
              <DialogFooter>
                <Button type="submit" disabled={pending || siteIds === undefined}>
                  {pending ? 'Issuing…' : 'Issue link'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

export function PortalLinks({
  clientId,
  clientName,
  companyName,
  contacts,
  sites,
  links,
  canManage,
  unreadMessages = 0,
}: {
  clientId: string
  clientName: string
  /** Settings company name — used in the invite email and message. */
  companyName: string
  /** Client contacts (the invite picks one with an email). */
  contacts: ClientContactOption[]
  /** The client's sites, for choosing what each link shows. */
  sites: SiteOption[]
  links: ClientLinkRow[]
  canManage: boolean
  /** Unread client portal messages across this client's properties. */
  unreadMessages?: number
}) {
  const [pending, startTransition] = useTransition()
  const [revokingId, setRevokingId] = useState<string | null>(null)
  const [inviteLink, setInviteLink] = useState<ClientLinkRow | null>(null)
  const [sitesLink, setSitesLink] = useState<ClientLinkRow | null>(null)

  function handleRevoke(link: ClientLinkRow) {
    if (
      !confirm(
        `Revoke "${link.label ?? 'this link'}"? The client will lose portal access on this URL immediately.`
      )
    )
      return
    setRevokingId(link.id)
    startTransition(async () => {
      const result = await revokeClientLink(link.id, clientId)
      setRevokingId(null)
      if (result.error) toast.error(result.error)
      else toast.success('Link revoked')
    })
  }

  function handleFinancialsToggle(link: ClientLinkRow, show: boolean) {
    startTransition(async () => {
      const result = await setClientLinkFinancials(link.id, clientId, show)
      if (result.error) toast.error(result.error)
      else {
        toast.success(
          show
            ? 'Billing history is now visible on this link'
            : 'Billing history hidden on this link'
        )
      }
    })
  }

  function handleNotificationsToggle(link: ClientLinkRow, enabled: boolean) {
    startTransition(async () => {
      const result = await setClientLinkNotifications(link.id, clientId, enabled)
      if (result.error) toast.error(result.error)
      else {
        toast.success(
          enabled
            ? 'Daily compliance digest enabled on this link'
            : 'Daily compliance digest turned off on this link'
        )
      }
    })
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <LinkIcon className="size-4 text-muted-foreground" />
          Client portal
          {unreadMessages > 0 && (
            <Badge className="border-blue-200 bg-blue-50 text-blue-700" variant="outline">
              {unreadMessages} unread message{unreadMessages === 1 ? '' : 's'}
            </Badge>
          )}
        </h2>
        {canManage && (
          <IssueLinkDialog
            clientId={clientId}
            clientName={clientName}
            companyName={companyName}
            contacts={contacts}
            sites={sites}
            defaultLabel={clientName}
          />
        )}
      </div>

      {links.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No portal links issued. A portal link gives this client a no-login
          window onto their quotes, works, photos, close-out packs and property
          records — nothing shows until you share it.
        </p>
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Label</TableHead>
                <TableHead>Sites</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Issued</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Billing</TableHead>
                <TableHead>Digest</TableHead>
                <TableHead className="w-40" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {links.map((link) => {
                const state = clientLinkState(link)
                const badge = STATE_BADGE[state]
                return (
                  <TableRow key={link.id}>
                    <TableCell className="font-medium">{link.label ?? '—'}</TableCell>
                    <TableCell>
                      <div className="flex max-w-56 flex-col items-start gap-0.5 whitespace-normal">
                        <span className="text-muted-foreground">{sitesLabel(link, sites)}</span>
                        {canManage &&
                          state === 'active' &&
                          link.scope !== 'register' &&
                          (sites.length > 1 || link.site_ids) && (
                            <Button
                              type="button"
                              variant="link"
                              size="sm"
                              className="h-auto p-0 text-xs"
                              onClick={() => setSitesLink(link)}
                              aria-label={`Change sites on ${link.label ?? 'this link'}`}
                            >
                              Change
                            </Button>
                          )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={badge.className}>
                        {badge.label}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {fmtDate(link.created_at)}
                    </TableCell>
                    <TableCell className="text-muted-foreground tabular-nums">
                      {link.expires_at ? fmtDate(link.expires_at) : 'Never'}
                    </TableCell>
                    <TableCell>
                      {/* Billing tab gate — issued invoices/claims per property */}
                      <label className="flex w-fit cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                        <Checkbox
                          checked={link.show_financials}
                          disabled={!canManage || pending || state !== 'active'}
                          onCheckedChange={(checked) =>
                            handleFinancialsToggle(link, checked === true)
                          }
                          aria-label={`Show billing history on ${link.label ?? 'this link'}`}
                        />
                        {link.show_financials ? 'Visible' : 'Hidden'}
                      </label>
                    </TableCell>
                    <TableCell>
                      {/* Daily compliance digest gate (CP3 notifications) */}
                      <label className="flex w-fit cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                        <Checkbox
                          checked={link.notifications_enabled}
                          disabled={!canManage || pending || state !== 'active'}
                          onCheckedChange={(checked) =>
                            handleNotificationsToggle(link, checked === true)
                          }
                          aria-label={`Send the daily compliance digest on ${link.label ?? 'this link'}`}
                        />
                        {link.notifications_enabled ? 'On' : 'Off'}
                      </label>
                    </TableCell>
                    <TableCell>
                      {state === 'active' && (
                        <div className="flex items-center justify-end gap-1">
                          {canManage && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              onClick={() => setInviteLink(link)}
                              aria-label={`Send invite for ${link.label ?? 'this link'}`}
                            >
                              <MailIcon />
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => copyUrl(clientPortalUrl(link.token))}
                            aria-label={`Copy portal link ${link.label ?? ''}`}
                          >
                            <CopyIcon />
                          </Button>
                          {canManage && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="text-destructive"
                              disabled={pending && revokingId === link.id}
                              onClick={() => handleRevoke(link)}
                            >
                              Revoke
                            </Button>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <Dialog open={!!inviteLink} onOpenChange={(o) => !o && setInviteLink(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Send portal invite</DialogTitle>
          </DialogHeader>
          {inviteLink && (
            <InvitePanel
              linkId={inviteLink.id}
              clientId={clientId}
              clientName={clientName}
              companyName={companyName}
              url={clientPortalUrl(inviteLink.token)}
              contacts={contacts}
              onDone={() => setInviteLink(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!sitesLink} onOpenChange={(o) => !o && setSitesLink(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Change sites</DialogTitle>
          </DialogHeader>
          {sitesLink && (
            <EditSitesForm
              link={sitesLink}
              clientId={clientId}
              sites={sites}
              onDone={() => setSitesLink(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  )
}
