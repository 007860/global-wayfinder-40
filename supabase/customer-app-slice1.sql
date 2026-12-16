-- Slice 1 (17 Dec 2026): customer registration profile, demand without
-- documents, travellers per request, itemised quotes, consent bundle.
-- DO NOT APPLY until owner merges the PR; then apply once via SQL editor.
-- Idempotent. Requires Slice 0 (app_profiles, is_b2b_admin) applied first.
--
-- Security model:
--   * anon: nothing. agent: nothing (no policy/RPC can match an agent).
--   * customer: SELECT own rows only; every write goes through a
--     SECURITY DEFINER RPC that re-checks account_type='customer'.
--   * admin (is_b2b_admin): SELECT all; quote/status writes via RPC.
--   * No direct INSERT/UPDATE/DELETE grants on any table below, so a
--     client cannot forge reference/status/advance/consent by PostgREST.

begin;

create sequence if not exists public.customer_reference_seq start with 1;

create table if not exists public.customer_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 2 and 200),
  whatsapp text check (whatsapp is null or length(whatsapp) <= 30),
  city text check (city is null or length(city) <= 100),
  email text check (email is null or length(email) <= 320),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customer_requests (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique
    default ('AB-' || lpad(nextval('public.customer_reference_seq')::text, 6, '0'))
    check (reference ~ '^AB-[0-9]{6}$'),
  customer_id uuid not null references auth.users (id) on delete cascade,
  service_type text not null check (service_type in
    ('umrah','visit_visa','air_ticket','gamca','jobs_abroad','study_germany','tour','other')),
  destination text check (destination is null or length(destination) <= 200),
  travel_date date,
  return_date date,
  travellers_count integer not null check (travellers_count between 1 and 50),
  budget_pkr numeric(14,2) check (budget_pkr is null or budget_pkr >= 0),
  notes text check (notes is null or length(notes) <= 2000),
  details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object' and length(details::text) <= 4000),
  status text not null default 'received' check (status in
    ('received','under_review','quoted','accepted','declined','expired','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (return_date is null or travel_date is null or return_date >= travel_date)
);
create index if not exists customer_requests_customer_idx
  on public.customer_requests (customer_id, created_at desc);
create index if not exists customer_requests_status_idx
  on public.customer_requests (status, created_at desc);

-- Family per request. Names + relation only: NO passport/CNIC/DOB in Slice 1.
create table if not exists public.customer_request_travellers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.customer_requests (id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) between 2 and 200),
  relation text not null check (relation in
    ('self','spouse','child','parent','sibling','other')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists customer_request_travellers_request_idx
  on public.customer_request_travellers (request_id, sort_order);

create table if not exists public.customer_quotes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.customer_requests (id) on delete cascade,
  version integer not null check (version >= 1),
  status text not null default 'sent' check (status in
    ('sent','accepted','declined','expired','superseded')),
  total_pkr numeric(14,2) not null check (total_pkr > 0),
  advance_pkr numeric(14,2) not null check (advance_pkr > 0),
  balance_pkr numeric(14,2) generated always as (total_pkr - advance_pkr) stored,
  valid_until timestamptz not null,
  hotel_makkah text check (hotel_makkah is null or length(hotel_makkah) <= 200),
  distance_makkah text check (distance_makkah is null or length(distance_makkah) <= 100),
  hotel_madinah text check (hotel_madinah is null or length(hotel_madinah) <= 200),
  distance_madinah text check (distance_madinah is null or length(distance_madinah) <= 100),
  inclusions text check (inclusions is null or length(inclusions) <= 2000),
  exclusions text check (exclusions is null or length(exclusions) <= 2000),
  notes text check (notes is null or length(notes) <= 2000),
  created_by uuid,
  sent_at timestamptz not null default now(),
  accepted_at timestamptz,
  declined_at timestamptz,
  created_at timestamptz not null default now(),
  check (total_pkr >= advance_pkr),
  unique (request_id, version)
);
create index if not exists customer_quotes_request_idx
  on public.customer_quotes (request_id, version desc);

create table if not exists public.customer_quote_lines (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.customer_quotes (id) on delete cascade,
  label text not null check (length(btrim(label)) between 2 and 200),
  detail text check (detail is null or length(detail) <= 500),
  amount_pkr numeric(14,2) not null check (amount_pkr >= 0),
  sort_order integer not null default 0
);
create index if not exists customer_quote_lines_quote_idx
  on public.customer_quote_lines (quote_id, sort_order);

-- Consent bundle accepted before quote accept / advance stage (Option C).
create table if not exists public.customer_consents (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users (id) on delete cascade,
  request_id uuid not null references public.customer_requests (id) on delete cascade,
  quote_id uuid not null unique references public.customer_quotes (id) on delete cascade,
  consent_version text not null default 'slice1-v1',
  refund_option_c_ack boolean not null check (refund_option_c_ack),
  visa_no_guarantee_ack boolean not null check (visa_no_guarantee_ack),
  privacy_ack boolean not null check (privacy_ack),
  accepted_at timestamptz not null default now()
);
create index if not exists customer_consents_customer_idx
  on public.customer_consents (customer_id, accepted_at desc);

-- Helpers -----------------------------------------------------------------
create or replace function public.is_customer()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.app_profiles
    where user_id = auth.uid() and account_type = 'customer');
