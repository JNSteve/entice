-- 0085: choose which of a client's sites a portal link shows.
--
--   client_links.site_ids — null = every site the client has, including ones
--   added later (all links issued before this). Otherwise only those sites.
--
-- One rule, portal_link_covers(), is applied by every portal function that
-- returns or changes client data. Work, quotes, variations and invoices with
-- no site are hidden on a restricted link. Register links (QR posters) now
-- also cover only their own site here, not just in the page.
--
-- Function bodies are otherwise unchanged from the live definitions.
begin;

alter table client_links add column site_ids uuid[];
alter table client_links add constraint client_links_site_ids_not_empty
  check (site_ids is null or cardinality(site_ids) > 0);

create function portal_link_covers(l client_links, p_site uuid) returns boolean
language sql stable set search_path = public as $$
  select case
    when l.scope = 'register' then coalesce(p_site = l.site_id, false)
    when l.site_ids is null then true
    else coalesce(p_site = any (l.site_ids), false)
  end;
$$;
revoke all on function portal_link_covers(client_links, uuid) from public, anon, authenticated;

create or replace function portal_accept(
  p_token text, p_kind text, p_id uuid,
  p_signer_name text, p_signature text, p_ip text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  v_signer text := left(trim(coalesce(p_signer_name, '')), 120);
  v_number text;
  v_client uuid;
  v_ip inet;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  if p_kind not in ('quote','variation') then return null; end if;

  if v_signer = ''
     or coalesce(p_signature, '') not like 'data:image/png;base64,%'
     or char_length(p_signature) > 140000 then
    return jsonb_build_object('error', 'invalid');
  end if;

  begin
    v_ip := nullif(trim(coalesce(p_ip, '')), '')::inet;
  exception when others then
    v_ip := null;
  end;

  if p_kind = 'quote' then
    select q.number, q.client_id into v_number, v_client
      from quotes q
     where q.id = p_id and q.client_id = l.client_id and portal_link_covers(l, q.site_id) and q.portal_published;
    if v_number is null then return null; end if;

    -- Atomic status guard — mirrors setQuoteStatus (sent → accepted).
    update quotes set status = 'accepted', decided_at = now()
     where id = p_id and status = 'sent';
    if not found then return jsonb_build_object('error', 'not_acceptable'); end if;
  else
    select 'VO-' || v.number::text, p.client_id into v_number, v_client
      from variations v
      join projects p on p.id = v.project_id
     where v.id = p_id and p.client_id = l.client_id and portal_link_covers(l, p.site_id) and v.portal_published;
    if v_number is null then return null; end if;

    -- Atomic status guard — mirrors setVariationStatus (submitted → approved).
    update variations set status = 'approved', decided_at = now()
     where id = p_id and status = 'submitted';
    if not found then return jsonb_build_object('error', 'not_acceptable'); end if;
  end if;

  insert into portal_acceptances
    (kind, target_id, client_id, client_link_id, action, signer_name,
     signature_data, ip)
  values (p_kind, p_id, v_client, l.id, 'accepted', v_signer, p_signature, v_ip);

  return jsonb_build_object('ok', true, 'number', v_number);
end $$;

create or replace function portal_decline(
  p_token text, p_kind text, p_id uuid, p_signer_name text, p_reason text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  v_signer text := left(trim(coalesce(p_signer_name, '')), 120);
  v_reason text := trim(coalesce(p_reason, ''));
  v_client uuid;
  v_number text;
  v_status text;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  if p_kind not in ('quote','variation') then return null; end if;

  if v_signer = '' or v_reason = '' or char_length(v_reason) > 1000 then
    return jsonb_build_object('error', 'invalid');
  end if;

  if p_kind = 'quote' then
    select q.number, q.client_id, q.status into v_number, v_client, v_status
      from quotes q
     where q.id = p_id and q.client_id = l.client_id and portal_link_covers(l, q.site_id) and q.portal_published;
  else
    select 'VO-' || v.number::text, p.client_id, v.status
      into v_number, v_client, v_status
      from variations v
      join projects p on p.id = v.project_id
     where v.id = p_id and p.client_id = l.client_id and portal_link_covers(l, p.site_id) and v.portal_published;
  end if;
  if v_number is null then return null; end if;

  -- Only pending items can be declined, and only once (accept wins).
  if (p_kind = 'quote' and v_status <> 'sent')
     or (p_kind = 'variation' and v_status <> 'submitted')
     or exists (select 1 from portal_acceptances a
                 where a.kind = p_kind and a.target_id = p_id) then
    return jsonb_build_object('error', 'not_acceptable');
  end if;

  insert into portal_acceptances
    (kind, target_id, client_id, client_link_id, action, signer_name, reason)
  values (p_kind, p_id, v_client, l.id, 'declined', v_signer, v_reason);

  return jsonb_build_object('ok', true, 'number', v_number);
end $$;

create or replace function portal_approval_file(p_token text, p_kind text, p_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  v_number text;
  v_site uuid;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  if p_kind = 'quote' then
    select q.number, q.site_id into v_number, v_site
      from quotes q
     where q.id = p_id and q.client_id = l.client_id and portal_link_covers(l, q.site_id)
       and q.portal_published and q.status in ('sent','accepted','lost');
  elsif p_kind = 'variation' then
    select 'VO-' || v.number::text, p.site_id into v_number, v_site
      from variations v
      join projects p on p.id = v.project_id
     where v.id = p_id and p.client_id = l.client_id and portal_link_covers(l, p.site_id)
       and v.portal_published and v.status in ('submitted','approved','rejected');
  end if;

  if v_number is null then return null; end if;

  insert into portal_views (client_link_id, site_id, path)
  values (l.id, v_site, left('download:approval:' || p_kind || ':' || p_id::text, 300));

  return jsonb_build_object('number', v_number);
end $$;

create or replace function portal_approvals(p_token text, p_site uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
  v_pending jsonb;
  v_decided jsonb;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  with quote_items as (
    select 'quote' as kind, q.id, q.number, q.title,
           s.name as context, q.site_id,
           (select round(coalesce(sum(round(ql.qty * ql.unit_sell, 2)), 0)
                   * (1 + q.gst_rate / 100), 2)
              from quote_lines ql where ql.quote_id = q.id) as amount,
           true as gst_inclusive,
           to_char(coalesce(q.sent_at, q.created_at) at time zone 'Australia/Brisbane',
                   'YYYY-MM-DD') as item_date,
           q.status, 'sent' as signable_status,
           q.decided_at
    from quotes q
    left join sites s on s.id = q.site_id
    where q.client_id = l.client_id and portal_link_covers(l, q.site_id)
      and q.portal_published
      and (p_site is null or q.site_id = p_site)
  ),
  variation_items as (
    select 'variation' as kind, v.id,
           'VO-' || v.number::text as number, v.title,
           p.number || ' — ' || p.name as context, p.site_id,
           v.sell_amount as amount,
           false as gst_inclusive,
           to_char(coalesce(v.submitted_at, v.created_at) at time zone 'Australia/Brisbane',
                   'YYYY-MM-DD') as item_date,
           v.status, 'submitted' as signable_status,
           v.decided_at
    from variations v
    join projects p on p.id = v.project_id
    where p.client_id = l.client_id and portal_link_covers(l, p.site_id)
      and v.portal_published
      and (p_site is null or p.site_id = p_site)
  ),
  items as (
    select * from quote_items union all select * from variation_items
  )
  select
    coalesce((select jsonb_agg(jsonb_build_object(
        'kind', i.kind, 'id', i.id, 'number', i.number, 'title', i.title,
        'context', i.context, 'site_id', i.site_id, 'amount', i.amount,
        'gst_inclusive', i.gst_inclusive, 'date', i.item_date)
        order by i.item_date desc, i.number)
      from items i
      where i.status = i.signable_status
        and not exists (select 1 from portal_acceptances a
                         where a.kind = i.kind and a.target_id = i.id)
    ), '[]'::jsonb),
    coalesce((select jsonb_agg(d order by d->>'signed_on' desc nulls last, d->>'number')
      from (
        -- Signed through the portal
        select jsonb_build_object(
          'kind', i.kind, 'id', i.id, 'number', i.number, 'title', i.title,
          'context', i.context, 'site_id', i.site_id, 'amount', i.amount,
          'gst_inclusive', i.gst_inclusive, 'date', i.item_date,
          'action', a.action, 'signer_name', a.signer_name,
          'signed_on', to_char(a.signed_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'),
          'source', 'portal') as d
        from items i
        join lateral (
          select * from portal_acceptances a
          where a.kind = i.kind and a.target_id = i.id
          order by a.action = 'accepted' desc, a.signed_at desc
          limit 1
        ) a on true
        union all
        -- Decided in the office (accepted/lost, approved/rejected) with no
        -- portal signature — still the client's record.
        select jsonb_build_object(
          'kind', i.kind, 'id', i.id, 'number', i.number, 'title', i.title,
          'context', i.context, 'site_id', i.site_id, 'amount', i.amount,
          'gst_inclusive', i.gst_inclusive, 'date', i.item_date,
          'action', case when i.status in ('accepted','approved') then 'accepted' else 'declined' end,
          'signer_name', null,
          'signed_on', to_char(i.decided_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'),
          'source', 'office')
        from items i
        where i.status in ('accepted','lost','approved','rejected')
          and not exists (select 1 from portal_acceptances a
                           where a.kind = i.kind and a.target_id = i.id)
      ) x
    ), '[]'::jsonb)
  into v_pending, v_decided;

  return jsonb_build_object('pending', v_pending, 'decided', v_decided);
end $$;

create or replace function portal_billing(p_token text, p_site uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
begin
  l := portal_live_link(p_token);
  if l.id is null or not l.show_financials then return null; end if;

  if not exists (select 1 from sites where id = p_site and client_id = l.client_id
      and portal_link_covers(l, p_site)) then
    return null;
  end if;

  return coalesce((
    select jsonb_agg(row_j order by row_j->>'date' desc, row_j->>'number')
    from (
      select jsonb_build_object(
        'kind', 'invoice',
        'id', i.id,
        'number', i.number,
        'context', j.number || ' — ' || j.title,
        'date', i.issue_date,
        'amount', (select round(coalesce(sum(round(il.qty * il.unit_sell, 2)), 0)
                          * (1 + i.gst_rate / 100), 2)
                     from invoice_lines il where il.invoice_id = i.id),
        'status', i.status,
        'pay_url', case when i.status = 'sent' then i.xero_online_url else null end) as row_j
      from invoices i
      join jobs j on j.id = i.job_id and j.site_id = p_site
      where i.client_id = l.client_id
        and i.status in ('sent','paid')

      union all

      select jsonb_build_object(
        'kind', 'claim',
        'id', c.id,
        'number', p.number || ' · Claim ' || c.number::text,
        'context', p.number || ' — ' || p.name,
        'date', c.reference_date,
        'amount', c.total_inc_gst,
        'status', c.status,
        'pay_url', null) as row_j
      from claims c
      join projects p on p.id = c.project_id
        and p.site_id = p_site and p.client_id = l.client_id
      where c.status in ('submitted','certified','paid')
    ) rows
  ), '[]'::jsonb);
end $$;

create or replace function portal_post_message(
  p_token text, p_site uuid, p_name text, p_body text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  v_name text := left(trim(coalesce(p_name, '')), 120);
  v_body text := trim(coalesce(p_body, ''));
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  if not exists (select 1 from sites where id = p_site and client_id = l.client_id
      and portal_link_covers(l, p_site)) then
    return null;
  end if;

  if v_name = '' or v_body = '' or char_length(v_body) > 2000 then
    return jsonb_build_object('error', 'invalid');
  end if;

  if (select count(*) from portal_messages
       where client_link_id = l.id
         and sender = 'client'
         and created_at > now() - interval '1 hour') >= 20 then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  insert into portal_messages
    (client_id, site_id, client_link_id, sender, sender_name, body,
     read_by_client, read_by_office)
  values (l.client_id, p_site, l.id, 'client', v_name, v_body, true, false);

  return jsonb_build_object('ok', true);
end $$;

create or replace function portal_submit_request(
  p_token text, p_site uuid, p_title text, p_description text,
  p_urgency text, p_photo_paths text[] default '{}',
  p_compliance_item uuid default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  v_title text := left(trim(coalesce(p_title, '')), 200);
  v_desc text := trim(coalesce(p_description, ''));
  v_paths text[] := coalesce(p_photo_paths, '{}');
  v_prefix text;
  v_path text;
  v_number text;
  v_id uuid;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  if not exists (select 1 from sites where id = p_site and client_id = l.client_id
      and portal_link_covers(l, p_site)) then
    return null;
  end if;

  if p_compliance_item is not null and not exists (
    select 1 from property_compliance_items
    where id = p_compliance_item and site_id = p_site
  ) then
    return null;
  end if;

  if v_title = '' or v_desc = '' or char_length(v_desc) > 4000
     or p_urgency not in ('low','normal','high','urgent')
     or coalesce(array_length(v_paths, 1), 0) > 5 then
    return jsonb_build_object('error', 'invalid');
  end if;

  v_prefix := 'portal-requests/' || l.id::text || '/';
  foreach v_path in array v_paths loop
    if v_path not like v_prefix || '%' or position('..' in v_path) > 0 then
      return jsonb_build_object('error', 'invalid');
    end if;
  end loop;

  if (select count(*) from portal_requests
       where client_link_id = l.id
         and created_at > now() - interval '24 hours') >= 10 then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  v_number := 'REQ-' || lpad(next_number('portal_request')::text, 4, '0');

  insert into portal_requests
    (number, client_id, site_id, client_link_id, title, description,
     urgency, photo_paths, compliance_item_id)
  values (v_number, l.client_id, p_site, l.id, v_title, v_desc,
          p_urgency, v_paths, p_compliance_item)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'number', v_number, 'id', v_id);
end $$;

create or replace function portal_submit_upload(
  p_token text, p_site uuid, p_kind text, p_title text,
  p_issue_date date, p_review_due date, p_path text, p_filename text,
  p_content_type text default null, p_size bigint default null,
  p_notes text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  v_title text := left(trim(coalesce(p_title, '')), 200);
  v_prefix text;
  v_id uuid;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  if not exists (select 1 from sites where id = p_site and client_id = l.client_id
      and portal_link_covers(l, p_site)) then
    return null;
  end if;

  if v_title = '' or p_issue_date is null
     or p_kind not in ('asbestos_register','asbestos_mgmt_plan','hazmat_survey',
                       'clearance_certificate','air_monitoring','contaminated_land','other') then
    return jsonb_build_object('error', 'invalid');
  end if;

  v_prefix := 'portal-uploads/' || l.id::text || '/';
  if p_path not like v_prefix || '%' or position('..' in p_path) > 0 then
    return jsonb_build_object('error', 'invalid');
  end if;

  if (select count(*) from portal_uploads
       where client_link_id = l.id
         and created_at > now() - interval '24 hours') >= 10 then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  insert into portal_uploads
    (client_id, site_id, client_link_id, kind, title, issue_date, review_due,
     notes, path, filename, content_type, size)
  values (l.client_id, p_site, l.id, p_kind, v_title, p_issue_date, p_review_due,
          nullif(left(trim(coalesce(p_notes,'')), 2000), ''), p_path, p_filename,
          p_content_type, p_size)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id);
end $$;

create or replace function portal_thread(p_token text, p_site uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  v_thread jsonb;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  if not exists (select 1 from sites where id = p_site and client_id = l.client_id
      and portal_link_covers(l, p_site)) then
    return null;
  end if;

  update portal_messages
     set read_by_client = true
   where client_id = l.client_id and site_id = p_site
     and sender = 'office' and not read_by_client;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', m.id,
      'sender', m.sender,
      'sender_name', case when m.sender = 'office'
        then coalesce(pr.full_name, 'Office') else m.sender_name end,
      'body', m.body,
      'created_at', m.created_at)
      order by m.created_at, m.id), '[]'::jsonb)
    into v_thread
    from portal_messages m
    left join profiles pr on pr.id = m.sender_profile_id
   where m.client_id = l.client_id and m.site_id = p_site;

  return v_thread;
end $$;

create or replace function portal_log_view(p_token text, p_site uuid, p_path text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  v_site uuid := null;
begin
  l := portal_live_link(p_token);
  if l.id is null then return; end if;

  if p_site is not null then
    select id into v_site from sites where id = p_site and client_id = l.client_id
      and portal_link_covers(l, p_site);
  end if;

  insert into portal_views (client_link_id, site_id, path)
  values (l.id, v_site, left(coalesce(p_path, ''), 300));
end $$;

create or replace function portal_site_detail(p_token text, p_site uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
  s sites%rowtype;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  select * into s from sites
   where id = p_site and client_id = l.client_id
      and portal_link_covers(l, p_site);
  if not found then return null; end if;

  return jsonb_build_object(
    'site', jsonb_build_object(
      'id', s.id, 'name', s.name, 'address', s.address,
      'suburb', s.suburb, 'state', s.state, 'postcode', s.postcode),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', i.id, 'kind', i.kind, 'title', i.title,
        'issue_date', i.issue_date, 'review_due', i.review_due,
        'notes', i.notes,
        'filename', coalesce(i.evidence_filename, d.filename),
        'has_file', (i.evidence_path is not null or d.file_path is not null))
        order by i.kind, i.issue_date desc)
      from property_compliance_items i
      left join documents d on d.id = i.document_id
      where i.site_id = s.id and i.status = 'active'
    ), '[]'::jsonb),
    'maintenance', case when l.scope = 'full' then coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'kind', m.kind, 'title', m.title,
        'description', m.description,
        'done_at', m.done_at,
        'status', m.status,
        'follow_up', m.follow_up,
        'follow_up_due', m.follow_up_due,
        'job_number', j.number, 'project_number', p.number,
        'attachments', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', a.id, 'filename', a.filename, 'kind', a.kind,
            'content_type', a.content_type, 'caption', a.caption)
            order by a.created_at)
          from attachments a
          where a.parent_type = 'maintenance' and a.parent_id = m.id
        ), '[]'::jsonb))
        order by m.done_at desc, m.created_at desc)
      from maintenance_entries m
      left join jobs j on j.id = m.job_id
      left join projects p on p.id = m.project_id
      where m.site_id = s.id and m.client_visible
    ), '[]'::jsonb) else '[]'::jsonb end,
    'jobs', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', j.id, 'number', j.number, 'title', j.title, 'status', j.status,
        'scheduled_start', j.scheduled_start, 'scheduled_end', j.scheduled_end,
        'completed_on', to_char(j.completed_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'),
        'attachments', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', a.id, 'filename', a.filename, 'kind', a.kind,
            'content_type', a.content_type, 'caption', a.caption,
            'size', a.size,
            'created_at', a.created_at,
            'created_on', to_char(a.created_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'))
            order by a.created_at desc)
          from attachments a
          where a.parent_type = 'job' and a.parent_id = j.id and a.client_visible
        ), '[]'::jsonb))
        order by j.created_at desc)
      from jobs j
      where j.site_id = s.id and j.status not in ('quote','lost') and not j.archived
    ), '[]'::jsonb),
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'number', p.number, 'name', p.name, 'status', p.status,
        'start_date', p.start_date,
        'practical_completion_date', p.practical_completion_date,
        'progress_pct', (
          select round(
            sum(t.progress_pct * (t.end_date - t.start_date + 1))
            / nullif(sum(t.end_date - t.start_date + 1), 0))
          from programme_tasks t
          where t.project_id = p.id
        ),
        'attachments', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', a.id, 'filename', a.filename, 'kind', a.kind,
            'content_type', a.content_type, 'caption', a.caption,
            'size', a.size,
            'created_at', a.created_at,
            'created_on', to_char(a.created_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'))
            order by a.created_at desc)
          from attachments a
          where a.client_visible
            and ((a.parent_type = 'project' and a.parent_id = p.id)
              or (a.parent_type = 'diary' and a.parent_id in
                    (select d.id from diaries d where d.project_id = p.id)))
        ), '[]'::jsonb))
        order by p.created_at desc)
      from projects p
      where p.site_id = s.id and not p.archived
    ), '[]'::jsonb));
