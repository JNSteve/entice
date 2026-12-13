import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { emailConfig } from '@/lib/email'
import { fmtDate } from '@/lib/format'
import { companyLabels, type ReviewData } from '@/lib/subbies'
import { AgreementUpload, LinkControls, ReviewButtons } from './OfficeControls'

type Db = Awaited<ReturnType<typeof createClient>>
function time(iso: string) {
  return new Date(iso).toLocaleString('en-AU', { timeZone: 'Australia/Brisbane', dateStyle: 'medium', timeStyle: 'short' })
}

async function agreement(db: Db) {
  return db.from('subbie_agreements').select('id,path,created_at').order('created_at', { ascending: false }).limit(1).maybeSingle()
}

export async function AgreementSettings() {
  const db = await createClient()
  const { data, error } = await agreement(db)
  if (error) return null
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return <p className="text-sm text-muted-foreground">Configure private file storage before uploading IMS-F-05 or sending invitations.</p>
  }
  const signed = data && await db.storage.from('attachments').createSignedUrl(data.path, 900)
  return <AgreementUpload current={signed?.data?.signedUrl ?? null} />
}

export async function SupplierPanel({ vendor, archived, email }: { vendor: string; archived: boolean; email: string | null }) {
  const db = await createClient()
  const [template, account, types, workers, history] = await Promise.all([
    agreement(db),
    db.from('subbie_accounts').select('token,required_types,asbestos,accepted_at,asbestos_cover').eq('vendor_id', vendor).maybeSingle(),
    db.from('competency_types').select('id,name').eq('active', true).order('name'),
    db.from('workers').select('id,name,company,vendor_id').is('profile_id', null).eq('active', true).order('name'),
    db.from('subbie_submissions').select('id,status,submitted_at,reviewed_at,data,reason,subbie_files(id,path)')
      .eq('vendor_id', vendor).order('submitted_at', { ascending: false }),
  ])
  if (template.error || account.error || types.error || workers.error || history.error) {
    return <p className="text-sm text-muted-foreground">Subbie onboarding is unavailable. Check migration 0084 and staff access.</p>
  }
  const a = account.data
  const linked = workers.data.filter(w => w.vendor_id === vendor)
  const available = workers.data.filter(w => !w.vendor_id && w.company).map(w => ({ id: w.id, name: w.name + ' · ' + w.company }))
  const files = history.data.flatMap(s => s.subbie_files as { id: string; path: string }[])
  const links = new Map<string, string>()
  if (files.length) {
    const { data: signed } = await db.storage.from('attachments').createSignedUrls(files.map(f => f.path), 900)
    const ids = new Map(files.map(f => [f.path, f.id]))
    for (const f of signed ?? []) {
      const id = f.path && ids.get(f.path)
      if (id && f.signedUrl) links.set(id, f.signedUrl)
    }
  }
  function file(id: string, label: string) {
    const url = links.get(id)
    if (!url) return <span className="text-muted-foreground">{label} · restricted or unavailable</span>
    return <a href={url} target="_blank" rel="noreferrer" className="font-medium underline underline-offset-2">{label}</a>
  }
  const waiting = history.data.some(s => s.status === 'pending')
  return <section id="onboarding" className="scroll-mt-20 space-y-4 rounded-xl border bg-card p-4 md:p-6">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-semibold">Subbie onboarding</h2>
      <span className="text-sm text-muted-foreground">{waiting ? 'Review needed' : a?.accepted_at ? 'Agreement on file' : 'Awaiting onboarding'}</span>
    </div>
    {a?.asbestos && a.accepted_at && a.asbestos_cover !== true &&
      <p className="text-sm font-medium text-red-700">Public liability cover for asbestos has not been confirmed.</p>}
    {!!linked.length && <p className="text-sm"><Link className="underline" href="/whs/training">Training</Link> · {linked.map(w => w.name).join(', ')}</p>}
    {!archived && <LinkControls key={JSON.stringify([a?.token, a?.required_types, a?.asbestos, waiting])}
      vendor={vendor} email={email} token={a?.token ?? null}
      base={process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, '') ?? ''}
      storageReady={!!process.env.SUPABASE_SERVICE_ROLE_KEY}
      autoEmail={emailConfig().configured} types={types.data} required={a?.required_types ?? []}
      asbestos={a?.asbestos ?? false} waiting={waiting} ready={!!template.data} available={available} />}
    {history.data.map(s => {
      const data = s.data as ReviewData
      const b = data.business
      return <details key={s.id} open={s.status === 'pending'} className="rounded-lg border p-4 text-sm">
        <summary className="cursor-pointer font-semibold">
          {b ? 'Initial paperwork' : 'Update'} · {s.status} · {time(s.submitted_at)}
        </summary>
        <div className="mt-3 space-y-3 break-words">
          {b && <div className="space-y-1">
            <p className="font-medium">{b.name} · ABN {b.abn}</p>
            <p>{b.contact} · {b.email} · {b.phone}</p>
          </div>}
          {data.cover !== undefined && <p className={data.cover ? '' : 'font-semibold text-red-700'}>
            Asbestos covered by public liability · {data.cover ? 'Yes' : 'No'}</p>}
          {data.documents.map(d => <p key={d.file}>
            {file(d.file, companyLabels[d.kind])} · {d.reference} · expires {fmtDate(d.expiry)}
            {d.replaces && ' · renewal'}
          </p>)}
          {data.workers.map(w => <div className="space-y-1 border-t pt-3" key={w.id ?? w.name}>
            <h3 className="font-semibold">{w.name} · {w.id ? 'Existing worker' : 'New worker'}</h3>
            {w.tickets.map(t => <p key={t.file}>
              {file(t.file, data.typeNames[t.type])} · {fmtDate(t.issued)} – {fmtDate(t.expiry)}
            </p>)}
          </div>)}
          {data.signedFile && <p className="border-t pt-3">{file(data.signedFile, 'Signed IMS-F-05 PDF')} · {data.signer}, {data.position} · {time(data.signedAt!)} Brisbane</p>}
          {s.reviewed_at && <p className="text-muted-foreground">Reviewed {time(s.reviewed_at)} · {s.status}{s.reason && ' · ' + s.reason}</p>}
          {s.status === 'pending' && <ReviewButtons id={s.id} vendor={vendor} />}
        </div>
      </details>
    })}
  </section>
}
