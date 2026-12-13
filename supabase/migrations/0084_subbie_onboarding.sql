-- 0084: standing supplier invitations. No dependency on 0080, 0081 or 0083.
begin;

create table public.subbie_agreements (
  id uuid primary key default gen_random_uuid(),
  path text unique not null check (path like 'subbie-agreements/%.pdf'),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);
alter table public.subbie_agreements enable row level security;

-- Keep the bearer secret off vendors (readable to field users) and out of the audit log.
create table public.subbie_accounts (
  vendor_id uuid primary key references public.vendors(id),
  token uuid unique,
  revision uuid not null default gen_random_uuid(),
  agreement_id uuid not null references public.subbie_agreements(id),
  required_types uuid[] not null default '{}',
  asbestos boolean not null default false,
  asbestos_cover boolean,
  accepted_at timestamptz,
  managed_by uuid not null references public.profiles(id)
);
alter table public.subbie_accounts enable row level security;

create table public.subbie_submissions (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id),
  agreement_id uuid not null references public.subbie_agreements(id),
  data jsonb not null,
  status text not null default 'pending' check (status in ('pending','accepted','returned')),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  reason text
);
alter table public.subbie_submissions enable row level security;
create unique index subbie_one_pending on public.subbie_submissions(vendor_id) where status = 'pending';
create index subbie_history on public.subbie_submissions(vendor_id,submitted_at desc);

-- Use private attachments so the existing backup and Training evidence links work.
-- Clients get opaque file IDs only. An unclaimed file belongs to one invitation revision.
create table public.subbie_files (
  id uuid primary key,
  vendor_id uuid not null references public.vendors(id),
  revision uuid not null,
  submission_id uuid references public.subbie_submissions(id),
  path text unique not null,
  purpose text not null,
  created_at timestamptz not null default now()
);
alter table public.subbie_files enable row level security;
create index subbie_files_staged on public.subbie_files(vendor_id,created_at) where submission_id is null;
create index subbie_files_submission on public.subbie_files(submission_id);

alter table public.workers add column vendor_id uuid references public.vendors(id),
  add constraint subbie_worker_external check (vendor_id is null or profile_id is null);
create index workers_vendor on public.workers(vendor_id) where vendor_id is not null;
alter table public.vendor_compliance_docs
  add column subbie_kind text,
  add column subbie_file_id uuid references public.subbie_files(id);
create unique index subbie_one_cover on public.vendor_compliance_docs(vendor_id,subbie_kind)
  where subbie_kind is not null and subbie_kind <> 'licence';

create table public.subbie_assignments (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id),
  job_id uuid references public.jobs(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles(id),
  check (num_nonnulls(job_id,project_id) = 1),
  unique(vendor_id, job_id),
  unique(vendor_id, project_id)
);
alter table public.subbie_assignments enable row level security;