$$;
revoke execute on function public.is_customer() from public, anon;
grant execute on function public.is_customer() to authenticated, service_role;

-- Auth trigger: explicit customer registration only; dual metadata = neither.
create or replace function public.handle_customer_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(new.raw_user_meta_data ->> 'account_type','') <> 'customer'
     or (new.raw_user_meta_data ? 'agency_name') then
    return new;
  end if;
  insert into public.app_profiles (user_id, account_type, display_name)
  values (new.id, 'customer',
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name','')),''))
  on conflict (user_id) do nothing;
  insert into public.customer_profiles (user_id, full_name, whatsapp, city, email)
  values (new.id,
    coalesce(nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name','')),''),'Customer'),
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'whatsapp','')),''),
    nullif(btrim(coalesce(new.raw_user_meta_data ->> 'city','')),''),
    coalesce(new.email,''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_customer_new_user() from public, anon, authenticated;
drop trigger if exists on_auth_user_created_customer on auth.users;
create trigger on_auth_user_created_customer
  after insert on auth.users
  for each row execute function public.handle_customer_new_user();

-- RPCs (only write path) ---------------------------------------------------
create or replace function public.ensure_customer_profile(
  p_full_name text, p_whatsapp text default null, p_city text default null)
returns public.customer_profiles
language plpgsql security definer set search_path = ''
as $$
declare v_type text; v_row public.customer_profiles;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.b2b_agents where user_id = auth.uid()) then
    raise exception 'partner_account';
  end if;
  select account_type into v_type from public.app_profiles where user_id = auth.uid();
  if v_type is not null and v_type <> 'customer' then
    raise exception 'partner_account';
  end if;
  insert into public.app_profiles (user_id, account_type, display_name)
  values (auth.uid(), 'customer', nullif(btrim(coalesce(p_full_name,'')),''))
  on conflict (user_id) do nothing;
  insert into public.customer_profiles (user_id, full_name, whatsapp, city, email)
  values (auth.uid(),
    coalesce(nullif(btrim(coalesce(p_full_name,'')),''),'Customer'),
    nullif(btrim(coalesce(p_whatsapp,'')),''),
    nullif(btrim(coalesce(p_city,'')),''),
    coalesce((select email from auth.users where id = auth.uid()),''))
  on conflict (user_id) do update set
    full_name = excluded.full_name,
    whatsapp = coalesce(excluded.whatsapp, public.customer_profiles.whatsapp),
    city = coalesce(excluded.city, public.customer_profiles.city),
    updated_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.submit_customer_request(
  p_service_type text, p_destination text, p_travel_date date,
  p_return_date date, p_budget_pkr numeric, p_notes text, p_travellers jsonb,
  p_details jsonb default '{}'::jsonb)