end $$;

create or replace function portal_calendar(p_token text, p_from date, p_to date)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  if p_from is null or p_to is null
     or p_to < p_from
     or p_to - p_from > 400 then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(ev order by ev->>'date', ev->>'kind')
    from (
      select jsonb_build_object(
        'kind', 'compliance',
        'date', i.review_due,
        'site_id', s.id, 'site_name', s.name,
        'item_id', i.id, 'item_kind', i.kind, 'title', i.title) as ev
      from property_compliance_items i
      join sites s on s.id = i.site_id and s.client_id = l.client_id and portal_link_covers(l, s.id)
      where i.status = 'active'
        and i.review_due between p_from and p_to

      union all

      -- Open maintenance follow-ups (e.g. permanent repair due after a
      -- make-safe). Full-scope links only — register links never see these.
      select jsonb_build_object(
        'kind', 'maintenance',
        'date', m.follow_up_due,
        'site_id', s.id, 'site_name', s.name,
        'item_id', m.id, 'item_kind', m.kind, 'title', m.title) as ev
      from maintenance_entries m
      join sites s on s.id = m.site_id and s.client_id = l.client_id and portal_link_covers(l, s.id)
      where l.scope = 'full'
        and m.status = 'open' and m.client_visible
        and m.follow_up_due between p_from and p_to

      union all

      select jsonb_build_object(
        'kind', 'work', 'edge', e.edge, 'date', e.d,
        'site_id', s.id, 'site_name', s.name,
        'work_type', 'job', 'number', j.number, 'title', j.title,
        'status', j.status)
      from jobs j
      join sites s on s.id = j.site_id and s.client_id = l.client_id and portal_link_covers(l, s.id)
      cross join lateral (values
        (j.scheduled_start, 'start'), (j.scheduled_end, 'finish')
      ) as e(d, edge)
      where j.status not in ('quote','lost')
        and e.d between p_from and p_to

      union all

      select jsonb_build_object(
        'kind', 'work', 'edge', e.edge, 'date', e.d,
        'site_id', s.id, 'site_name', s.name,
        'work_type', 'project', 'number', p.number, 'title', p.name,
        'status', p.status)
      from projects p
      join sites s on s.id = p.site_id and s.client_id = l.client_id and portal_link_covers(l, s.id)
      cross join lateral (values
        (p.start_date, 'start'), (p.practical_completion_date, 'finish')
      ) as e(d, edge)
      where e.d between p_from and p_to
    ) events
  ), '[]'::jsonb);