do $$
declare t text;
begin
  foreach t in array array['subbie_agreements','subbie_accounts','subbie_submissions','subbie_files','subbie_assignments'] loop
    execute format('revoke all on public.%I from anon, authenticated, public', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy staff_read on public.%I for select to authenticated using (public.current_app_role() in (''admin'',''office''))',t);
  end loop;
  foreach t in array array['subbie_agreements','subbie_submissions','subbie_assignments'] loop
    execute format('create trigger audit_change after insert or update or delete on public.%I for each row execute function public.audit_whs()',t);
  end loop;
end $$;

create policy subbie_health_files on public.subbie_files as restrictive for select to authenticated
  using (path not like 'restricted/%' or public.is_director());
grant insert,delete on public.subbie_assignments to authenticated;
create policy supervisor_read on public.subbie_assignments for select to authenticated
  using (public.current_app_role() = 'supervisor');
create policy assign on public.subbie_assignments for insert to authenticated
  with check (public.current_app_role() in ('admin','office') and created_by = auth.uid()
    and exists(select 1 from public.vendors v where v.id=vendor_id and not v.archived));
create policy unassign on public.subbie_assignments for delete to authenticated
  using (public.current_app_role() in ('admin','office'));

-- Office changes to requirements invalidate stale tabs, never the standing URL.
create function public.manage_subbie_link(p_vendor uuid, p_action text, p_types uuid[], p_asbestos boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  a subbie_accounts%rowtype;
  template uuid;
begin
  if coalesce(current_app_role(),'') not in ('admin','office') then raise exception 'Office only'; end if;
  perform 1 from vendors where id=p_vendor and (not archived or p_action='revoke') for update;
  if not found then raise exception 'Supplier is unavailable'; end if;
  select * into a from subbie_accounts where vendor_id=p_vendor for update;
  if p_action='revoke' then
    update subbie_accounts set token=null, revision=gen_random_uuid(), managed_by=auth.uid() where vendor_id=p_vendor;
    return;
  end if;
  if p_action is distinct from 'save' then raise exception 'Unknown action'; end if;
  if exists(select 1 from subbie_submissions where vendor_id=p_vendor and status='pending') then
    raise exception 'Review the pending submission first';
  end if;
  if p_types is null or cardinality(p_types) > 30 or
     cardinality(p_types) <> (select count(*) from competency_types where id=any(p_types) and active) then
    raise exception 'Choose active training types only';
  end if;
  select id into template from subbie_agreements order by created_at desc,id desc limit 1;
  if template is null then raise exception 'Upload IMS-F-05 before creating a link'; end if;
  insert into subbie_accounts(vendor_id,token,agreement_id,required_types,asbestos,managed_by)
  values(p_vendor,coalesce(a.token,gen_random_uuid()),
    case when a.token is not null or a.accepted_at is not null then a.agreement_id else template end,
    p_types,p_asbestos,auth.uid())
  on conflict (vendor_id) do update set token=excluded.token, agreement_id=excluded.agreement_id,
    revision=gen_random_uuid(), required_types=excluded.required_types, asbestos=excluded.asbestos,
    asbestos_cover=case when excluded.asbestos=a.asbestos then a.asbestos_cover end, managed_by=auth.uid();
end $$;

-- Only the server can reserve an object after inspecting its bytes. Never trust a
-- client-supplied path or let a stale form attach uploads from a different link.
create function public.reserve_subbie_file(p_token uuid,p_revision uuid,p_id uuid,p_purpose text,p_ext text)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare
  a subbie_accounts%rowtype;
  folder text := 'subbie-files';
  object_path text;
  typ competency_types%rowtype;
begin
  select * into a from subbie_accounts where token=p_token and revision=p_revision for update;
  if not found or not exists(select 1 from vendors where id=a.vendor_id and not archived)
     or exists(select 1 from subbie_submissions where vendor_id=a.vendor_id and status='pending') then
    raise exception 'Link unavailable';
  end if;
  if (select count(*) from subbie_files where vendor_id=a.vendor_id and submission_id is null
       and created_at > now()-interval '24 hours') >= 150 then raise exception 'Upload limit reached'; end if;
  if p_ext not in ('pdf','jpg','png') then raise exception 'Invalid file'; end if;
  if p_purpose not in ('company','signed') then
    select * into typ from competency_types where id=p_purpose::uuid and active and id=any(a.required_types);
    if not found then raise exception 'Ticket not requested'; end if;
    folder := case when typ.category='medical' or typ.name ~* 'health monitor|medical'
      then 'restricted/subbie' else 'competency/subbie' end;
  end if;
  object_path := folder||'/'||a.vendor_id||'/'||p_id||'.'||p_ext;
  insert into subbie_files(id,vendor_id,revision,path,purpose)
    values(p_id,a.vendor_id,p_revision,object_path,p_purpose);
  return object_path;
end $$;

-- The service has validated the complete payload and built the actual signed
-- document. Claim every file in this transaction or leave the registers untouched.
create function public.submit_subbie_batch(p_token uuid,p_revision uuid,p_data jsonb)
returns uuid language plpgsql security definer set search_path = public, pg_temp as $$
declare
  a subbie_accounts%rowtype;
  batch uuid;
  item record;
begin
  select * into a from subbie_accounts where token=p_token and revision=p_revision for update;
  if not found or not exists(select 1 from vendors where id=a.vendor_id and not archived)
    or (a.accepted_at is null) <> (p_data ? 'signedFile') then raise exception 'Invitation changed'; end if;
  insert into subbie_submissions(vendor_id,agreement_id,data)
    values(a.vendor_id,a.agreement_id,p_data) returning id into batch;
  for item in
    select d->>'file' as fid,'company' as kind from jsonb_array_elements(p_data->'documents') d
    union all
    select t->>'file',t->>'type' from jsonb_array_elements(p_data->'workers') w
      cross join lateral jsonb_array_elements(w->'tickets') t
    union all
    select p_data->>'signedFile','signed' where p_data ? 'signedFile'
  loop
    update subbie_files f set submission_id=batch
      where f.id=item.fid::uuid and f.purpose=item.kind and f.vendor_id=a.vendor_id
      and f.revision=p_revision and submission_id is null and f.created_at > now()-interval '24 hours'
      and exists(select 1 from storage.objects o where o.bucket_id='attachments' and o.name=f.path);
    if not found then raise exception 'Invalid or expired upload'; end if;
  end loop;
  return batch;
end $$;

create function public.review_subbie_batch(p_id uuid,p_accept boolean,p_reason text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  a subbie_accounts%rowtype;
  s subbie_submissions%rowtype;
  b jsonb;
  d jsonb;
  w jsonb;
  t jsonb;
  vendor_name text;
  actual_kind text;
  doc_id uuid;
  worker_key uuid;
  rec_id uuid;
  n text;
  evidence text;
begin
  if coalesce(current_app_role(),'') not in ('admin','office') then raise exception 'Office only'; end if;
  select * into s from subbie_submissions where id=p_id and status='pending' for update;
  if not found then raise exception 'This batch has already been reviewed'; end if;
  select name into vendor_name from vendors where id=s.vendor_id for update;
  select * into strict a from subbie_accounts where vendor_id=s.vendor_id for update;
  if p_accept is not true then
    if nullif(trim(p_reason),'') is null or length(p_reason)>600 then raise exception 'Give a short reason'; end if;
  else
    if exists(select 1 from vendors where id=s.vendor_id and archived) then raise exception 'Supplier is archived'; end if;
    b := s.data->'business';
    if b is not null then
      vendor_name := b->>'name';
      update vendors set name=vendor_name, abn=b->>'abn', contact_name=b->>'contact',
        email=b->>'email', phone=b->>'phone' where id=s.vendor_id;
      update workers set company=vendor_name where vendor_id=s.vendor_id and company is distinct from vendor_name;
    end if;
    for d in select value from jsonb_array_elements(s.data->'documents') loop
      actual_kind := case when d->>'kind' in ('pi','vehicle','plant') then 'other' else d->>'kind' end;
      doc_id := (d->>'replaces')::uuid;
      if doc_id is null and actual_kind <> 'licence' then
        select id into doc_id from vendor_compliance_docs where vendor_id=s.vendor_id
          and coalesce(subbie_kind,kind)=d->>'kind' order by expiry_date desc limit 1;
      end if;
      if doc_id is not null then
        update vendor_compliance_docs set reference=d->>'reference',expiry_date=(d->>'expiry')::date,
          subbie_kind=d->>'kind',subbie_file_id=(d->>'file')::uuid
          where id=doc_id and vendor_id=s.vendor_id and coalesce(subbie_kind,kind)=d->>'kind';
        if not found then raise exception 'Certificate has changed. Return for correction.'; end if;
      else
        insert into vendor_compliance_docs(vendor_id,kind,subbie_kind,reference,expiry_date,subbie_file_id)
          values(s.vendor_id,actual_kind,d->>'kind',d->>'reference',(d->>'expiry')::date,(d->>'file')::uuid);
      end if;
    end loop;
    for w in select value from jsonb_array_elements(s.data->'workers') loop
      worker_key := (w->>'id')::uuid;
      if worker_key is null then
        if exists(select 1 from workers where vendor_id=s.vendor_id and active and lower(trim(name))=lower(trim(w->>'name'))) then
          raise exception 'Worker already linked. Return and request a renewal instead.';
        end if;
        insert into workers(name,company,vendor_id) values(w->>'name',vendor_name,s.vendor_id) returning id into worker_key;
      else
        perform 1 from workers where id=worker_key and vendor_id=s.vendor_id and profile_id is null and active for update;
        if not found then raise exception 'Worker is no longer linked to this subbie'; end if;
      end if;
      for t in select value from jsonb_array_elements(w->'tickets') loop
        perform 1 from competency_types where id=(t->>'type')::uuid and id=any(a.required_types) and active;
        if not found then raise exception 'Ticket type no longer available. Return for correction.'; end if;
        select path into strict evidence from subbie_files where id=(t->>'file')::uuid and submission_id=s.id;
        -- Never put health evidence paths or filenames into the regular training register.
        if evidence like 'restricted/%' then evidence := null; end if;
        if exists(select 1 from competency_records where worker_id=worker_key
          and competency_type_id=(t->>'type')::uuid and superseded_by is null and issue_date>(t->>'issued')::date)
          then raise exception 'A newer ticket is already recorded. Return for correction.'; end if;
        n := next_number('competency')::text;
        insert into competency_records(number,worker_id,competency_type_id,issue_date,expiry_date,
          evidence_path,evidence_filename,created_by)
          values('CMP-'||lpad(n,greatest(4,length(n)),'0'),worker_key,(t->>'type')::uuid,
            (t->>'issued')::date,(t->>'expiry')::date,evidence,
            case when evidence is not null then 'Ticket.'||split_part(evidence,'.',2) end,auth.uid())
          returning id into rec_id;
        perform supersede_competency_records(worker_key,(t->>'type')::uuid,rec_id);
      end loop;
    end loop;
    update subbie_accounts set accepted_at=coalesce(accepted_at,now()),
      asbestos_cover=coalesce((s.data->>'cover')::boolean,asbestos_cover) where vendor_id=s.vendor_id;
  end if;
  update subbie_accounts set revision=gen_random_uuid() where vendor_id=s.vendor_id;
  update subbie_submissions set status=case when p_accept then 'accepted' else 'returned' end,
    reason=case when p_accept then null else trim(p_reason) end, reviewed_by=auth.uid(), reviewed_at=now()
    where id=p_id;
end $$;

-- Safe summary only. Never include bearer tokens, uploads, answers or signatures.
create function public.subbie_status_inputs(p_vendors uuid[])
returns table(vendor_id uuid, required_types uuid[], accepted boolean, cover_ok boolean, pending boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.vendor_id,a.required_types,a.accepted_at is not null,
    not a.asbestos or a.asbestos_cover is true,
    exists(select 1 from subbie_submissions s where s.vendor_id=a.vendor_id and s.status='pending')
  from subbie_accounts a where a.vendor_id=any(p_vendors)
    and current_app_role() in ('admin','office','supervisor')
$$;

-- Archiving must not silently resurrect an old invitation on restore.
create function public.revoke_archived_subbie()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  update subbie_accounts set token=null,revision=gen_random_uuid() where vendor_id=new.id;
  return new;
end $$;
create trigger subbie_archive after update of archived on public.vendors for each row
  when (new.archived and not old.archived) execute function public.revoke_archived_subbie();

revoke all on function public.reserve_subbie_file(uuid,uuid,uuid,text,text),
  public.submit_subbie_batch(uuid,uuid,jsonb), public.revoke_archived_subbie(),
  public.manage_subbie_link(uuid,text,uuid[],boolean),public.review_subbie_batch(uuid,boolean,text),
  public.subbie_status_inputs(uuid[]) from public,anon,authenticated;
grant execute on function public.reserve_subbie_file(uuid,uuid,uuid,text,text),
  public.submit_subbie_batch(uuid,uuid,jsonb) to service_role;
grant execute on function public.manage_subbie_link(uuid,text,uuid[],boolean),
  public.review_subbie_batch(uuid,boolean,text),public.subbie_status_inputs(uuid[]) to authenticated;
commit;
