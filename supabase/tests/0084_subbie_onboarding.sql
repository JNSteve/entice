-- Disposable Supabase test database ONLY, after 0084. Run as the database owner.
-- Requires a seeded admin. The dummy storage metadata below never touches a real file.
begin;
do $$
declare
  actor uuid;
  vendor uuid;
  other_vendor uuid;
  a subbie_accounts%rowtype;
  other_account subbie_accounts%rowtype;
  ticket uuid;
  batch uuid;
  file_id uuid;
  worker_key uuid;
  object_name text;
  payload jsonb;
  kind text;
  old_revision uuid;
  old_token uuid;
  refused boolean;
begin
  select id into strict actor from profiles where role='admin' and active limit 1;
  perform set_config('request.jwt.claim.sub', actor::text, true);
  if current_app_role() is distinct from 'admin' then raise exception 'Test identity unavailable'; end if;
  if (select count(*) from pg_catalog.pg_class
      where relnamespace = 'public'::regnamespace and relkind = 'r' and relrowsecurity
      and relname in ('subbie_agreements','subbie_accounts','subbie_submissions','subbie_files','subbie_assignments')) <> 5
    then raise exception 'Missing table or RLS disabled on an onboarding table'; end if;
  if has_function_privilege('anon','public.submit_subbie_batch(uuid,uuid,jsonb)','execute')
    or has_function_privilege('authenticated','public.reserve_subbie_file(uuid,uuid,uuid,text,text)','execute')
    or has_table_privilege('anon','public.subbie_accounts','select')
    or has_table_privilege('authenticated','public.subbie_submissions','update') then
    raise exception 'Unexpected direct grant';
  end if;
  insert into vendors(name) values('zz test') returning id into vendor;
  insert into vendors(name) values('zz other') returning id into other_vendor;
  insert into competency_types(name,category) values('zz '||vendor,'ticket') returning id into ticket;
  insert into subbie_agreements(path,sha256,created_by)
    values('subbie-agreements/'||vendor||'.pdf',repeat('a',64),actor);
  perform manage_subbie_link(vendor,'save',array[ticket],true);
  perform manage_subbie_link(other_vendor,'save',array[ticket],false);
  select * into strict a from subbie_accounts where vendor_id=vendor;
  select * into strict other_account from subbie_accounts where vendor_id=other_vendor;
  old_token := a.token;
  old_revision := a.revision;

  payload := jsonb_build_object('documents','[]'::jsonb,'workers','[]'::jsonb,'cover',false,
    'business',jsonb_build_object('name','zz accepted','abn','11000000000','contact','zz',
      'email','zz@example.com','phone','0400000000'));
  foreach kind in array array['public_liability','workers_comp','licence','signed',ticket::text] loop
    file_id := gen_random_uuid();
    object_name := reserve_subbie_file(a.token,a.revision,file_id,
      case when kind in ('signed',ticket::text) then kind else 'company' end,'pdf');
    insert into storage.objects(bucket_id,name) values('attachments',object_name);
    if kind='signed' then
      payload := payload || jsonb_build_object('signedFile',file_id);
    elsif kind=ticket::text then
      payload := payload || jsonb_build_object('workers',jsonb_build_array(jsonb_build_object(
        'name','zz Worker','tickets',jsonb_build_array(jsonb_build_object(
          'file',file_id,'issued','2025-01-01','expiry','2028-01-01','type',ticket)))));
    else
      payload := jsonb_set(payload,'{documents}',(payload->'documents') || jsonb_build_array(
        jsonb_build_object('kind',kind,'reference','zz','expiry','2028-01-01','file',file_id)));
    end if;
  end loop;

  refused := false;
  begin
    perform submit_subbie_batch(other_account.token,other_account.revision,payload);
  exception when raise_exception then refused := true;
  end;
  if not refused then raise exception 'Files crossed supplier boundary'; end if;
  batch := submit_subbie_batch(a.token,a.revision,payload);
  if exists(select 1 from workers where vendor_id=vendor)
    or exists(select 1 from vendor_compliance_docs where vendor_id=vendor)
    or (select name from vendors where id=vendor)<>'zz test' then raise exception 'Pending batch changed registers'; end if;
  perform review_subbie_batch(batch,true);
  select id into strict worker_key from workers where vendor_id=vendor and company='zz accepted';
  if (select count(*) from vendor_compliance_docs where vendor_id=vendor)<>3 or
    (select count(*) from competency_records where worker_id=worker_key)<>1 or
    (select cover_ok from subbie_status_inputs(array[vendor])) is distinct from false then
    raise exception 'Acceptance failed';
  end if;
  refused := false;
  begin
    perform review_subbie_batch(batch,true);
  exception when raise_exception then refused := true;
  end;
  if not refused then raise exception 'Duplicate review was allowed'; end if;

  select * into strict a from subbie_accounts where vendor_id=vendor;
  if a.token<>old_token or a.revision=old_revision then raise exception 'Incorrect link lifecycle'; end if;
  file_id := gen_random_uuid();
  object_name := reserve_subbie_file(a.token,a.revision,file_id,ticket::text,'pdf');
  insert into storage.objects(bucket_id,name) values('attachments',object_name);
  payload := jsonb_build_object('documents','[]'::jsonb,'workers',jsonb_build_array(jsonb_build_object(
    'id',worker_key,'name','zz Worker','tickets',jsonb_build_array(jsonb_build_object(
      'file',file_id,'issued','2026-01-01','expiry','2029-01-01','type',ticket)))));
  batch := submit_subbie_batch(a.token,a.revision,payload);
  perform review_subbie_batch(batch,true);
  if (select count(*) from competency_records where worker_id=worker_key and superseded_by is null)<>1 or
    (select count(*) from competency_records where worker_id=worker_key and superseded_by is not null)<>1 then
    raise exception 'Renewal failed to supersede previous ticket';
  end if;
  select * into strict a from subbie_accounts where vendor_id=vendor;
  batch := submit_subbie_batch(a.token,a.revision,'{"documents":[],"workers":[],"cover":true}'::jsonb);
  perform review_subbie_batch(batch,false,'zz correction');
  if (select asbestos_cover from subbie_accounts where vendor_id=vendor) is distinct from false then
    raise exception 'Return changed accepted data';
  end if;
  perform manage_subbie_link(vendor,'revoke','{}',false);
  if exists(select 1 from subbie_accounts where token=old_token) then raise exception 'Link still active'; end if;
  perform manage_subbie_link(vendor,'save',array[ticket],true);
  if exists(select 1 from subbie_accounts where vendor_id=vendor and (token is null or token=old_token)) then
    raise exception 'Replacement link not rotated';
  end if;
  update vendors set archived=true where id=vendor;
  if exists(select 1 from subbie_accounts where vendor_id=vendor and token is not null) then raise exception 'Archive left link active'; end if;
end $$;
rollback;