end $$;

create or replace function portal_file_path(p_token text, p_kind text, p_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  v_path text;
  v_filename text;
  v_site uuid;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  if p_kind = 'item' then
    select coalesce(i.evidence_path, d.file_path),
           coalesce(i.evidence_filename, d.filename, i.title),
           i.site_id
      into v_path, v_filename, v_site
      from property_compliance_items i
      join sites s on s.id = i.site_id and s.client_id = l.client_id
        and portal_link_covers(l, s.id)
      left join documents d on d.id = i.document_id
     where i.id = p_id and i.status = 'active';
  elsif p_kind = 'attachment' then
    select a.path, a.filename,
           coalesce(j.site_id, p.site_id, dp.site_id, m.site_id)
      into v_path, v_filename, v_site
      from attachments a
      left join jobs j on a.parent_type = 'job' and j.id = a.parent_id
      left join projects p on a.parent_type = 'project' and p.id = a.parent_id
      left join diaries d on a.parent_type = 'diary' and d.id = a.parent_id
      left join projects dp on dp.id = d.project_id
      left join maintenance_entries m on a.parent_type = 'maintenance' and m.id = a.parent_id
      left join sites ms on ms.id = m.site_id
     where a.id = p_id
       and portal_link_covers(l, coalesce(j.site_id, p.site_id, dp.site_id, m.site_id))
       and (
         (a.parent_type in ('job','project','diary') and a.client_visible
           and coalesce(j.client_id, p.client_id, dp.client_id) = l.client_id)
         or (a.parent_type = 'maintenance' and m.client_visible and l.scope = 'full'
           and ms.client_id = l.client_id)
       );
  end if;

  if v_path is null then return null; end if;

  insert into portal_views (client_link_id, site_id, path)
  values (l.id, v_site, left('download:' || p_kind || ':' || p_id::text, 300));

  return jsonb_build_object('path', v_path, 'filename', v_filename);
end $$;

create or replace function portal_invoice_file(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  v_number text;
begin
  l := portal_live_link(p_token);
  if l.id is null or not l.show_financials then return null; end if;

  select i.number into v_number
  from invoices i
  where i.id = p_id
    and i.client_id = l.client_id
    and portal_link_covers(l, (select j.site_id from jobs j where j.id = i.job_id))
    and i.status in ('sent','paid');
  if v_number is null then return null; end if;

  insert into portal_views (client_link_id, site_id, path)
  values (l.id, null, left('file:invoice:' || v_number, 300));

  return jsonb_build_object('ok', true, 'number', v_number);
end $$;

create or replace function portal_my_feedback(p_token text, p_site uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'job_id', f.job_id,
      'project_id', f.project_id,
      'rating', f.rating)
      order by f.created_at desc)
    from portal_feedback f
    where f.client_link_id = l.id
      and portal_link_covers(l, f.site_id)
      and (p_site is null or f.site_id = p_site)
  ), '[]'::jsonb);
