'use client'

import { useState, type FormEvent } from 'react'
import { CheckCircle2, FileText, Plus, Trash2 } from 'lucide-react'
import { SignaturePad } from '@/components/SignaturePad'
import { batchProblem, batchSchema, companyKinds, companyLabels, MAX_FILE_BYTES, requiredKinds,
  type CompanyKind, type Invitation } from '@/lib/subbies'
import { todayAUClient } from '@/lib/tz-client'
import { fmtDate } from '@/lib/format'
import { submitSubbie } from './actions'

const input = 'mt-1 block min-h-11 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-950 focus-visible:outline-2 focus-visible:outline-blue-700'
const card = 'rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6'
const row = 'mt-4 grid gap-3 sm:grid-cols-2'
const add = 'flex min-h-11 items-center gap-2 text-sm font-semibold text-blue-800 underline-offset-4 hover:underline'
const title = 'text-lg font-semibold tracking-tight'
const hint = 'mt-1 text-sm text-slate-600'

function Field({ label, name, type = 'text', value, maxLength = 120 }: {
  label: string; name: string; type?: string; value?: string; maxLength?: number
}) {
  return <label className="block min-w-0 text-sm font-medium">{label}
    <input className={input} name={name} defaultValue={value} type={type} required maxLength={maxLength} />
  </label>
}

function Upload({ name, url, revision, purpose }: { name: string; url: string; revision: string; purpose: string }) {
  const [fileId, setFileId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function upload(file?: File) {
    setError('')
    setFileId('')
    if (!file) return
    if (file.size > MAX_FILE_BYTES) return setError('Choose a file up to 4 MB.')
    setBusy(true)
    try {
      const res = await fetch(url, { method: 'POST', body: file,
        headers: { 'x-revision': revision, 'x-purpose': purpose } })
      const result = await res.json()
      if (!res.ok || !result.id) setError(result.error ?? 'Upload failed. Try again.')
      else setFileId(result.id)
    } catch { setError('Upload failed. Check your connection and choose the file again.') }
    finally { setBusy(false) }
  }
  return <div className="mt-3">
    <input name={name} type="hidden" value={fileId} />
    <label className="block text-sm font-medium">Evidence
      <input required disabled={busy} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e => upload(e.target.files?.[0])}
        className="mt-1 block min-h-11 w-full min-w-0 text-sm file:mr-3 file:rounded-md file:bg-slate-100 file:px-3 file:py-3 file:font-medium" />
    </label>
    <div aria-live="polite" className="text-sm">
      {busy && 'Uploading…'}{error && <span className="text-red-700">{error}</span>}
      {fileId && <span className="flex items-center gap-1 text-green-800"><CheckCircle2 size={15} /> Uploaded</span>}
    </div>
  </div>
}

type DocRow = { key: string; kind: CompanyKind; replaces?: string }
type PersonRow = { key: string; id?: string }