returns public.customer_requests
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests; v_count integer; v_item jsonb; v_i integer := 0;
begin
  if not public.is_customer() then raise exception 'customer_only'; end if;
  if jsonb_typeof(p_travellers) <> 'array' then raise exception 'travellers_required'; end if;
  if p_details is null or jsonb_typeof(p_details) <> 'object'
     or length(p_details::text) > 4000 then raise exception 'bad_details'; end if;
  v_count := jsonb_array_length(p_travellers);
  if v_count < 1 or v_count > 50 then raise exception 'travellers_required'; end if;
  if (select count(*) from public.customer_requests
      where customer_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited';
  end if;
  insert into public.customer_requests
    (customer_id, service_type, destination, travel_date, return_date,
     travellers_count, budget_pkr, notes, details)
  values (auth.uid(), p_service_type,
    nullif(btrim(coalesce(p_destination,'')),''),
    p_travel_date, p_return_date, v_count, p_budget_pkr,
    nullif(btrim(coalesce(p_notes,'')),''), p_details)
  returning * into v_req;
  for v_item in select * from jsonb_array_elements(p_travellers) loop
    v_i := v_i + 1;
    insert into public.customer_request_travellers
      (request_id, full_name, relation, sort_order)
    values (v_req.id, btrim(coalesce(v_item ->> 'full_name','')),
      coalesce(nullif(v_item ->> 'relation',''),'other'), v_i);
  end loop;
  return v_req;
end;
$$;

create or replace function public.admin_set_customer_request_status(
  p_request_id uuid, p_status text)
returns public.customer_requests
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  if p_status not in ('under_review','cancelled') then raise exception 'bad_status'; end if;
  update public.customer_requests set status = p_status, updated_at = now()
  where id = p_request_id
    and status in ('received','under_review','quoted')
  returning * into v_req;
  if v_req.id is null then raise exception 'request_not_found_or_locked'; end if;
  return v_req;
end;
$$;

create or replace function public.admin_send_customer_quote(
  p_request_id uuid, p_lines jsonb, p_valid_until timestamptz,
  p_hotel_makkah text, p_distance_makkah text,
  p_hotel_madinah text, p_distance_madinah text,
  p_inclusions text, p_exclusions text, p_notes text)
returns public.customer_quotes
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests; v_quote public.customer_quotes;
  v_total numeric(14,2); v_advance numeric(14,2); v_item jsonb; v_i integer := 0;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  select * into v_req from public.customer_requests where id = p_request_id for update;
  if v_req.id is null then raise exception 'request_not_found'; end if;
  if v_req.status not in ('received','under_review','quoted','declined','expired') then
    raise exception 'request_locked';
  end if;
  if p_valid_until is null or p_valid_until <= now() then raise exception 'bad_validity'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) < 1 then
    raise exception 'lines_required';
  end if;
  select coalesce(sum((e ->> 'amount_pkr')::numeric),0) into v_total
  from jsonb_array_elements(p_lines) e;
  v_advance := 70000 * v_req.travellers_count;  -- system-computed, never typed
  if v_total < v_advance then raise exception 'total_below_advance'; end if;
  update public.customer_quotes set status = 'superseded'
  where request_id = p_request_id and status = 'sent';
  insert into public.customer_quotes
    (request_id, version, total_pkr, advance_pkr, valid_until,
     hotel_makkah, distance_makkah, hotel_madinah, distance_madinah,
     inclusions, exclusions, notes, created_by)
  values (p_request_id,
    coalesce((select max(version) from public.customer_quotes
              where request_id = p_request_id),0) + 1,
    v_total, v_advance, p_valid_until,
    nullif(btrim(coalesce(p_hotel_makkah,'')),''),
    nullif(btrim(coalesce(p_distance_makkah,'')),''),
    nullif(btrim(coalesce(p_hotel_madinah,'')),''),
    nullif(btrim(coalesce(p_distance_madinah,'')),''),
    nullif(btrim(coalesce(p_inclusions,'')),''),
    nullif(btrim(coalesce(p_exclusions,'')),''),
    nullif(btrim(coalesce(p_notes,'')),''), auth.uid())
  returning * into v_quote;
  for v_item in select * from jsonb_array_elements(p_lines) loop
    v_i := v_i + 1;
    insert into public.customer_quote_lines (quote_id, label, detail, amount_pkr, sort_order)
    values (v_quote.id, btrim(coalesce(v_item ->> 'label','')),
      nullif(btrim(coalesce(v_item ->> 'detail','')),''),
      coalesce((v_item ->> 'amount_pkr')::numeric,0), v_i);
  end loop;
  update public.customer_requests set status = 'quoted', updated_at = now()
  where id = p_request_id;
  return v_quote;
end;
$$;

create or replace function public.accept_customer_quote(
  p_quote_id uuid, p_refund_ack boolean,
  p_visa_ack boolean, p_privacy_ack boolean)
returns public.customer_quotes
language plpgsql security definer set search_path = ''
as $$
declare v_quote public.customer_quotes; v_req public.customer_requests;
begin
  if not public.is_customer() then raise exception 'customer_only'; end if;
  if not (coalesce(p_refund_ack,false) and coalesce(p_visa_ack,false)
          and coalesce(p_privacy_ack,false)) then
    raise exception 'consent_required';
  end if;
  select q.* into v_quote from public.customer_quotes q
  join public.customer_requests r on r.id = q.request_id
  where q.id = p_quote_id and r.customer_id = auth.uid() for update of q;
  if v_quote.id is null then raise exception 'quote_not_found'; end if;
  if v_quote.status <> 'sent' then raise exception 'quote_not_open'; end if;
  -- Expired quotes cannot be accepted (UI shows Expired by valid_until;
  -- admin re-quote supersedes it). No status write here: raising would
  -- roll it back anyway.
  if v_quote.valid_until <= now() then raise exception 'quote_expired'; end if;
  select * into v_req from public.customer_requests where id = v_quote.request_id;
  insert into public.customer_consents
    (customer_id, request_id, quote_id,
     refund_option_c_ack, visa_no_guarantee_ack, privacy_ack)
  values (auth.uid(), v_req.id, v_quote.id, true, true, true)
  on conflict (quote_id) do nothing;
  update public.customer_quotes
  set status = 'accepted', accepted_at = now() where id = p_quote_id
  returning * into v_quote;
  update public.customer_requests set status = 'accepted', updated_at = now()
  where id = v_req.id;
  return v_quote;