end $$;

create or replace function portal_my_requests(p_token text, p_site uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', r.id,
      'number', r.number,
      'site_id', r.site_id,
      'site_name', s.name,
      'title', r.title,
      'description', r.description,
      'urgency', r.urgency,
      'status', r.status,
      'scheduled_for', r.scheduled_for,
      'scheduled_note', r.scheduled_note,
      'photo_count', coalesce(array_length(r.photo_paths, 1), 0),
      'created_at', r.created_at)
      order by r.created_at desc)
    from portal_requests r
    join sites s on s.id = r.site_id
    where r.client_id = l.client_id and portal_link_covers(l, r.site_id)
      and (p_site is null or r.site_id = p_site)
  ), '[]'::jsonb);
end $$;

create or replace function portal_my_uploads(p_token text, p_site uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', u.id, 'kind', u.kind, 'title', u.title, 'status', u.status,
      'issue_date', u.issue_date, 'review_due', u.review_due,
      'review_note', u.review_note, 'created_at', u.created_at
    ) order by u.created_at desc)
    from portal_uploads u
    where u.client_id = l.client_id and u.site_id = p_site
      and portal_link_covers(l, u.site_id)
      and u.status in ('pending','rejected')
  ), '[]'::jsonb);
end $$;

create or replace function portal_resolve_link(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
  v_client_name text;
  s settings%rowtype;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  select name into v_client_name from clients where id = l.client_id;
  select * into s from settings where id = 1;

  return jsonb_build_object(
    'client_id', l.client_id,
    'client_name', v_client_name,
    'label', l.label,
    'company_name', coalesce(s.company_name, 'Entice'),
    'logo_path', s.logo_path,
    'company_phone', s.phone,
    'company_email', s.email,
    'company_address', s.address,
    'company_abn', s.abn,
    'show_financials', l.show_financials,
    'scope', l.scope,
    'site_id', l.site_id,
    -- Sites this link may show; null = all of the client's sites.
    'site_ids', case when l.scope = 'register' then array[l.site_id] else l.site_ids end);
end $$;

create or replace function portal_signoff(p_token text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
  s daily_signoffs;
  v_client uuid;
  v_number text;
  v_title text;
  v_site text;
  v_replaced uuid;
begin
  l := portal_live_link(p_token);
  if l.id is null or coalesce(l.scope, 'full') <> 'full' then return null; end if;

  select * into s from daily_signoffs where id = p_id and status <> 'draft';
  if s.id is null then return null; end if;

  if s.job_id is not null then
    select j.client_id, j.number, j.title, si.name into v_client, v_number, v_title, v_site
      from jobs j left join sites si on si.id = j.site_id
     where j.id = s.job_id and not j.archived;
  else
    select p.client_id, p.number, p.name, si.name into v_client, v_number, v_title, v_site
      from projects p left join sites si on si.id = p.site_id
     where p.id = s.project_id and not p.archived;
  end if;
  if v_client is distinct from l.client_id
     or not portal_link_covers(l, case when s.job_id is not null
          then (select j.site_id from jobs j where j.id = s.job_id)
          else (select p.site_id from projects p where p.id = s.project_id) end) then return null; end if;

  -- Newest non-draft later version of the same day (follows v1, v2, v3...).
  if s.status = 'superseded' then
    select d.id into v_replaced from daily_signoffs d
     where coalesce(d.job_id, d.project_id) = coalesce(s.job_id, s.project_id)
       and d.date = s.date and d.version > s.version and d.status <> 'draft'
     order by d.version desc limit 1;
  end if;

  return jsonb_build_object(
    'id', s.id,
    'kind', case when s.job_id is not null then 'job' else 'project' end,
    'work_id', coalesce(s.job_id, s.project_id),
    'work_number', v_number, 'work_title', v_title, 'site_name', v_site,
    'date', s.date, 'version', s.version, 'status', s.status,
    'summary', s.summary,
    'released_on', to_char(s.released_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'),
    'replaced_by', v_replaced,
    'lines', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', dl.id, 'section', dl.section, 'description', dl.description,
          'qty', dl.qty, 'unit', dl.unit, 'detail', dl.detail,
          'scope_label', dl.scope_label)
        order by dl.sort, dl.id)
      from daily_signoff_lines dl where dl.signoff_id = s.id
    ), '[]'::jsonb),
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', a.id, 'filename', a.filename, 'kind', a.kind,
          'content_type', a.content_type, 'caption', a.caption,
          'size', a.size, 'created_at', a.created_at,
          'created_on', to_char(a.created_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'))
        order by a.created_at)
      from attachments a
      where a.id = any(s.photo_ids) and a.client_visible
    ), '[]'::jsonb),
    'response', (
      select jsonb_build_object(
          'signer_name', r.signer_name,
          'signed_on', to_char(r.signed_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'),
          'disputes', r.disputes)
      from daily_signoff_responses r where r.signoff_id = s.id));
