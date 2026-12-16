-- Slice 4 (17 Dec 2026): Flight Day Mode data, reminders seen,
-- in-app support chat, customer reviews.
-- DO NOT APPLY until owner merges the PR; then apply once.
-- Idempotent. Requires Slice 0 + 1 + 2 + 3 applied first.
--
-- Security model (same as earlier slices):
--   * customer: SELECT own rows only (is_customer + owns request),
--     writes ONLY through security-definer RPCs below.
--   * admin (is_b2b_admin): SELECT all, reply/moderate via RPC.
--   * agent / anon: nothing — no policies, no grants, RPCs re-check
--     role and raise customer_only / admin_only.
--   * No WhatsApp flow: support lives inside the app, tied to the
--     request reference so trip details attach automatically.
-- Flight Day Mode opens in the app on the flight day (from
-- flight_departure_at, falling back to customer_requests.travel_date)
-- and stays open until return/completed; flight_day_preview lets the
-- admin open it early for a customer (customer can also preview
-- locally in the app without any database change).

begin;

-- 1. Flight Day fields on trip details -------------------------------------
alter table public.customer_trip_details
  add column if not exists flight_departure_at timestamptz,
  add column if not exists flight_return_at timestamptz,
  add column if not exists leave_home_at timestamptz,
  add column if not exists return_leave_hotel_at timestamptz,
  add column if not exists flight_number text
    check (flight_number is null or length(flight_number) <= 50),
  add column if not exists route_from text
    check (route_from is null or length(route_from) <= 100),
  add column if not exists route_to text
    check (route_to is null or length(route_to) <= 100),
  add column if not exists airport_name text
    check (airport_name is null or length(airport_name) <= 200),
  add column if not exists terminal text
    check (terminal is null or length(terminal) <= 100),
  add column if not exists baggage_info text
    check (baggage_info is null or length(baggage_info) <= 200),
  add column if not exists flight_day_preview boolean not null default false;

-- 2. Reminders: customer can mark seen --------------------------------------
alter table public.customer_reminders
  add column if not exists seen_at timestamptz;

-- 3. Support chat ------------------------------------------------------------
create table if not exists public.customer_support_messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.customer_requests (id) on delete cascade,
  customer_id uuid not null,
  sender text not null check (sender in ('customer','admin')),
  category text not null default 'general'
    check (category in ('general','hotel','transport','health',
                        'lost_document','flight')),
  body text not null check (length(btrim(body)) between 1 and 2000),
  read_at timestamptz,
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists customer_support_request_idx
  on public.customer_support_messages (request_id, created_at);
create index if not exists customer_support_unread_idx
  on public.customer_support_messages (sender, read_at)
  where read_at is null;