export function OnboardingForm({ invite, token }: { invite: Invitation; token: string }) {
  const [docs, setDocs] = useState<DocRow[]>(invite.first ? requiredKinds.map(kind => ({ kind, key: kind })) : [])
  const [people, setPeople] = useState<PersonRow[]>(invite.first && !invite.people.length ? [{ key: 'first' }] : [])
  const [opened, setOpened] = useState(false)
  const [png, setPng] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const file = { url: '/submit/subbie/' + token + '/file', revision: invite.revision }
  const askCover = invite.asbestos && (invite.needsCover || docs.some(d => d.kind === 'public_liability'))
  const byId = (id?: string) => invite.certificates.find(c => c.id === id)
  const person = (id?: string) => invite.people.find(p => p.id === id)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    setError('')
    const data = new FormData(e.currentTarget)
    const val = (k: string) => String(data.get(k) ?? '').trim()
    const payload = {
      revision: invite.revision,
      ...(invite.first && {
        business: { name: val('name'), abn: val('abn'), contact: val('contact'), email: val('email'), phone: val('phone') },
        signature: { signer: val('signer'), position: val('position'), agreed: opened && data.has('agreed'), png },
      }),
      ...(askCover && { cover: val('cover') === 'yes' }),
      documents: docs.map(d => ({ kind: d.kind, replaces: d.replaces,
        reference: val(d.key + 'ref'), expiry: val(d.key + 'expiry'), file: val(d.key + 'file') })),
      workers: people.map(w => ({
        id: w.id, name: person(w.id)?.name ?? val(w.key + 'name'),
        tickets: invite.types.flatMap(type => {
          const k = w.key + type.id
          if (w.id && !data.has(k + 'renew')) return []
          return [{ type: type.id, issued: val(k + 'issued'), expiry: val(k + 'expiry'), file: val(k + 'file') }]
        }),
      })),
    }
    if (invite.first && !png) return setError('Sign the agreement before submitting.')
    const parsed = batchSchema.safeParse(payload)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return setError(issue.path.includes('file') ? 'Wait for all uploads to finish and check for upload errors.'
        : issue.path.join(' · ') + ' — ' + issue.message)
    }
    const problem = batchProblem(parsed.data, invite, todayAUClient())
    if (problem) return setError(problem)
    setBusy(true)
    try {
      const response = await submitSubbie(token, parsed.data)
      if (response.error) setError(response.error)
      else { setDone(true); window.scrollTo({ top: 0 }) }
    } catch { setError('Could not confirm submission. Check your connection and reopen this link before retrying.') }
    finally { setBusy(false) }
  }
  if (done) return <section className={card} role="status">
    <CheckCircle2 className="mb-3 text-green-700" /><h2 className={title}>Sent for review</h2>
    <p className={hint}>Once ECR has reviewed your paperwork, use this link for renewals or new workers.</p>
  </section>
  return <form onSubmit={submit}>
    <fieldset disabled={busy} className="grid min-w-0 gap-5">
      {invite.reason && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
        <strong>ECR has requested changes</strong><p className="mt-1 whitespace-pre-line break-words">{invite.reason}</p>
        <p className="mt-2">Submit a corrected batch below. The previous batch was not accepted.</p>
      </div>}
      <p className="text-sm text-slate-600">Use PDF, JPG or PNG files up to 4 MB each. Finish in one visit. Files are submitted only when you press Send for review.</p>
      {invite.first && <section className={card}>
        <h2 className={title}>Business details</h2>
        <div className={row}>
          <Field label="Registered business name" name="name" value={invite.company} />
          <Field label="ABN" name="abn" maxLength={16} />
          <Field label="Contact name" name="contact" />
          <Field label="Phone" name="phone" type="tel" maxLength={30} />
          <Field label="Email" name="email" type="email" maxLength={254} />
        </div>
      </section>}
      <section className={card}>
        <h2 className={title}>Business certificates</h2>
        <p className={hint}>{invite.first ? 'Include each licence separately. Add any other cover below.' : 'Only choose the items that need updating.'}</p>
        {invite.certificates.map(c => <div key={c.id} className="mt-3 flex items-center justify-between gap-3 border-t pt-2 text-sm">
          <span className="min-w-0 break-words">{companyLabels[c.kind]} · {c.reference}<br />Expires {fmtDate(c.expiry)}</span>
          <button type="button" className={add + ' disabled:text-slate-400'} disabled={docs.some(d => d.replaces === c.id)}
            onClick={() => setDocs([...docs, { key: c.id, kind: c.kind, replaces: c.id }])}>Renew</button>
        </div>)}
        {docs.map(d => <div key={d.key} className="mt-4 border-t pt-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">{companyLabels[d.kind]}</h3>
            {d.key !== d.kind && <button className={add} type="button" onClick={() => setDocs(docs.filter(x => x !== d))}>Remove</button>}
          </div>
          <div className={row}>
            <Field label="Policy or licence number" name={d.key + 'ref'} value={byId(d.replaces)?.reference} />
            <Field label="Expiry date" name={d.key + 'expiry'} type="date" />
          </div>
          <Upload {...file} purpose="company" name={d.key + 'file'} />
        </div>)}
        {askCover && <fieldset className="mt-5 rounded-lg bg-slate-50 p-3 text-sm">
          <legend className="font-semibold">Does your public liability insurance cover asbestos work?</legend>
          {['yes','no'].map(v => <label key={v} className="mr-6 inline-flex min-h-11 items-center gap-2 capitalize">
            <input required type="radio" name="cover" value={v} />{v}
          </label>)}
        </fieldset>}
        <div className="mt-4 flex flex-wrap gap-x-5 border-t pt-2">
          {companyKinds.filter(k => k === 'licence' || (!docs.some(d => d.kind === k) && !invite.certificates.some(c => c.kind === k)))
            .map(kind => <button key={kind} type="button" className={add} onClick={() => setDocs([...docs, { key: crypto.randomUUID(), kind }])}>
              <Plus size={16} />{companyLabels[kind]}
            </button>)}
        </div>
      </section>
      <section className={card}>
        <h2 className={title}>Workers</h2>
        <p className={hint}>Add each worker once. For tickets without a printed expiry, use the review date agreed with ECR.</p>
        {!!invite.types.length && invite.people.map(p => <div key={p.id} className="mt-3 flex items-center justify-between gap-3 border-t pt-2 text-sm">
          <span>{p.name}</span>
          <button type="button" disabled={people.some(w => w.id === p.id)} className={add + ' disabled:text-slate-400'}
            onClick={() => setPeople([...people, { key: p.id, id: p.id }])}>Update tickets</button>
        </div>)}
        {people.map((w, index) => <div key={w.key} className="mt-4 rounded-xl border bg-slate-50 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="font-semibold">{person(w.id)?.name ?? 'Worker ' + (index + 1)}</h3>
            <button type="button" className={add} onClick={() => setPeople(people.filter(x => x !== w))}><Trash2 size={15} /> Remove</button>
          </div>
          {!w.id && <Field label="Full name" name={w.key + 'name'} />}
          {invite.types.map(type => {
            const k = w.key + type.id
            return <Ticket key={k} existing={!!w.id} label={type.name} prefix={k}>
              {(type.category === 'medical' || /health monitor|medical/i.test(type.name)) &&
                <p className="mt-2 text-sm font-medium text-amber-900">Upload confirmation only. Do not send clinical results or medical reports.</p>}
              <div className={row}>
                <Field label="Issue date" name={k + 'issued'} type="date" />
                <Field label="Expiry or review date" name={k + 'expiry'} type="date" />
              </div>
              <Upload {...file} purpose={type.id} name={k + 'file'} />
            </Ticket>
          })}
        </div>)}
        <button className={add + ' mt-3'} type="button" onClick={() => setPeople([...people, { key: crypto.randomUUID() }])}>
          <Plus size={16} /> Add worker
        </button>
      </section>
      {invite.first && <section className={card}>
        <h2 className={title}>General agreement</h2>
        <p className={hint}>Read IMS-F-05 before signing. This agreement covers your business. Individual job contracts are separate.</p>
        <a href={file.url + '?revision=' + invite.revision} rel="noreferrer" target="_blank"
          onClick={() => setOpened(true)} className={add + ' mt-3'}><FileText size={17} /> Open IMS-F-05 PDF</a>
        <div className={row}>
          <Field label="Authorised representative" name="signer" />
          <Field label="Position" name="position" />
        </div>
        <label className="my-5 flex items-start gap-3 text-sm">
          <input className="mt-0.5 size-4 shrink-0" name="agreed" type="checkbox" disabled={!opened} required />
          I have read and agree to IMS-F-05 and am authorised to sign for this business.
        </label>
        <div className="[&_canvas]:aspect-[3/1] [&_canvas]:h-auto"><SignaturePad onChange={setPng} /></div>
      </section>}
      {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm font-medium text-red-800">{error}</p>}
      <button type="submit" disabled={busy || (invite.first && !opened)}
        className="rounded-xl bg-[#162040] px-5 py-4 font-semibold text-white disabled:opacity-50">
        {busy ? 'Sending…' : 'Send for review'}
      </button>
    </fieldset>
  </form>
}

function Ticket({ existing, label, prefix, children }: {
  existing: boolean; label: string; prefix: string; children: React.ReactNode
}) {
  const [show, setShow] = useState(!existing)
  return <div className="mt-4 border-t pt-4">
    {existing ? <label className="flex min-h-11 items-center gap-3 font-medium">
      <input type="checkbox" name={prefix + 'renew'} checked={show} onChange={e => setShow(e.target.checked)} />{label}
    </label> : <h4 className="font-medium">{label}</h4>}
    {show && children}
  </div>
}