end $$;

create or replace function portal_signoff_file(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  s daily_signoffs;
  v_client uuid;
  v_number text;
  v_site uuid;
begin
  l := portal_live_link(p_token);
  if l.id is null or coalesce(l.scope, 'full') <> 'full' then return null; end if;

  select * into s from daily_signoffs where id = p_id and status <> 'draft';
  if s.id is null then return null; end if;

  if s.job_id is not null then
    select client_id, number, site_id into v_client, v_number, v_site from jobs
     where id = s.job_id and not archived;
  else
    select client_id, number, site_id into v_client, v_number, v_site from projects
     where id = s.project_id and not archived;
  end if;
  if v_client is distinct from l.client_id
     or not portal_link_covers(l, case when s.job_id is not null
          then (select j.site_id from jobs j where j.id = s.job_id)
          else (select p.site_id from projects p where p.id = s.project_id) end) then return null; end if;

  insert into portal_views (client_link_id, site_id, path)
  values (l.id, v_site, left('download:signoff:' || p_id::text, 300));

  return jsonb_build_object('number', v_number);
end $$;

create or replace function portal_signoff_respond(
  p_token text, p_id uuid, p_signer_name text, p_signature text,
  p_disputes jsonb default '[]'::jsonb, p_ip text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  s daily_signoffs;
  v_signer text := left(trim(coalesce(p_signer_name, '')), 120);
  v_disputes jsonb := coalesce(p_disputes, '[]'::jsonb);
  v_client uuid;
  v_number text;
  v_ip inet;
  v_status text;
  d jsonb;
  v_seen uuid[] := '{}';
  v_line uuid;
  v_qty numeric;
begin
  l := portal_live_link(p_token);
  if l.id is null or coalesce(l.scope, 'full') <> 'full' then return null; end if;

  -- Row lock: concurrent submits queue here and the loser sees the new status.
  select * into s from daily_signoffs where id = p_id for update;
  if s.id is null then return null; end if;

  if s.job_id is not null then
    select client_id, number into v_client, v_number from jobs
     where id = s.job_id and not archived;
  else
    select client_id, number into v_client, v_number from projects
     where id = s.project_id and not archived;
  end if;
  if v_client is distinct from l.client_id
     or not portal_link_covers(l, case when s.job_id is not null
          then (select j.site_id from jobs j where j.id = s.job_id)
          else (select p.site_id from projects p where p.id = s.project_id) end) then return null; end if;

  if v_signer = ''
     or coalesce(p_signature, '') not like 'data:image/png;base64,%'
     or char_length(p_signature) > 140000
     or jsonb_typeof(v_disputes) <> 'array'
     or jsonb_array_length(v_disputes) > 500 then
    return jsonb_build_object('error', 'invalid');
  end if;

  -- Every dispute: a line of THIS sheet (once), a non-negative figure and a
  -- reason. Rebuilt into a clean array so nothing extra is stored.
  for d in select * from jsonb_array_elements(v_disputes) loop
    begin
      v_line := (d ->> 'line_id')::uuid;
      v_qty := (d ->> 'client_qty')::numeric;
    exception when others then
      return jsonb_build_object('error', 'invalid');
    end;
    if v_line is null or v_qty is null or v_qty < 0 or v_qty > 999999999
       or v_line = any(v_seen)
       or char_length(trim(coalesce(d ->> 'reason', ''))) not between 1 and 500
       or not exists (select 1 from daily_signoff_lines dl
                       where dl.id = v_line and dl.signoff_id = s.id) then
      return jsonb_build_object('error', 'invalid');
    end if;
    v_seen := v_seen || v_line;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object(
      'line_id', (e ->> 'line_id')::uuid,
      'client_qty', (e ->> 'client_qty')::numeric,
      'reason', trim(e ->> 'reason'))), '[]'::jsonb)
    into v_disputes
    from jsonb_array_elements(v_disputes) e;

  v_status := case when jsonb_array_length(v_disputes) = 0 then 'signed' else 'disputed' end;

  begin
    v_ip := nullif(trim(coalesce(p_ip, '')), '')::inet;
  exception when others then
    v_ip := null;
  end;

  -- Only a released sheet can be answered, once (row is locked above).
  if s.status <> 'released' then
    return jsonb_build_object('error', 'not_acceptable');
  end if;

  -- Response first: the freeze trigger only lets the status move to
  -- signed/disputed when a matching response exists.
  insert into daily_signoff_responses
    (signoff_id, client_id, client_link_id, signer_name, signature_data, disputes, ip)
  values (s.id, v_client, l.id, v_signer, p_signature, v_disputes, v_ip);

  update daily_signoffs set status = v_status where id = s.id;

  return jsonb_build_object('ok', true, 'number', v_number, 'status', v_status);