end;
$$;

create or replace function public.decline_customer_quote(p_quote_id uuid)
returns public.customer_quotes
language plpgsql security definer set search_path = ''
as $$
declare v_quote public.customer_quotes;
begin
  if not public.is_customer() then raise exception 'customer_only'; end if;
  update public.customer_quotes q set status = 'declined', declined_at = now()
  from public.customer_requests r
  where q.id = p_quote_id and r.id = q.request_id
    and r.customer_id = auth.uid() and q.status = 'sent'
  returning q.* into v_quote;
  if v_quote.id is null then raise exception 'quote_not_open'; end if;
  update public.customer_requests set status = 'declined', updated_at = now()
  where id = v_quote.request_id;
  return v_quote;
end;
$$;

revoke execute on function public.ensure_customer_profile(text,text,text) from public, anon;
revoke execute on function public.submit_customer_request(text,text,date,date,numeric,text,jsonb,jsonb) from public, anon;
revoke execute on function public.admin_set_customer_request_status(uuid,text) from public, anon;
revoke execute on function public.admin_send_customer_quote(uuid,jsonb,timestamptz,text,text,text,text,text,text,text) from public, anon;
revoke execute on function public.accept_customer_quote(uuid,boolean,boolean,boolean) from public, anon;
revoke execute on function public.decline_customer_quote(uuid) from public, anon;
grant execute on function public.ensure_customer_profile(text,text,text) to authenticated;
grant execute on function public.submit_customer_request(text,text,date,date,numeric,text,jsonb,jsonb) to authenticated;
grant execute on function public.admin_set_customer_request_status(uuid,text) to authenticated;
grant execute on function public.admin_send_customer_quote(uuid,jsonb,timestamptz,text,text,text,text,text,text,text) to authenticated;
grant execute on function public.accept_customer_quote(uuid,boolean,boolean,boolean) to authenticated;
grant execute on function public.decline_customer_quote(uuid) to authenticated;

-- RLS: SELECT-only for authenticated; writes only via RPCs above. --------
do $$
declare t text;
begin
  foreach t in array array['customer_profiles','customer_requests',
    'customer_request_travellers','customer_quotes','customer_quote_lines',
    'customer_consents'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

drop policy if exists "customer profiles: own or admin" on public.customer_profiles;
create policy "customer profiles: own or admin" on public.customer_profiles
  for select to authenticated
  using ((user_id = auth.uid() and public.is_customer()) or public.is_b2b_admin());

drop policy if exists "customer requests: own or admin" on public.customer_requests;
create policy "customer requests: own or admin" on public.customer_requests
  for select to authenticated
  using ((customer_id = auth.uid() and public.is_customer()) or public.is_b2b_admin());

drop policy if exists "request travellers: own or admin" on public.customer_request_travellers;
create policy "request travellers: own or admin" on public.customer_request_travellers
  for select to authenticated
  using (public.is_b2b_admin() or exists (
    select 1 from public.customer_requests r
    where r.id = request_id and r.customer_id = auth.uid() and public.is_customer()));

drop policy if exists "customer quotes: own or admin" on public.customer_quotes;
create policy "customer quotes: own or admin" on public.customer_quotes
  for select to authenticated
  using (public.is_b2b_admin() or exists (
    select 1 from public.customer_requests r
    where r.id = request_id and r.customer_id = auth.uid() and public.is_customer()));

drop policy if exists "quote lines: own or admin" on public.customer_quote_lines;
create policy "quote lines: own or admin" on public.customer_quote_lines
  for select to authenticated
  using (public.is_b2b_admin() or exists (
    select 1 from public.customer_quotes q
    join public.customer_requests r on r.id = q.request_id
    where q.id = quote_id and r.customer_id = auth.uid() and public.is_customer()));

drop policy if exists "customer consents: own or admin" on public.customer_consents;
create policy "customer consents: own or admin" on public.customer_consents
  for select to authenticated
  using ((customer_id = auth.uid() and public.is_customer()) or public.is_b2b_admin());

commit;
