-- 0082: enquiries from the public website (the ecr.com.au contact form).
--
-- The public can WRITE one row through submit_website_enquiry() and can read
-- nothing. Admin and office read and manage the list at /enquiries.
--
-- The anon key is public, so the function is callable from anywhere, not only
-- from the site's server action. It therefore re-validates everything and
-- carries its own caps:
--   * 5 per sender (p_source_hash, a salted hash of the network address) per
--     hour. A direct caller can vary the hash, so this only stops ordinary
--     repeat submissions through the form.
--   * 30 in any 24 hours across all senders. This is the real flood limit.
--     When it trips the form tells visitors to phone instead.
--
-- Spec: docs/superpowers/specs/2026-11-28-public-website-design.md
-- Numbers 0080 and 0081 belong to branches that are built but not yet merged.

create table website_enquiries (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,           -- ENQ-0001 via next_number('enquiry')
  name text not null check (char_length(name) between 1 and 120),
  company text check (company is null or char_length(company) <= 160),
  phone text check (phone is null or char_length(phone) <= 40),
  email text check (email is null or char_length(email) <= 200),
  service text not null default 'other'
    check (service in ('asbestos','demolition','civil','contaminated_land','hazmat','other')),
  location text check (location is null or char_length(location) <= 160),
  message text not null check (char_length(message) between 1 and 4000),
  status text not null default 'new'
    check (status in ('new','contacted','quoted','closed','spam')),
  office_note text check (office_note is null or char_length(office_note) <= 2000),
  quote_id uuid references quotes(id) on delete set null,
  handled_by uuid references profiles(id),
  -- Rate limiting only. Never selected by the office UI.
  source_hash text check (source_hash is null or char_length(source_hash) <= 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint website_enquiries_reachable check (phone is not null or email is not null)
);
create index website_enquiries_created_idx on website_enquiries (created_at desc);
create index website_enquiries_status_idx on website_enquiries (status);
create index website_enquiries_source_idx on website_enquiries (source_hash, created_at desc);

alter table website_enquiries enable row level security;

-- Admin and office manage. Supervisors and field: nothing. No INSERT policy
-- for anyone: the only way in is submit_website_enquiry().
create policy website_enquiries_select_admin_office on website_enquiries
  for select to authenticated
  using (current_app_role() in ('admin','office'));
create policy website_enquiries_update_admin_office on website_enquiries
  for update to authenticated
  using (current_app_role() in ('admin','office'))
  with check (current_app_role() in ('admin','office'));
create policy website_enquiries_delete_admin on website_enquiries
  for delete to authenticated
  using (current_app_role() = 'admin');

-- Standard edit trail (0030). INSERT records name, status and number only;
-- the message itself never reaches audit_log.
create trigger website_enquiries_audit
  after insert or update or delete on website_enquiries
  for each row execute function audit_whs();

insert into sequences (key, next_value) values ('enquiry', 1)
on conflict (key) do nothing;

create function submit_website_enquiry(
  p_name text,
  p_company text,
  p_phone text,
  p_email text,
  p_service text,
  p_location text,
  p_message text,
  p_source_hash text
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_name text := trim(coalesce(p_name, ''));
  v_company text := nullif(trim(coalesce(p_company, '')), '');
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
  v_email text := nullif(trim(coalesce(p_email, '')), '');
  v_service text := coalesce(nullif(trim(coalesce(p_service, '')), ''), 'other');
  v_location text := nullif(trim(coalesce(p_location, '')), '');
  v_message text := trim(coalesce(p_message, ''));
  v_hash text := nullif(left(trim(coalesce(p_source_hash, '')), 64), '');
  v_number text;
  v_id uuid;
begin
  if v_name = '' or char_length(v_name) > 120
     or v_message = '' or char_length(v_message) > 4000
     or char_length(coalesce(v_company, '')) > 160
     or char_length(coalesce(v_phone, '')) > 40
     or char_length(coalesce(v_email, '')) > 200
     or char_length(coalesce(v_location, '')) > 160
     or (v_phone is null and v_email is null)
     or (v_email is not null
         and v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')
     or v_service not in
        ('asbestos','demolition','civil','contaminated_land','hazmat','other')
  then
    return jsonb_build_object('error', 'invalid');
  end if;

  if v_hash is not null and (
       select count(*) from website_enquiries
        where source_hash = v_hash
          and created_at > now() - interval '1 hour') >= 5 then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  if (select count(*) from website_enquiries
       where created_at > now() - interval '24 hours') >= 30 then
    return jsonb_build_object('error', 'rate_limited');
  end if;

  v_number := 'ENQ-' || lpad(next_number('enquiry')::text, 4, '0');

  insert into website_enquiries
    (number, name, company, phone, email, service, location, message, source_hash)
  values
    (v_number, v_name, v_company, v_phone, v_email, v_service, v_location,
     v_message, v_hash)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'number', v_number, 'id', v_id);
end $$;

revoke execute on function
  submit_website_enquiry(text, text, text, text, text, text, text, text)
  from public;
grant execute on function
  submit_website_enquiry(text, text, text, text, text, text, text, text)
  to anon, authenticated;

insert into supabase_migrations.schema_migrations (version, name, statements) values
  ('20261128090000', '0082_website_enquiries', array['see supabase/migrations/0082_website_enquiries.sql'])
on conflict (version) do nothing;