end $$;

create or replace function portal_signoffs(
  p_token text, p_kind text default null, p_id uuid default null
) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
begin
  l := portal_live_link(p_token);
  if l.id is null or coalesce(l.scope, 'full') <> 'full' then return null; end if;

  return coalesce((
    select jsonb_agg(x.item order by x.d desc, x.num)
    from (
      select jsonb_build_object(
          'id', s.id,
          'kind', case when s.job_id is not null then 'job' else 'project' end,
          'work_id', coalesce(s.job_id, s.project_id),
          'work_number', coalesce(j.number, p.number),
          'work_title', coalesce(j.title, p.name),
          'date', s.date, 'version', s.version, 'status', s.status,
          'released_on', to_char(s.released_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'),
          'line_count', (select count(*) from daily_signoff_lines dl where dl.signoff_id = s.id),
          'signer_name', r.signer_name,
          'signed_on', to_char(r.signed_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'),
          'dispute_count', coalesce(jsonb_array_length(r.disputes), 0)
        ) as item,
        s.date as d,
        coalesce(j.number, p.number) as num
      from daily_signoffs s
      left join jobs j on j.id = s.job_id
      left join projects p on p.id = s.project_id
      left join daily_signoff_responses r on r.signoff_id = s.id
      where s.status in ('released','signed','disputed')
        and coalesce(j.client_id, p.client_id) = l.client_id
        and portal_link_covers(l, coalesce(j.site_id, p.site_id))
        and not coalesce(j.archived, p.archived, false)
        and (p_kind is null
          or (p_kind = 'job' and s.job_id = p_id)
          or (p_kind = 'project' and s.project_id = p_id))
    ) x
  ), '[]'::jsonb);
end $$;

create or replace function portal_site_name(p_token text, p_site uuid) returns text
language sql stable security definer set search_path = public as $$
  select s.name
  from portal_live_link(p_token) l
  join sites s on s.id = p_site and s.client_id = l.client_id
    and portal_link_covers(l::client_links, s.id)
  where l.id is not null;
$$;

create or replace function portal_sites(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
  v_sites jsonb;
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  select coalesce(jsonb_agg(site_row order by site_row->>'name'), '[]'::jsonb)
    into v_sites
    from (
      select jsonb_build_object(
        'id', s.id,
        'name', s.name,
        'address', s.address,
        'suburb', s.suburb,
        'state', s.state,
        'postcode', s.postcode,
        'review_dues', coalesce((
          select jsonb_agg(i.review_due)
          from property_compliance_items i
          where i.site_id = s.id and i.status = 'active'
        ), '[]'::jsonb),
        'open_works',
          (select count(*) from jobs j
            where j.site_id = s.id and j.status in ('scheduled','in_progress'))
          + (select count(*) from projects p
              where p.site_id = s.id and p.status <> 'closed')
      ) as site_row
      from sites s
      where s.client_id = l.client_id and portal_link_covers(l, s.id)
    ) rows;

  return v_sites;
end $$;

create or replace function portal_submit_feedback(
  p_token text, p_kind text, p_id uuid, p_rating int, p_comment text default null
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l client_links;
  v_site uuid;
  v_comment text := nullif(trim(coalesce(p_comment, '')), '');
begin
  l := portal_live_link(p_token);
  if l.id is null then return null; end if;

  if p_kind not in ('job','project') then return null; end if;

  if p_rating is null or p_rating < 1 or p_rating > 5
     or char_length(coalesce(v_comment, '')) > 2000 then
    return jsonb_build_object('error', 'invalid');
  end if;

  if p_kind = 'job' then
    select j.site_id into v_site
      from jobs j
      join sites s on s.id = j.site_id and s.client_id = l.client_id and portal_link_covers(l, s.id)
     where j.id = p_id and j.status in ('completed','invoiced','paid');
  else
    select p.site_id into v_site
      from projects p
      join sites s on s.id = p.site_id and s.client_id = l.client_id and portal_link_covers(l, s.id)
     where p.id = p_id and p.status = 'closed';
  end if;
  if v_site is null then return null; end if;

  if (select count(*) from portal_feedback
       where client_link_id = l.id
         and created_at > now() - interval '24 hours') >= 10 then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  if exists (select 1 from portal_feedback
              where client_link_id = l.id
                and ((p_kind = 'job' and job_id = p_id)
                  or (p_kind = 'project' and project_id = p_id))) then
    return jsonb_build_object('error', 'already');
  end if;

  insert into portal_feedback
    (client_link_id, client_id, site_id, job_id, project_id, rating, comment)
  values (
    l.id, l.client_id, v_site,
    case when p_kind = 'job' then p_id end,
    case when p_kind = 'project' then p_id end,
    p_rating, v_comment
  );

  return jsonb_build_object('ok', true);
end $$;

create or replace function portal_work_detail(p_token text, p_kind text, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
  v jsonb;
begin
  l := portal_live_link(p_token);
  if l.id is null or coalesce(l.scope, 'full') <> 'full' then return null; end if;

  if p_kind = 'job' then
    select jsonb_build_object(
      'kind', 'job', 'id', j.id, 'number', j.number, 'title', j.title,
      'status', j.status, 'description', j.description,
      'site_id', j.site_id, 'site_name', s.name,
      'site_address', nullif(concat_ws(', ', s.address, s.suburb, s.state, s.postcode), ''),
      'from', j.scheduled_start, 'to', j.scheduled_end,
      'completed_on', to_char(j.completed_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'),
      'progress_pct', null,
      'quote', case when q.id is null then null else jsonb_build_object(
        'id', q.id, 'number', q.number, 'status', q.status,
        'decided', (select a.action from portal_acceptances a
                     where a.kind = 'quote' and a.target_id = q.id
                     order by a.action = 'accepted' desc, a.signed_at desc limit 1)) end,
      'attachments', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', a.id, 'filename', a.filename, 'kind', a.kind,
          'content_type', a.content_type, 'caption', a.caption,
          'size', a.size, 'created_at', a.created_at,
          'created_on', to_char(a.created_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'))
          order by a.created_at desc)
        from attachments a
        where a.parent_type = 'job' and a.parent_id = j.id and a.client_visible
      ), '[]'::jsonb))
    into v
    from jobs j
    left join sites s on s.id = j.site_id
    left join quotes q on q.id = j.quote_id and q.portal_published and portal_link_covers(l, q.site_id)
    where j.id = p_id and j.client_id = l.client_id and portal_link_covers(l, j.site_id)
      and j.status not in ('quote','lost') and not j.archived;
  elsif p_kind = 'project' then
    select jsonb_build_object(
      'kind', 'project', 'id', p.id, 'number', p.number, 'title', p.name,
      'status', p.status, 'description', p.description,
      'site_id', p.site_id, 'site_name', s.name,
      'site_address', nullif(concat_ws(', ', s.address, s.suburb, s.state, s.postcode), ''),
      'from', p.start_date, 'to', p.practical_completion_date,
      'completed_on', p.practical_completion_date,
      'progress_pct', (
        select round(
          sum(t.progress_pct * (t.end_date - t.start_date + 1))
          / nullif(sum(t.end_date - t.start_date + 1), 0))
        from programme_tasks t where t.project_id = p.id),
      'quote', case when q.id is null then null else jsonb_build_object(
        'id', q.id, 'number', q.number, 'status', q.status,
        'decided', (select a.action from portal_acceptances a
                     where a.kind = 'quote' and a.target_id = q.id
                     order by a.action = 'accepted' desc, a.signed_at desc limit 1)) end,
      'attachments', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', a.id, 'filename', a.filename, 'kind', a.kind,
          'content_type', a.content_type, 'caption', a.caption,
          'size', a.size, 'created_at', a.created_at,
          'created_on', to_char(a.created_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'))
          order by a.created_at desc)
        from attachments a
        where a.client_visible
          and ((a.parent_type = 'project' and a.parent_id = p.id)
            or (a.parent_type = 'diary' and a.parent_id in
                  (select d.id from diaries d where d.project_id = p.id)))
      ), '[]'::jsonb))
    into v
    from projects p
    left join sites s on s.id = p.site_id
    left join quotes q on q.id = p.quote_id and q.portal_published and portal_link_covers(l, q.site_id)
    where p.id = p_id and p.client_id = l.client_id and portal_link_covers(l, p.site_id) and not p.archived;
  end if;

  return v;
end $$;

create or replace function portal_works(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  l client_links;
begin
  l := portal_live_link(p_token);
  if l.id is null or coalesce(l.scope, 'full') <> 'full' then return null; end if;

  return coalesce((
    select jsonb_agg(w - 'sort_date' order by w->>'sort_date' desc nulls last, w->>'number')
    from (
      select jsonb_build_object(
        'kind', 'job', 'id', j.id, 'number', j.number, 'title', j.title,
        'status', j.status,
        'site_id', j.site_id, 'site_name', s.name,
        'from', j.scheduled_start, 'to', j.scheduled_end,
        'completed_on', to_char(j.completed_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'),
        'progress_pct', null,
        'photo_count', (select count(*) from attachments a
                         where a.parent_type = 'job' and a.parent_id = j.id
                           and a.client_visible and a.kind = 'photo'),
        'doc_count', (select count(*) from attachments a
                       where a.parent_type = 'job' and a.parent_id = j.id
                         and a.client_visible and a.kind in ('document','pdf')
                         and coalesce(a.caption, '') <> 'Handover pack'),
        'has_handover', exists (select 1 from attachments a
                                 where a.parent_type = 'job' and a.parent_id = j.id
                                   and a.client_visible and a.kind <> 'photo'
                                   and a.caption = 'Handover pack'),
        'quote_id', q.id, 'quote_number', q.number,
        'sort_date', coalesce(j.scheduled_start::text,
                              to_char(j.created_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'))
      ) as w
      from jobs j
      left join sites s on s.id = j.site_id
      left join quotes q on q.id = j.quote_id and q.portal_published and portal_link_covers(l, q.site_id)
      where j.client_id = l.client_id and portal_link_covers(l, j.site_id)
        and j.status not in ('quote','lost') and not j.archived

      union all

      select jsonb_build_object(
        'kind', 'project', 'id', p.id, 'number', p.number, 'title', p.name,
        'status', p.status,
        'site_id', p.site_id, 'site_name', s.name,
        'from', p.start_date, 'to', p.practical_completion_date,
        'completed_on', p.practical_completion_date,
        'progress_pct', (
          select round(
            sum(t.progress_pct * (t.end_date - t.start_date + 1))
            / nullif(sum(t.end_date - t.start_date + 1), 0))
          from programme_tasks t where t.project_id = p.id),
        'photo_count', (select count(*) from attachments a
                         where a.client_visible and a.kind = 'photo'
                           and ((a.parent_type = 'project' and a.parent_id = p.id)
                             or (a.parent_type = 'diary' and a.parent_id in
                                   (select d.id from diaries d where d.project_id = p.id)))),
        'doc_count', (select count(*) from attachments a
                       where a.parent_type = 'project' and a.parent_id = p.id
                         and a.client_visible and a.kind in ('document','pdf')
                         and coalesce(a.caption, '') <> 'Handover pack'),
        'has_handover', exists (select 1 from attachments a
                                 where a.parent_type = 'project' and a.parent_id = p.id
                                   and a.client_visible and a.kind <> 'photo'
                                   and a.caption = 'Handover pack'),
        'quote_id', q.id, 'quote_number', q.number,
        'sort_date', coalesce(p.start_date::text,
                              to_char(p.created_at at time zone 'Australia/Brisbane', 'YYYY-MM-DD'))
      ) as w
      from projects p
      left join sites s on s.id = p.site_id
      left join quotes q on q.id = p.quote_id and q.portal_published and portal_link_covers(l, q.site_id)
      where p.client_id = l.client_id and portal_link_covers(l, p.site_id) and not p.archived
    ) x
  ), '[]'::jsonb);
end $$;

insert into supabase_migrations.schema_migrations (version, name, statements) values
  ('20261222090000', '0085_client_link_sites', array['see supabase/migrations/0085_client_link_sites.sql'])
on conflict (version) do nothing;

commit;
