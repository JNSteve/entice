-- Disposable Supabase test database ONLY, after 0085. Run as the database owner.
-- One client with sites A and B plus work that has no site. Every record's text
-- carries AAA, BBB or NNN, so a leak shows up as the wrong marker in a payload.
begin;
do $$
declare
  c uuid; a uuid; b uuid; x uuid; r record; v jsonb; t text; bad text := '';
  png constant text := 'data:image/png;base64,AAAA';
  ids jsonb := '{}';   -- marker -> {thing: id}
  mk text; site uuid; q uuid; j uuid; p uuid; o uuid; n int := 0;
  links jsonb := '{}';
begin
  insert into clients(name) values('zz client') returning id into c;
  insert into sites(client_id,name) values(c,'zz AAA') returning id into a;
  insert into sites(client_id,name) values(c,'zz BBB') returning id into b;

  foreach mk in array array['AAA','BBB','NNN'] loop
    n := n + 1;
    site := case mk when 'AAA' then a when 'BBB' then b end;
    o := null;
    insert into quotes(number,title,client_id,site_id,status,portal_published)
      values('zz-Q-'||mk,'quote '||mk,c,site,'sent',true) returning id into q;
    -- A second published quote, used for the decline attempt.
    insert into quotes(number,title,client_id,site_id,status,portal_published)
      values('zz-QD-'||mk,'quote '||mk,c,site,'sent',true) returning id into x;
    insert into jobs(number,title,client_id,site_id,status,scheduled_start,quote_id)
      values('zz-J-'||mk,'job '||mk,c,site,'completed',current_date,q) returning id into j;
    insert into projects(number,name,client_id,site_id,status,start_date)
      values('zz-P-'||mk,'project '||mk,c,site,'closed',current_date) returning id into p;
    ids := ids || jsonb_build_object(mk, jsonb_build_object('quote',q,'quote2',x,'job',j,'project',p,'site',site));

    insert into variations(project_id,number,title,status,portal_published)
      values(p,n,'variation '||mk,'submitted',true) returning id into x;
    ids := jsonb_set(ids, array[mk,'variation'], to_jsonb(x));
    insert into invoices(number,client_id,job_id,status) values('zz-I-'||mk,c,j,'sent') returning id into x;
    ids := jsonb_set(ids, array[mk,'invoice'], to_jsonb(x));
    insert into attachments(parent_type,parent_id,path,filename,kind,client_visible)
      values('job',j,'zz/'||mk,'file '||mk,'photo',true) returning id into x;
    ids := jsonb_set(ids, array[mk,'attachment'], to_jsonb(x));
    insert into daily_signoffs(job_id,date,summary) values(j,current_date,'signoff '||mk) returning id into x;
    insert into daily_signoff_lines(signoff_id,section,description,qty) values(x,'labour','line '||mk,1);
    update daily_signoffs set status='released', released_at=now() where id=x;
    ids := jsonb_set(ids, array[mk,'signoff'], to_jsonb(x));

    if site is not null then
      insert into property_compliance_items(site_id,kind,title,issue_date,review_due,evidence_path,evidence_filename)
        values(site,'asbestos_register','item '||mk,current_date,current_date,'property-compliance/'||mk,'evidence '||mk) returning id into x;
      ids := jsonb_set(ids, array[mk,'item'], to_jsonb(x));
      insert into maintenance_entries(site_id,kind,title,client_visible,status,follow_up_due)
        values(site,'repair','maintenance '||mk,true,'open',current_date) returning id into x;
      insert into attachments(parent_type,parent_id,path,filename,kind)
        values('maintenance',x,'zz/m'||mk,'mfile '||mk,'photo') returning id into x;
      ids := jsonb_set(ids, array[mk,'mfile'], to_jsonb(x));
      insert into portal_messages(client_id,site_id,sender,sender_name,body) values(c,site,'client','zz','message '||mk);
      insert into portal_requests(number,title,description,client_id,site_id) values('zz-R-'||mk,'request '||mk,'d',c,site);
    end if;
  end loop;

  insert into client_links(client_id,token) values(c,'zz-all');
  insert into client_links(client_id,token,site_ids,show_financials) values(c,'zz-a',array[a],true);
  insert into client_links(client_id,token,site_ids) values(c,'zz-both',array[a,b]);
  insert into client_links(client_id,token,scope,site_id) values(c,'zz-register','register',a);
  update client_links set show_financials = true where token = 'zz-all';
  insert into portal_uploads(client_id,site_id,client_link_id,kind,title,issue_date,path,filename)
    select c, s, l.id, 'other', 'upload '||m, current_date, 'zz', 'zz'
      from (values(a,'AAA'),(b,'BBB')) z(s,m), client_links l where l.token='zz-all';
  insert into portal_feedback(client_link_id,client_id,site_id,job_id,rating)
    select l.id, c, b, (ids->'BBB'->>'job')::uuid, 5 from client_links l where l.token='zz-a';

  -- ── Lists: which markers may appear, per link ──────────────────────────────
  for r in
    select k.token, k.want, f.fn, f.payload from (values
      ('zz-all','ABN'),('zz-a','A'),('zz-both','AB'),('zz-register','A')) k(token,want)
    cross join lateral (values
      ('sites', portal_sites(k.token)::text),
      ('works', portal_works(k.token)::text),
      ('approvals', portal_approvals(k.token)::text),
      ('requests', portal_my_requests(k.token)::text),
      ('calendar', portal_calendar(k.token,current_date-1,current_date+1)::text),
      ('signoffs', portal_signoffs(k.token)::text)) f(fn,payload)
  loop
    -- Register links get nothing from the full-scope lists.
    if r.token='zz-register' and r.fn in ('works','signoffs') then
      if r.payload is not null then bad := bad||E'\n'||r.token||' '||r.fn||' not refused'; end if;
      continue;
    end if;
    if (r.payload like '%AAA%') is distinct from true then bad := bad||E'\n'||r.token||' '||r.fn||' is missing A'; end if;
    if (r.payload like '%BBB%') is distinct from (r.want like '%B%') then bad := bad||E'\n'||r.token||' '||r.fn||' wrong for B'; end if;
    if r.fn in ('works','approvals','signoffs')
       and (r.payload like '%NNN%') is distinct from (r.want like '%N%') then bad := bad||E'\n'||r.token||' '||r.fn||' wrong for no-site work'; end if;
  end loop;

  -- ── Single records: A opens, B and no-site do not ──────────────────────────
  foreach mk in array array['AAA','BBB','NNN'] loop
    for r in
      select k.token, f.fn, f.opened from (values ('zz-a'),('zz-all')) k(token)
      cross join lateral (values
        ('job', portal_work_detail(k.token,'job',(ids->mk->>'job')::uuid) is not null),
        ('project', portal_work_detail(k.token,'project',(ids->mk->>'project')::uuid) is not null),
        ('quote pdf', portal_approval_file(k.token,'quote',(ids->mk->>'quote')::uuid) is not null),
        ('variation pdf', portal_approval_file(k.token,'variation',(ids->mk->>'variation')::uuid) is not null),
        ('invoice pdf', portal_invoice_file(k.token,(ids->mk->>'invoice')::uuid) is not null),
        ('photo', portal_file_path(k.token,'attachment',(ids->mk->>'attachment')::uuid) is not null),
        ('signoff', portal_signoff(k.token,(ids->mk->>'signoff')::uuid) is not null),
        ('signoff pdf', portal_signoff_file(k.token,(ids->mk->>'signoff')::uuid) is not null)) f(fn,opened)
    loop
      if r.opened is distinct from (r.token='zz-all' or mk='AAA') then
        bad := bad||E'\n'||r.token||' '||r.fn||' '||mk||' opened='||r.opened; end if;
    end loop;
  end loop;

  for r in
    select z.mk, f.fn, f.opened from (values ('AAA',a),('BBB',b)) z(mk,s)
    cross join lateral (values
      ('site page', portal_site_detail('zz-a',z.s) is not null),
      ('site name', portal_site_name('zz-a',z.s) is not null),
      ('messages', portal_thread('zz-a',z.s) is not null),
      ('billing', portal_billing('zz-a',z.s) is not null),
      ('uploads', portal_my_uploads('zz-a',z.s)::text like '%upload%'),
      ('evidence', portal_file_path('zz-a','item',(ids->z.mk->>'item')::uuid) is not null),
      ('maintenance photo', portal_file_path('zz-a','attachment',(ids->z.mk->>'mfile')::uuid) is not null),
      ('post message', portal_post_message('zz-a',z.s,'zz','hello') is not null),
      ('raise request', portal_submit_request('zz-a',z.s,'t','d','normal') is not null),
      ('send document', portal_submit_upload('zz-a',z.s,'other','t',current_date,null,'bad','f') is not null)
    ) f(fn,opened)
  loop
    if r.opened is distinct from (r.mk='AAA') then bad := bad||E'\n'||r.fn||' '||r.mk||' opened='||r.opened; end if;
  end loop;

  if portal_my_feedback('zz-a') <> '[]'::jsonb then bad := bad||E'\nfeedback for B listed'; end if;
  if portal_resolve_link('zz-a')->'site_ids' is distinct from jsonb_build_array(a)
    or portal_resolve_link('zz-register')->'site_ids' is distinct from jsonb_build_array(a)
    or portal_resolve_link('zz-all')->'site_ids' is distinct from 'null'::jsonb then
    bad := bad||E'\nresolve_link reports the wrong sites'; end if;
  perform portal_log_view('zz-a',b,'zz-view');
  if exists(select 1 from portal_views where path='zz-view' and site_id is not null) then bad := bad||E'\nview logged against B'; end if;

  -- ── Signing, declining, disputing and rating ───────────────────────────────
  foreach mk in array array['BBB','NNN'] loop
    if portal_accept('zz-a','quote',(ids->mk->>'quote')::uuid,'zz',png) is not null
      or portal_accept('zz-a','variation',(ids->mk->>'variation')::uuid,'zz',png) is not null
      or portal_decline('zz-a','quote',(ids->mk->>'quote2')::uuid,'zz','no') is not null
      or portal_decline('zz-a','variation',(ids->mk->>'variation')::uuid,'zz','no') is not null
      or portal_signoff_respond('zz-a',(ids->mk->>'signoff')::uuid,'zz',png) is not null
      or portal_submit_feedback('zz-a','job',(ids->mk->>'job')::uuid,5) is not null
      or portal_submit_feedback('zz-a','project',(ids->mk->>'project')::uuid,5) is not null
    then bad := bad||E'\ncould act on '||mk; end if;
  end loop;
  if exists(select 1 from quotes where client_id=c and title<>'quote AAA' and status<>'sent')
    or exists(select 1 from portal_acceptances where client_id=c)
    or exists(select 1 from daily_signoff_responses where client_id=c) then bad := bad||E'\na hidden record changed'; end if;
  if (portal_accept('zz-a','quote',(ids->'AAA'->>'quote')::uuid,'zz',png)->>'ok') is distinct from 'true'
    or (portal_accept('zz-a','variation',(ids->'AAA'->>'variation')::uuid,'zz',png)->>'ok') is distinct from 'true'
    or (portal_decline('zz-a','quote',(ids->'AAA'->>'quote2')::uuid,'zz','no')->>'ok') is distinct from 'true'
    or (portal_signoff_respond('zz-a',(ids->'AAA'->>'signoff')::uuid,'zz',png)->>'ok') is distinct from 'true'
    or (portal_submit_feedback('zz-a','job',(ids->'AAA'->>'job')::uuid,5)->>'ok') is distinct from 'true'
    or (portal_submit_feedback('zz-a','project',(ids->'AAA'->>'project')::uuid,5)->>'ok') is distinct from 'true'
  then bad := bad||E'\ncould not act on A'; end if;

  begin
    insert into client_links(client_id,token,site_ids) values(c,'zz-empty','{}');
    bad := bad||E'\nempty site list accepted';
  exception when check_violation then null; end;
  if has_function_privilege('anon','public.portal_link_covers(client_links,uuid)','execute') then bad := bad||E'\nanon can call portal_link_covers'; end if;

  if bad <> '' then raise exception 'Link isolation failed:%', bad; end if;
end $$;
rollback;