-- 4. Reviews (one per request, after return/completion) ---------------------
create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique
    references public.customer_requests (id) on delete cascade,
  customer_id uuid not null,
  rating integer not null check (rating between 1 and 5),
  body text check (body is null or length(btrim(body)) <= 2000),
  status text not null default 'submitted'
    check (status in ('submitted','published','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists customer_reviews_status_idx
  on public.customer_reviews (status, created_at desc);

-- 5. RPCs (RPC-only writes) ---------------------------------------------------

-- Admin saves trip details incl. Flight Day fields. Replaces the
-- Slice 3 version (same signature); auto-reminders kept, plus a
-- return-day reminder when a return date exists.
create or replace function public.admin_set_trip_details(
  p_request_id uuid, p_details jsonb)
returns public.customer_trip_details
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests; v_row public.customer_trip_details;
  v_day timestamptz; v_ret timestamptz;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  select * into v_req from public.customer_requests where id = p_request_id;
  if v_req.id is null then raise exception 'request_not_found'; end if;
  insert into public.customer_trip_details as t
    (request_id, hotel_makkah, hotel_makkah_address, hotel_makkah_maps_url,
     hotel_madinah, hotel_madinah_address, hotel_madinah_maps_url,
     driver_name, driver_phone, driver_vehicle, flight_info,
     daily_program, emergency_note,
     flight_departure_at, flight_return_at, leave_home_at,
     return_leave_hotel_at, flight_number, route_from, route_to,
     airport_name, terminal, baggage_info, flight_day_preview, updated_by)
  values (p_request_id,
    nullif(btrim(coalesce(p_details->>'hotel_makkah','')),''),
    nullif(btrim(coalesce(p_details->>'hotel_makkah_address','')),''),
    nullif(btrim(coalesce(p_details->>'hotel_makkah_maps_url','')),''),
    nullif(btrim(coalesce(p_details->>'hotel_madinah','')),''),
    nullif(btrim(coalesce(p_details->>'hotel_madinah_address','')),''),
    nullif(btrim(coalesce(p_details->>'hotel_madinah_maps_url','')),''),
    nullif(btrim(coalesce(p_details->>'driver_name','')),''),
    nullif(btrim(coalesce(p_details->>'driver_phone','')),''),
    nullif(btrim(coalesce(p_details->>'driver_vehicle','')),''),
    nullif(btrim(coalesce(p_details->>'flight_info','')),''),
    nullif(btrim(coalesce(p_details->>'daily_program','')),''),
    nullif(btrim(coalesce(p_details->>'emergency_note','')),''),
    nullif(p_details->>'flight_departure_at','')::timestamptz,
    nullif(p_details->>'flight_return_at','')::timestamptz,
    nullif(p_details->>'leave_home_at','')::timestamptz,
    nullif(p_details->>'return_leave_hotel_at','')::timestamptz,
    nullif(btrim(coalesce(p_details->>'flight_number','')),''),
    nullif(btrim(coalesce(p_details->>'route_from','')),''),
    nullif(btrim(coalesce(p_details->>'route_to','')),''),
    nullif(btrim(coalesce(p_details->>'airport_name','')),''),
    nullif(btrim(coalesce(p_details->>'terminal','')),''),
    nullif(btrim(coalesce(p_details->>'baggage_info','')),''),
    coalesce((p_details->>'flight_day_preview')::boolean, false),
    auth.uid())
  on conflict (request_id) do update set
    hotel_makkah = excluded.hotel_makkah,
    hotel_makkah_address = excluded.hotel_makkah_address,
    hotel_makkah_maps_url = excluded.hotel_makkah_maps_url,
    hotel_madinah = excluded.hotel_madinah,
    hotel_madinah_address = excluded.hotel_madinah_address,
    hotel_madinah_maps_url = excluded.hotel_madinah_maps_url,
    driver_name = excluded.driver_name,
    driver_phone = excluded.driver_phone,
    driver_vehicle = excluded.driver_vehicle,
    flight_info = excluded.flight_info,
    daily_program = excluded.daily_program,
    emergency_note = excluded.emergency_note,
    flight_departure_at = excluded.flight_departure_at,
    flight_return_at = excluded.flight_return_at,
    leave_home_at = excluded.leave_home_at,
    return_leave_hotel_at = excluded.return_leave_hotel_at,
    flight_number = excluded.flight_number,
    route_from = excluded.route_from,
    route_to = excluded.route_to,
    airport_name = excluded.airport_name,
    terminal = excluded.terminal,
    baggage_info = excluded.baggage_info,
    flight_day_preview = excluded.flight_day_preview,
    updated_by = auth.uid(), updated_at = now()
  returning * into v_row;

  -- Auto reminders from travel date (in-app list).
  if v_req.travel_date is not null then
    v_day := (v_req.travel_date::timestamp at time zone 'Asia/Karachi');
    insert into public.customer_reminders
      (request_id, title, body, remind_at, auto_key, created_by)
    select p_request_id, x.title, x.body, v_day - x.before, x.key, auth.uid()
    from (values
      ('travel_7d', 'Your trip is in 7 days',
       'Please check your passport and documents in the app.', interval '7 days'),
      ('travel_3d', 'Your trip is in 3 days',
       'Pack your bags and keep your documents ready.', interval '3 days'),
      ('travel_1d', 'Your flight is tomorrow',
       'Check your flight time, hotel and driver details in the app.', interval '1 day'),
      ('travel_day', 'Flight day — safe travels',
       'Open the app for hotel location, driver number and guidance.', interval '0 days')
    ) as x(key, title, body, before)
    where v_day - x.before > now()
    on conflict (request_id, auto_key) do nothing;
  end if;
  if v_req.return_date is not null then
    v_ret := (v_req.return_date::timestamp at time zone 'Asia/Karachi');
    insert into public.customer_reminders
      (request_id, title, body, remind_at, auto_key, created_by)
    values (p_request_id, 'Return day — safe journey home',
      'Check out on time, keep passport and ticket in hand carry, and meet your driver in the hotel lobby.',
      v_ret, 'return_day', auth.uid())
    on conflict (request_id, auto_key) do nothing;
  end if;
  return v_row;
end;
$$;

create or replace function public.customer_mark_reminder_seen(p_reminder_id uuid)
returns public.customer_reminders
language plpgsql security definer set search_path = ''
as $$
declare v_row public.customer_reminders;
begin
  if not public.is_customer() then raise exception 'customer_only'; end if;
  update public.customer_reminders r set seen_at = coalesce(r.seen_at, now())
  where r.id = p_reminder_id
    and exists (select 1 from public.customer_requests q
                where q.id = r.request_id and q.customer_id = auth.uid())
  returning * into v_row;
  if v_row.id is null then raise exception 'reminder_not_found'; end if;
  return v_row;
end;
$$;

create or replace function public.customer_send_support_message(
  p_request_id uuid, p_category text, p_body text)
returns public.customer_support_messages
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests;
  v_row public.customer_support_messages; v_recent integer;
begin
  if not public.is_customer() then raise exception 'customer_only'; end if;
  select * into v_req from public.customer_requests
  where id = p_request_id and customer_id = auth.uid();
  if v_req.id is null then raise exception 'request_not_found'; end if;
  if coalesce(p_category,'general') not in
     ('general','hotel','transport','health','lost_document','flight') then
    raise exception 'bad_category';
  end if;
  if length(btrim(coalesce(p_body,''))) < 1 then
    raise exception 'message_required';
  end if;
  select count(*) into v_recent from public.customer_support_messages
  where customer_id = auth.uid() and sender = 'customer'
    and created_at > now() - interval '1 hour';
  if v_recent >= 30 then raise exception 'rate_limited'; end if;
  insert into public.customer_support_messages
    (request_id, customer_id, sender, category, body, created_by)
  values (p_request_id, auth.uid(), 'customer',
          coalesce(p_category,'general'), btrim(p_body), auth.uid())
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.admin_reply_support_message(
  p_request_id uuid, p_body text)
returns public.customer_support_messages
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests;
  v_row public.customer_support_messages; v_category text;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  select * into v_req from public.customer_requests where id = p_request_id;
  if v_req.id is null then raise exception 'request_not_found'; end if;
  if length(btrim(coalesce(p_body,''))) < 1 then
    raise exception 'message_required';
  end if;
  select category into v_category from public.customer_support_messages
  where request_id = p_request_id order by created_at desc limit 1;
  insert into public.customer_support_messages
    (request_id, customer_id, sender, category, body, created_by)
  values (p_request_id, v_req.customer_id, 'admin',
          coalesce(v_category,'general'), btrim(p_body), auth.uid())
  returning * into v_row;
  -- Replying marks the customer's messages as read by the team.
  update public.customer_support_messages set read_at = now()
  where request_id = p_request_id and sender = 'customer' and read_at is null;
  return v_row;
end;
$$;

-- Mark the other side's messages read (customer reads admin replies;
-- admin opening the desk reads customer messages).
create or replace function public.mark_support_read(p_request_id uuid)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare v_count integer;
begin
  if public.is_b2b_admin() then
    update public.customer_support_messages set read_at = now()
    where request_id = p_request_id and sender = 'customer' and read_at is null;
  elsif public.is_customer() and exists (
      select 1 from public.customer_requests
      where id = p_request_id and customer_id = auth.uid()) then
    update public.customer_support_messages set read_at = now()
    where request_id = p_request_id and sender = 'admin' and read_at is null;
  else
    raise exception 'customer_only';
  end if;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.customer_submit_review(
  p_request_id uuid, p_rating integer, p_body text)
returns public.customer_reviews
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests; v_row public.customer_reviews;
begin
  if not public.is_customer() then raise exception 'customer_only'; end if;
  select * into v_req from public.customer_requests
  where id = p_request_id and customer_id = auth.uid();
  if v_req.id is null then raise exception 'request_not_found'; end if;
  -- Review opens after the trip: completed, or return date has passed
  -- with documents delivered. Never before travel.
  if not (v_req.status = 'completed'
          or (v_req.status = 'documents_ready'
              and v_req.return_date is not null
              and v_req.return_date < current_date)) then
    raise exception 'review_not_open';
  end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'bad_rating';
  end if;
  insert into public.customer_reviews (request_id, customer_id, rating, body)
  values (p_request_id, auth.uid(), p_rating,
          nullif(btrim(coalesce(p_body,'')),''))
  on conflict (request_id) do update set
    rating = excluded.rating, body = excluded.body,
    status = 'submitted', updated_at = now()
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.admin_set_review_status(
  p_review_id uuid, p_status text)
returns public.customer_reviews
language plpgsql security definer set search_path = ''
as $$
declare v_row public.customer_reviews;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  if p_status not in ('submitted','published','hidden') then
    raise exception 'bad_review_status';
  end if;
  update public.customer_reviews set status = p_status, updated_at = now()
  where id = p_review_id returning * into v_row;
  if v_row.id is null then raise exception 'review_not_found'; end if;
  return v_row;
end;
$$;

revoke execute on function public.admin_set_trip_details(uuid,jsonb) from public, anon;
revoke execute on function public.customer_mark_reminder_seen(uuid) from public, anon;
revoke execute on function public.customer_send_support_message(uuid,text,text) from public, anon;
revoke execute on function public.admin_reply_support_message(uuid,text) from public, anon;
revoke execute on function public.mark_support_read(uuid) from public, anon;
revoke execute on function public.customer_submit_review(uuid,integer,text) from public, anon;
revoke execute on function public.admin_set_review_status(uuid,text) from public, anon;
grant execute on function public.admin_set_trip_details(uuid,jsonb) to authenticated;
grant execute on function public.customer_mark_reminder_seen(uuid) to authenticated;
grant execute on function public.customer_send_support_message(uuid,text,text) to authenticated;
grant execute on function public.admin_reply_support_message(uuid,text) to authenticated;
grant execute on function public.mark_support_read(uuid) to authenticated;
grant execute on function public.customer_submit_review(uuid,integer,text) to authenticated;
grant execute on function public.admin_set_review_status(uuid,text) to authenticated;

-- 6. RLS: SELECT-only; writes only via RPCs above. --------------------------
do $$
declare t text;
begin
  foreach t in array array['customer_support_messages','customer_reviews'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('revoke all on public.%I from service_role', t);
    execute format(
      'grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

-- Support: customer reads own thread, admin reads all. Agent/anon: none.
drop policy if exists "support messages: own or admin"
  on public.customer_support_messages;
create policy "support messages: own or admin"
  on public.customer_support_messages
  for select to authenticated
  using (public.is_b2b_admin() or exists (
    select 1 from public.customer_requests r
    where r.id = request_id and r.customer_id = auth.uid()
      and public.is_customer()));

-- Reviews: customer reads own, admin reads all. Publishing to the
-- public website is a separate owner decision — no anon policy here.
drop policy if exists "reviews: own or admin" on public.customer_reviews;
create policy "reviews: own or admin"
  on public.customer_reviews
  for select to authenticated
  using (public.is_b2b_admin() or exists (
    select 1 from public.customer_requests r
    where r.id = request_id and r.customer_id = auth.uid()
      and public.is_customer()));

commit;
