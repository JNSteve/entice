'use client'

import { useState, useSyncExternalStore, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { gmailDraft, MAX_FILE_BYTES, type Option } from '@/lib/subbies'
import { assignSubbie, linkWorker, manageLink, reviewBatch, sendInvite } from '@/app/(office)/vendors/subbie-actions'

function useAction() {
  const [pending, start] = useTransition()
  function run(fn: () => Promise<{ error?: string }>, message: string) {
    start(async () => {
      try {
        const result = await fn()
        if (result.error) toast.error(result.error)
        else toast.success(message)
      } catch { toast.error('Could not confirm the change. Refresh and check the record.') }
    })
  }
  return { pending, run }
}

export function AgreementUpload({ current }: { current: string | null }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  return <details className="rounded-xl border bg-card p-4 text-sm">
    <summary className="cursor-pointer font-medium">Subcontractor agreement · IMS-F-05 {current ? '· PDF on file' : '· PDF required'}</summary>
    <p className="my-3 text-muted-foreground">Upload the approved PDF for new invitations. Existing links and signed agreements retain their original version.</p>
    {current && <a className="mb-3 block underline" href={current} target="_blank" rel="noreferrer">View current PDF</a>}
    <form className="flex flex-wrap items-center gap-3" onSubmit={async e => {
      e.preventDefault()
      const form = e.currentTarget
      const file = new FormData(form).get('pdf')
      if (!(file instanceof File) || file.size > MAX_FILE_BYTES) return toast.error('Choose a PDF up to 4 MB.')
      setBusy(true)
      try {
        const response = await fetch('/vendors/agreement', { method: 'POST', body: file, headers: { 'x-document': 'IMS-F-05' } })
        if (response.status !== 204) return toast.error('Upload failed. Check the PDF and your access.')
        form.reset()
        toast.success('Agreement saved for new invitations.')
        router.refresh()
      } catch { toast.error('Could not upload the PDF.') }
      finally { setBusy(false) }
    }}>
      <input type="file" name="pdf" aria-label="IMS-F-05 PDF" accept=".pdf" required className="max-w-full file:mr-3 file:rounded-md file:bg-muted file:p-2" />
      <Button disabled={busy} type="submit">{busy ? 'Uploading…' : 'Use this PDF'}</Button>
    </form>
  </details>
}

const subscribeOrigin = () => () => {}
export function LinkControls({ vendor, email, token, base, autoEmail, types, required, asbestos, waiting, ready, available, storageReady }: {
  vendor: string; email: string | null; token: string | null; base: string; autoEmail: boolean; types: Option[]
  required: string[]; asbestos: boolean; waiting: boolean; ready: boolean; available: Option[]; storageReady: boolean
}) {
  const { pending, run } = useAction()
  const [recipient, setRecipient] = useState('')
  const origin = useSyncExternalStore(subscribeOrigin, () => window.location.origin, () => '')
  const url = storageReady && token && (base || origin) ? (base || origin) + '/submit/subbie/' + token : ''
  return <div className="space-y-4 text-sm">
    {!storageReady && <p className="text-amber-800">Private uploads are unavailable. Configure storage before sharing a link.</p>}
    {token && <div className="rounded-lg border bg-muted/40 p-3">
      <p className="mb-2 font-medium">Standing link active</p>
      {url && <input value={url} readOnly aria-label="Standing link" onFocus={e => e.target.select()} className="mb-2 w-full rounded-md border bg-background p-2 text-xs" />}
      <div className="flex flex-wrap items-center gap-2">
        {url && <>
          <Button variant="outline" size="sm" onClick={() => navigator.clipboard.writeText(url).then(() => toast.success('Link copied'), () => toast.error('Select and copy the link manually.'))}>Copy link</Button>
          {autoEmail && base && email && <Button size="sm" disabled={pending} onClick={() => run(() => sendInvite(vendor), 'Invitation sent.')}>Email {email}</Button>}
          <a className="px-2 underline" href={gmailDraft(email ?? '', url)} target="_blank" rel="noreferrer">Open Gmail draft</a>
        </>}
        <Button size="sm" variant="destructive" disabled={pending} onClick={() => {
          if (confirm('Switch off this link? A replacement will have a new address.')) run(() => manageLink(vendor, 'revoke', [], false), 'Link switched off.')
        }}>Switch off</Button>
      </div>
      {!email && <p className="mt-2 text-muted-foreground">No supplier email. Add a recipient in Gmail or copy the link.</p>}
    </div>}
    <details open={!token && !waiting}>
      <summary className="cursor-pointer font-medium">Worker tickets and invitation settings</summary>
      <form className="mt-3 space-y-4" onSubmit={e => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        run(() => manageLink(vendor, 'save', data.getAll('ticket').map(String), data.has('asbestos')), token ? 'Requirements saved.' : 'Invitation link created.')
      }}>
        <fieldset disabled={pending || waiting}>
          <label className="flex items-center gap-2 font-medium"><input type="checkbox" defaultChecked={asbestos} name="asbestos" /> Asbestos work · ask about public liability cover</label>
          <p className="mb-2 mt-4 text-muted-foreground">Choose the tickets required for each worker. Only active Training types appear here.</p>
          <div className="grid max-h-64 gap-1 overflow-y-auto rounded-lg border p-3 sm:grid-cols-2">
            {types.map(t => <label key={t.id} className="flex items-center gap-2 py-1">
              <input name="ticket" type="checkbox" value={t.id} defaultChecked={required.includes(t.id)} />{t.name}
            </label>)}
          </div>
          {required.some(id => !types.some(t => t.id === id)) && <p className="mt-2 text-amber-800">A required type is inactive. Review the selections and save to remove it.</p>}
          <Button type="submit" className="mt-3" disabled={!storageReady || !ready || waiting || pending}>{token ? 'Save requirements' : 'Create standing link'}</Button>
        </fieldset>
      </form>
      {waiting && <p>Review the pending paperwork before changing requirements.</p>}
      {!ready && <Link href="/vendors" className="underline">Upload the IMS-F-05 PDF in Suppliers first</Link>}
      {!!available.length && <div className="mt-4 flex flex-wrap items-center gap-2">
        <select className="min-h-10 max-w-full rounded-md border bg-background px-2" value={recipient} aria-label="Existing subcontractor worker" onChange={e => setRecipient(e.target.value)}>
          <option value="">Link an existing Training worker…</option>
          {available.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
        <Button variant="outline" disabled={pending || !recipient || waiting} onClick={() => {
          if (confirm('Link this person and their Training records to this supplier? Their name will appear on its link.')) {
            run(() => linkWorker(vendor, recipient), 'Worker linked.')
            setRecipient('')
          }
        }}>Link worker</Button>
      </div>}
    </details>
  </div>
}

export function ReviewButtons({ vendor, id }: { vendor: string; id: string }) {
  const { pending, run } = useAction()
  const [reason, setReason] = useState('')
  return <div className="mt-4 space-y-3">
    <textarea rows={2} maxLength={600} placeholder="Reason for return, visible to the subbie" aria-label="Reason for return" className="w-full rounded-md border bg-background p-2" value={reason} onChange={e => setReason(e.target.value)} />
    <div className="flex flex-wrap gap-2">
      <Button disabled={pending} onClick={() => {
        if (confirm('Accept this entire submission and update the supplier and training registers?')) run(() => reviewBatch(vendor, id, true, ''), 'Paperwork accepted.')
      }}>Accept submission</Button>
      <Button disabled={pending || !reason.trim()} variant="outline" onClick={() => run(() => reviewBatch(vendor, id, false, reason), 'Returned. The reason appears on the standing link.')}>Return for changes</Button>
    </div>
  </div>
}

export function AssignControl({ kind, id, options, remove }: { kind: 'job' | 'project'; id: string; options?: Option[]; remove?: string }) {
  const { pending, run } = useAction()
  const [vendor, setVendor] = useState('')
  if (remove) return <Button variant="ghost" size="sm" disabled={pending} onClick={() => run(() => assignSubbie(kind, id, remove, false), 'Subbie removed.')}>Remove</Button>
  return <div className="flex flex-wrap gap-2">
    <select className="min-h-9 min-w-0 max-w-full flex-1 rounded-md border bg-background px-2 text-sm" aria-label="Choose supplier" value={vendor} onChange={e => setVendor(e.target.value)}>
      <option value="">Choose supplier…</option>
      {options?.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
    </select>
    <Button disabled={!vendor || pending} size="sm" variant="outline" onClick={() => {
      run(() => assignSubbie(kind, id, vendor, true), 'Subbie added.')
      setVendor('')
    }}>Add subbie</Button>
  </div>
}
