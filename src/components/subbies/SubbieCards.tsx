import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { subbieStatus, type Option } from '@/lib/subbies'
import { todayAU } from '@/lib/tz'
import { AssignControl } from './OfficeControls'

type Db = Awaited<ReturnType<typeof createClient>>
type Flags = { vendor_id: string; required_types: string[]; accepted: boolean; cover_ok: boolean; pending: boolean }
const colourStyle = {
  green: 'bg-emerald-100 text-emerald-900', amber: 'bg-amber-100 text-amber-900', red: 'bg-red-100 text-red-900',
}
const labels = { green: 'Current', amber: 'Check soon', red: 'Needs attention' }
const box = 'min-w-0 space-y-3 rounded-xl border bg-card p-4 text-sm shadow-sm'

async function statuses(db: Db, vendors: Option[]) {
  if (!vendors.length) return []
  const ids = vendors.map(v => v.id)
  const [flags, docs, types, people] = await Promise.all([
    db.rpc('subbie_status_inputs', { p_vendors: ids }),
    db.from('vendor_compliance_docs').select('vendor_id,kind,subbie_kind,reference,expiry_date').in('vendor_id', ids),
    db.from('competency_types').select('id,name,active'),
    db.from('workers').select('id,vendor_id,name,competency_records(competency_type_id,expiry_date,superseded_by)')
      .in('vendor_id', ids).eq('active', true).is('profile_id', null),
  ])
  if (flags.error || docs.error || people.error || types.error) return null
  const today = todayAU()
  return vendors.map(v => {
    const f = (flags.data as Flags[]).find(a => a.vendor_id === v.id)
    const required = (f?.required_types ?? []).map(id => {
      const t = types.data.find(type => type.id === id && type.active)
      return t ?? { id: '', name: 'Inactive ticket requirement' }
    })
    const documents = docs.data.filter(d => d.vendor_id === v.id).map(d => ({ ...d, kind: d.subbie_kind ?? d.kind }))
    const workers = people.data.filter(p => p.vendor_id === v.id).map(p => ({
      id: p.id, name: p.name, tickets: p.competency_records.filter(t => !t.superseded_by),
    }))
    return { ...v, ...subbieStatus({
      documents, workers, required, accepted: f?.accepted ?? false, coverOk: f?.cover_ok ?? true, pending: f?.pending ?? false,
    }, today) }
  })
}

export async function SubbiesCard({ kind, id, manage }: { kind: 'job' | 'project'; id: string; manage: boolean }) {
  const db = await createClient()
  const [assignments, suppliers] = await Promise.all([
    db.from('subbie_assignments').select('vendor_id').eq(kind === 'job' ? 'job_id' : 'project_id', id),
    db.from('vendors').select('id,name,archived').order('name'),
  ])
  if (assignments.error || suppliers.error) return <p className={box}>Subbie assignments unavailable.</p>
  const assigned = new Set(assignments.data.map(a => a.vendor_id))
  const options = suppliers.data.filter(v => !v.archived && !assigned.has(v.id))
  const rows = await statuses(db, suppliers.data.filter(v => assigned.has(v.id)))
  return <section className={box}>
    <div>
      <h2 className="text-base font-semibold">Subbies</h2>
      <p className="mt-1 text-muted-foreground">Paperwork warnings are advisory. You can still assign a subbie.</p>
    </div>
    {!rows ? <p>Could not check paperwork.</p> : rows.length === 0 ? <p>No subbies assigned.</p> :
      rows.map(v => <div className="space-y-2 border-t pt-3" key={v.id}>
        <div className="flex flex-wrap items-center gap-2">
          {manage ? <Link className="font-medium underline" href={'/vendors/' + v.id + '#onboarding'}>{v.name}</Link> : <strong>{v.name}</strong>}
          <span className={'rounded-full px-2 py-1 text-xs font-medium ' + colourStyle[v.colour]}>{labels[v.colour]}</span>
          {manage && <AssignControl kind={kind} id={id} remove={v.id} />}
        </div>
        {v.pending && <p>Submission awaiting review</p>}
        {[...v.missing, ...v.dates].map((text, i) => <p className="break-words text-muted-foreground" key={i}>{text}</p>)}
      </div>)}
    {manage && <AssignControl kind={kind} id={id} options={options} />}
  </section>
}

export async function SubbieDashboard() {
  const db = await createClient()
  const { data, error } = await db.from('vendors').select('id,name').eq('archived', false).order('name')
  const rows = error ? null : await statuses(db, data)
  const alerts = rows?.filter(r => r.pending || r.dates.length).sort((a,b) => Number(b.pending) - Number(a.pending))
  return <section className={box}>
    <div className="flex flex-wrap justify-between gap-2"><h2 className="font-semibold">Subbie paperwork</h2>
      <Link href="/vendors" className="text-xs underline">Suppliers</Link></div>
    {!alerts ? <p>Paperwork checks unavailable.</p> : <>
      <p className="text-muted-foreground">{alerts.filter(a => a.pending).length} to review · {alerts.reduce((n,a) => n + a.dates.length, 0)} expired or due within 30 days</p>
      <div className="max-h-64 space-y-2 overflow-auto">
        {alerts.map(a => <Link key={a.id} className="block border-t pt-2 hover:underline" href={'/vendors/' + a.id + '#onboarding'}>
          <strong>{a.name}</strong>{a.pending && <span className="ml-2 text-amber-800">Review needed</span>}
          {a.dates.map((d, i) => <p key={i} className="text-xs text-muted-foreground">{d}</p>)}
        </Link>)}
      </div>
    </>}
  </section>
}
