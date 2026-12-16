-- Slice 3 (17 Dec 2026): masked visa proof, balance payment, documents
-- vault delivery, trip operations (hotel/driver/program), reminders
-- groundwork, refund/adjustment with owner (admin) approval + ledger.
-- DO NOT APPLY until owner merges the PR; then apply once.
-- Idempotent. Requires Slice 0 + 1 + 2 applied first.
--
-- Owner flow order enforced here:
--   advance_paid -> admin uploads MASKED visa proof -> visa_ready
--   (customer sees masked proof only) -> balance claim -> admin bank
--   match -> verified total >= quote total -> documents_ready
--   (full visa/ticket/hotel/transport vault unlocks) -> completed.
-- Full vault files exist in a private bucket; storage RLS lets the
-- customer read a non-masked file ONLY when the request is
-- documents_ready/completed, so the full visa cannot be taken before
-- the balance is verified. Masked proof is readable from visa_ready.
-- Refunds: admin proposes, admin (owner) approves -> append-only
-- ledger 'refund' entry with negative amount + receipt. No edits.

begin;

-- 1. Status extension -------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_constraint
             where conname = 'customer_requests_status_slice2_check'
               and conrelid = 'public.customer_requests'::regclass) then
    alter table public.customer_requests
      drop constraint customer_requests_status_slice2_check;
  end if;
  if exists (select 1 from pg_constraint
             where conname = 'customer_requests_status_slice3_check'
               and conrelid = 'public.customer_requests'::regclass) then
    alter table public.customer_requests
      drop constraint customer_requests_status_slice3_check;
  end if;
end $$;

alter table public.customer_requests
  add constraint customer_requests_status_slice3_check check (status in
    ('received','under_review','quoted','accepted','declined','expired',
     'cancelled','documents_pending','documents_submitted',
     'advance_pending','advance_paid','visa_ready','documents_ready',
     'completed'));

-- Payment claims gain a purpose (advance first, balance after visa proof).
alter table public.customer_payment_claims
  add column if not exists purpose text not null default 'advance'
  check (purpose in ('advance','balance'));

-- 2. Private vault bucket ---------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-vault', 'customer-vault', false, 10485760,
  array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

-- Vault paths: {customer_id}/{request_id}/{kind}/{file}
-- Admin: read + upload (team delivers documents). Customer: read own
-- masked proof always after upload; read full documents only when the
-- request is documents_ready/completed. anon/agent: nothing.
drop policy if exists "customer vault: admin upload" on storage.objects;
create policy "customer vault: admin upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'customer-vault' and public.is_b2b_admin());

drop policy if exists "customer vault: admin read" on storage.objects;
create policy "customer vault: admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'customer-vault' and public.is_b2b_admin());

drop policy if exists "customer vault: admin replace" on storage.objects;
create policy "customer vault: admin replace" on storage.objects
  for update to authenticated
  using (bucket_id = 'customer-vault' and public.is_b2b_admin())
  with check (bucket_id = 'customer-vault' and public.is_b2b_admin());

drop policy if exists "customer vault: admin delete" on storage.objects;
create policy "customer vault: admin delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'customer-vault' and public.is_b2b_admin());

drop policy if exists "customer vault: customer read unlocked" on storage.objects;
create policy "customer vault: customer read unlocked" on storage.objects
  for select to authenticated
  using (bucket_id = 'customer-vault'
    and public.is_customer()
    and (storage.foldername(name))[1] = auth.uid()::text
    and (
      (storage.foldername(name))[3] = 'visa_masked'
      or exists (
        select 1 from public.customer_requests r
        where r.id::text = (storage.foldername(name))[2]
          and r.customer_id = auth.uid()
          and r.status in ('documents_ready','completed'))
    ));

-- 3. Tables -----------------------------------------------------------------
create table if not exists public.customer_vault_documents (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.customer_requests (id) on delete cascade,
  traveller_id uuid references public.customer_request_travellers (id) on delete cascade,
  kind text not null check (kind in
    ('visa_masked','visa','ticket','hotel_voucher','transport_voucher','other')),
  storage_path text not null check (length(storage_path) <= 500),
  file_name text check (file_name is null or length(file_name) <= 300),
  mime_type text check (mime_type is null or mime_type in
    ('image/jpeg','image/png','image/webp','application/pdf')),
  size_bytes integer check (size_bytes is null or size_bytes between 1 and 10485760),
  note text check (note is null or length(note) <= 1000),
  uploaded_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists customer_vault_request_idx
  on public.customer_vault_documents (request_id, kind);

create table if not exists public.customer_trip_details (
  request_id uuid primary key references public.customer_requests (id) on delete cascade,
  hotel_makkah text check (hotel_makkah is null or length(hotel_makkah) <= 300),
  hotel_makkah_address text check (hotel_makkah_address is null or length(hotel_makkah_address) <= 500),
  hotel_makkah_maps_url text check (hotel_makkah_maps_url is null or length(hotel_makkah_maps_url) <= 1000),
  hotel_madinah text check (hotel_madinah is null or length(hotel_madinah) <= 300),
  hotel_madinah_address text check (hotel_madinah_address is null or length(hotel_madinah_address) <= 500),
  hotel_madinah_maps_url text check (hotel_madinah_maps_url is null or length(hotel_madinah_maps_url) <= 1000),
  driver_name text check (driver_name is null or length(driver_name) <= 200),
  driver_phone text check (driver_phone is null or length(driver_phone) <= 50),
  driver_vehicle text check (driver_vehicle is null or length(driver_vehicle) <= 200),
  flight_info text check (flight_info is null or length(flight_info) <= 2000),
  daily_program text check (daily_program is null or length(daily_program) <= 5000),
  emergency_note text check (emergency_note is null or length(emergency_note) <= 2000),
  updated_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Reminders groundwork: in-app list now; push/email sender is a later
-- slice. Rows are created by admin RPC or auto-generated from travel
-- date when trip details are saved (7/3/1 days before + flight day).
create table if not exists public.customer_reminders (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.customer_requests (id) on delete cascade,
  title text not null check (length(btrim(title)) between 3 and 200),
  body text check (body is null or length(body) <= 1000),
  remind_at timestamptz not null,
  channel text not null default 'in_app' check (channel in ('in_app')),
  status text not null default 'scheduled'
    check (status in ('scheduled','sent','cancelled')),
  auto_key text,
  created_by uuid,
  created_at timestamptz not null default now(),
  unique (request_id, auto_key)
);
create index if not exists customer_reminders_request_idx
  on public.customer_reminders (request_id, remind_at);

create table if not exists public.customer_refunds (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.customer_requests (id) on delete cascade,
  amount_pkr numeric(14,2) not null check (amount_pkr > 0),
  reason text not null check (length(btrim(reason)) between 3 and 1000),
  status text not null default 'proposed'
    check (status in ('proposed','approved','rejected')),
  proposed_by uuid,
  decided_by uuid,
  decided_at timestamptz,
  ledger_id uuid references public.customer_ledger (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists customer_refunds_request_idx
  on public.customer_refunds (request_id, created_at desc);

-- 4. Payment claim + verify: balance purpose -------------------------------
-- Drop the Slice 2 six-argument version so only the purpose-aware one
-- (default 'advance', so existing client calls keep working) remains.
drop function if exists public.submit_payment_claim(uuid,numeric,text,text,text,date);
create or replace function public.submit_payment_claim(
  p_request_id uuid, p_amount_pkr numeric, p_method text,
  p_sender_name text, p_transaction_ref text, p_transaction_date date,
  p_purpose text default 'advance')
returns public.customer_payment_claims
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests; v_total numeric(14,2);
  v_claim public.customer_payment_claims;
begin
  if not public.is_customer() then raise exception 'customer_only'; end if;
  if coalesce(p_purpose,'advance') not in ('advance','balance') then
    raise exception 'bad_purpose';
  end if;
  select * into v_req from public.customer_requests
  where id = p_request_id and customer_id = auth.uid() for update;
  if v_req.id is null then raise exception 'request_not_found'; end if;
  if p_purpose = 'balance' then
    -- Balance opens only after the masked visa proof is shown.
    if v_req.status <> 'visa_ready' then
      raise exception 'balance_not_open';
    end if;
  elsif v_req.status not in ('accepted','documents_pending','documents_submitted',
                              'advance_pending') then
    raise exception 'payment_not_open';
  end if;
  if p_amount_pkr is null or p_amount_pkr <= 0 then
    raise exception 'bad_amount';
  end if;
  select total_pkr into v_total from public.customer_quotes
  where request_id = p_request_id and status = 'accepted'
  order by version desc limit 1;
  if v_total is null then raise exception 'payment_not_open'; end if;
  if p_amount_pkr > v_total then raise exception 'amount_above_total'; end if;
  if p_method not in ('bank','raast') then raise exception 'bad_method'; end if;
  if length(btrim(coalesce(p_sender_name,''))) < 2 then
    raise exception 'sender_required';
  end if;
  if length(btrim(coalesce(p_transaction_ref,''))) < 3 then
    raise exception 'transaction_ref_required';
  end if;
  if p_transaction_date is null
     or p_transaction_date > current_date
     or p_transaction_date < current_date - 90 then
    raise exception 'bad_transaction_date';
  end if;
  if (select count(*) from public.customer_payment_claims
      where customer_id = auth.uid()
        and created_at > now() - interval '1 day') >= 10 then
    raise exception 'rate_limited';
  end if;
  begin
    insert into public.customer_payment_claims
      (request_id, customer_id, amount_pkr, method, sender_name,
       transaction_ref, transaction_date, purpose)
    values (p_request_id, auth.uid(), p_amount_pkr, p_method,
      btrim(p_sender_name), btrim(p_transaction_ref), p_transaction_date,
      coalesce(p_purpose,'advance'))
    returning * into v_claim;
  exception when unique_violation then
    raise exception 'duplicate_claim';
  end;
  return v_claim;
end;
$$;

create or replace function public.admin_verify_payment(
  p_claim_id uuid, p_bank_amount_pkr numeric, p_bank_reference text)
returns public.customer_ledger
language plpgsql security definer set search_path = ''
as $$
declare v_claim public.customer_payment_claims; v_req public.customer_requests;
  v_advance numeric(14,2); v_total numeric(14,2); v_verified numeric(14,2);
  v_entry public.customer_ledger; v_hold timestamptz; v_type text;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  select * into v_claim from public.customer_payment_claims
  where id = p_claim_id for update;
  if v_claim.id is null then raise exception 'claim_not_found'; end if;
  if v_claim.status <> 'claimed' then raise exception 'claim_not_open'; end if;
  select * into v_req from public.customer_requests
  where id = v_claim.request_id for update;
  if p_bank_amount_pkr is null or p_bank_amount_pkr <> v_claim.amount_pkr then
    raise exception 'payment_mismatch';
  end if;
  if position(upper(v_req.reference) in upper(coalesce(p_bank_reference,''))) = 0
     and upper(btrim(coalesce(p_bank_reference,'')))
         <> upper(btrim(v_claim.transaction_ref)) then
    raise exception 'payment_mismatch';
  end if;
  select advance_pkr, total_pkr into v_advance, v_total
  from public.customer_quotes
  where request_id = v_req.id and status = 'accepted'
  order by version desc limit 1;
  if v_advance is null then raise exception 'payment_not_open'; end if;

  v_type := case when v_claim.purpose = 'balance'
                 then 'balance_verified' else 'advance_verified' end;
  insert into public.customer_ledger
    (request_id, entry_type, amount_pkr, reference, claim_id, created_by)
  values (v_req.id, v_type, v_claim.amount_pkr,
          v_req.reference, v_claim.id, auth.uid())
  returning * into v_entry;

  select coalesce(sum(amount_pkr),0) into v_verified
  from public.customer_ledger
  where request_id = v_req.id;

  update public.customer_payment_claims set
    status = 'verified', reviewed_by = auth.uid(),
    reviewed_at = now(), updated_at = now()
  where id = v_claim.id;

  if v_verified >= v_total then
    -- Paid in full: the documents vault unlocks for the customer.
    update public.customer_requests set
      status = 'documents_ready', advance_hold_until = null, updated_at = now()
    where id = v_req.id and status <> 'completed';
  elsif v_claim.purpose = 'balance' then
    -- Partial balance: stay on visa_ready, vault stays locked.
    update public.customer_requests set updated_at = now() where id = v_req.id;
  elsif v_verified >= v_advance then
    update public.customer_requests set
      status = 'advance_paid', advance_hold_until = null, updated_at = now()
    where id = v_req.id;
  else
    v_hold := coalesce(v_req.advance_hold_until,
      (select min(created_at) from public.customer_payment_claims
       where request_id = v_req.id) + interval '48 hours');
    update public.customer_payment_claims set hold_until = v_hold
    where id = v_claim.id;
    update public.customer_requests set
      status = 'advance_pending', advance_hold_until = v_hold,
      updated_at = now()
    where id = v_req.id;
  end if;
  return v_entry;
end;
$$;

-- 5. Vault / trip / reminder / refund RPCs ----------------------------------
create or replace function public.admin_register_vault_document(
  p_request_id uuid, p_traveller_id uuid, p_kind text,
  p_storage_path text, p_file_name text, p_mime_type text,
  p_size_bytes integer, p_note text default null)
returns public.customer_vault_documents
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests;
  v_doc public.customer_vault_documents; v_obj_size bigint;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  select * into v_req from public.customer_requests
  where id = p_request_id for update;
  if v_req.id is null then raise exception 'request_not_found'; end if;
  if v_req.status not in ('advance_paid','visa_ready','documents_ready','completed') then
    raise exception 'vault_not_open';
  end if;
  if p_kind not in ('visa_masked','visa','ticket','hotel_voucher',
                    'transport_voucher','other') then
    raise exception 'bad_vault_kind';
  end if;
  if p_traveller_id is not null and not exists (
    select 1 from public.customer_request_travellers
    where id = p_traveller_id and request_id = p_request_id) then
    raise exception 'traveller_not_found';
  end if;
  -- Path must be {customer_id}/{request_id}/{kind}/...
  if p_storage_path is null
     or split_part(p_storage_path, '/', 1) <> v_req.customer_id::text
     or split_part(p_storage_path, '/', 2) <> p_request_id::text
     or split_part(p_storage_path, '/', 3) <> p_kind
     or length(p_storage_path) > 500 then
    raise exception 'bad_storage_path';
  end if;
  if p_mime_type not in ('image/jpeg','image/png','image/webp','application/pdf') then
    raise exception 'bad_file_type';
  end if;
  if p_size_bytes is null or p_size_bytes < 1 or p_size_bytes > 10485760 then
    raise exception 'file_too_large';
  end if;
  select (metadata ->> 'size')::bigint into v_obj_size
  from storage.objects
  where bucket_id = 'customer-vault' and name = p_storage_path;
  if not found then raise exception 'upload_not_found'; end if;
  if v_obj_size is not null and v_obj_size <> p_size_bytes then
    raise exception 'upload_size_mismatch';
  end if;
  insert into public.customer_vault_documents
    (request_id, traveller_id, kind, storage_path, file_name,
     mime_type, size_bytes, note, uploaded_by)
  values (p_request_id, p_traveller_id, p_kind, p_storage_path,
    nullif(btrim(coalesce(p_file_name,'')),''), p_mime_type, p_size_bytes,
    nullif(btrim(coalesce(p_note,'')),''), auth.uid())
  returning * into v_doc;
  -- Masked proof uploaded after advance: show it, ask for balance.
  if p_kind = 'visa_masked' and v_req.status = 'advance_paid' then
    update public.customer_requests
    set status = 'visa_ready', updated_at = now() where id = v_req.id;
  end if;
  return v_doc;
end;
$$;

create or replace function public.admin_set_trip_details(
  p_request_id uuid, p_details jsonb)
returns public.customer_trip_details
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests; v_row public.customer_trip_details;
  v_day timestamptz;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  select * into v_req from public.customer_requests where id = p_request_id;
  if v_req.id is null then raise exception 'request_not_found'; end if;
  insert into public.customer_trip_details as t
    (request_id, hotel_makkah, hotel_makkah_address, hotel_makkah_maps_url,
     hotel_madinah, hotel_madinah_address, hotel_madinah_maps_url,
     driver_name, driver_phone, driver_vehicle, flight_info,
     daily_program, emergency_note, updated_by)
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
    updated_by = auth.uid(), updated_at = now()
  returning * into v_row;

  -- Auto reminders from travel date (groundwork; in-app list).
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
  return v_row;
end;
$$;

create or replace function public.admin_create_reminder(
  p_request_id uuid, p_title text, p_body text, p_remind_at timestamptz)
returns public.customer_reminders
language plpgsql security definer set search_path = ''
as $$
declare v_row public.customer_reminders;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  if not exists (select 1 from public.customer_requests where id = p_request_id) then
    raise exception 'request_not_found';
  end if;
  if length(btrim(coalesce(p_title,''))) < 3 then
    raise exception 'title_required';
  end if;
  if p_remind_at is null then raise exception 'bad_reminder_time'; end if;
  insert into public.customer_reminders
    (request_id, title, body, remind_at, created_by)
  values (p_request_id, btrim(p_title),
          nullif(btrim(coalesce(p_body,'')),''), p_remind_at, auth.uid())
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.admin_cancel_reminder(p_reminder_id uuid)
returns public.customer_reminders
language plpgsql security definer set search_path = ''
as $$
declare v_row public.customer_reminders;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  update public.customer_reminders set status = 'cancelled'
  where id = p_reminder_id and status = 'scheduled'
  returning * into v_row;
  if v_row.id is null then raise exception 'reminder_not_found'; end if;
  return v_row;
end;
$$;

-- Refund: proposed first, owner (admin) approval writes the ledger.
create or replace function public.admin_propose_refund(
  p_request_id uuid, p_amount_pkr numeric, p_reason text)
returns public.customer_refunds
language plpgsql security definer set search_path = ''
as $$
declare v_row public.customer_refunds; v_paid numeric(14,2);
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  if not exists (select 1 from public.customer_requests where id = p_request_id) then
    raise exception 'request_not_found';
  end if;
  if p_amount_pkr is null or p_amount_pkr <= 0 then
    raise exception 'bad_amount';
  end if;
  if length(btrim(coalesce(p_reason,''))) < 3 then
    raise exception 'reason_required';
  end if;
  select coalesce(sum(amount_pkr),0) into v_paid
  from public.customer_ledger where request_id = p_request_id;
  if p_amount_pkr > v_paid then raise exception 'refund_above_paid'; end if;
  insert into public.customer_refunds
    (request_id, amount_pkr, reason, proposed_by)
  values (p_request_id, p_amount_pkr, btrim(p_reason), auth.uid())
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.admin_decide_refund(
  p_refund_id uuid, p_approve boolean)
returns public.customer_refunds
language plpgsql security definer set search_path = ''
as $$
declare v_row public.customer_refunds; v_req public.customer_requests;
  v_entry public.customer_ledger; v_paid numeric(14,2);
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  select * into v_row from public.customer_refunds
  where id = p_refund_id for update;
  if v_row.id is null then raise exception 'refund_not_found'; end if;
  if v_row.status <> 'proposed' then raise exception 'refund_not_open'; end if;
  if not coalesce(p_approve,false) then
    update public.customer_refunds set
      status = 'rejected', decided_by = auth.uid(),
      decided_at = now(), updated_at = now()
    where id = p_refund_id returning * into v_row;
    return v_row;
  end if;
  select * into v_req from public.customer_requests where id = v_row.request_id;
  select coalesce(sum(amount_pkr),0) into v_paid
  from public.customer_ledger where request_id = v_row.request_id;
  if v_row.amount_pkr > v_paid then raise exception 'refund_above_paid'; end if;
  insert into public.customer_ledger
    (request_id, entry_type, amount_pkr, reference, note, created_by)
  values (v_row.request_id, 'refund', -v_row.amount_pkr,
          v_req.reference, v_row.reason, auth.uid())
  returning * into v_entry;
  update public.customer_refunds set
    status = 'approved', decided_by = auth.uid(), decided_at = now(),
    ledger_id = v_entry.id, updated_at = now()
  where id = p_refund_id returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.admin_complete_request(p_request_id uuid)
returns public.customer_requests
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  update public.customer_requests set status = 'completed', updated_at = now()
  where id = p_request_id and status = 'documents_ready'
  returning * into v_req;
  if v_req.id is null then raise exception 'request_not_ready'; end if;
  return v_req;
end;
$$;

revoke execute on function public.submit_payment_claim(uuid,numeric,text,text,text,date,text) from public, anon;
revoke execute on function public.admin_register_vault_document(uuid,uuid,text,text,text,text,integer,text) from public, anon;
revoke execute on function public.admin_set_trip_details(uuid,jsonb) from public, anon;
revoke execute on function public.admin_create_reminder(uuid,text,text,timestamptz) from public, anon;
revoke execute on function public.admin_cancel_reminder(uuid) from public, anon;
revoke execute on function public.admin_propose_refund(uuid,numeric,text) from public, anon;
revoke execute on function public.admin_decide_refund(uuid,boolean) from public, anon;
revoke execute on function public.admin_complete_request(uuid) from public, anon;
grant execute on function public.submit_payment_claim(uuid,numeric,text,text,text,date,text) to authenticated;
grant execute on function public.admin_register_vault_document(uuid,uuid,text,text,text,text,integer,text) to authenticated;
grant execute on function public.admin_set_trip_details(uuid,jsonb) to authenticated;
grant execute on function public.admin_create_reminder(uuid,text,text,timestamptz) to authenticated;
grant execute on function public.admin_cancel_reminder(uuid) to authenticated;
grant execute on function public.admin_propose_refund(uuid,numeric,text) to authenticated;
grant execute on function public.admin_decide_refund(uuid,boolean) to authenticated;
grant execute on function public.admin_complete_request(uuid) to authenticated;

-- 6. RLS: SELECT-only; writes only via RPCs above. --------------------------
do $$
declare t text;
begin
  foreach t in array array['customer_vault_documents','customer_trip_details',
    'customer_reminders','customer_refunds'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('revoke all on public.%I from service_role', t);
    execute format(
      'grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

-- Vault metadata: customer sees masked proof rows always; full document
-- rows only once unlocked (documents_ready/completed). Admin sees all.
drop policy if exists "vault documents: own unlocked or admin"
  on public.customer_vault_documents;
create policy "vault documents: own unlocked or admin"
  on public.customer_vault_documents
  for select to authenticated
  using (public.is_b2b_admin() or exists (
    select 1 from public.customer_requests r
    where r.id = request_id and r.customer_id = auth.uid()
      and public.is_customer()
      and (kind = 'visa_masked'
           or r.status in ('documents_ready','completed'))));

drop policy if exists "trip details: own or admin" on public.customer_trip_details;
create policy "trip details: own or admin" on public.customer_trip_details
  for select to authenticated
  using (public.is_b2b_admin() or exists (
    select 1 from public.customer_requests r
    where r.id = request_id and r.customer_id = auth.uid()
      and public.is_customer()));

drop policy if exists "reminders: own or admin" on public.customer_reminders;
create policy "reminders: own or admin" on public.customer_reminders
  for select to authenticated
  using (public.is_b2b_admin() or exists (
    select 1 from public.customer_requests r
    where r.id = request_id and r.customer_id = auth.uid()
      and public.is_customer()));

-- Refund proposals are internal until decided; customer sees decided ones.
drop policy if exists "refunds: own decided or admin" on public.customer_refunds;
create policy "refunds: own decided or admin" on public.customer_refunds
  for select to authenticated
  using (public.is_b2b_admin() or exists (
    select 1 from public.customer_requests r
    where r.id = request_id and r.customer_id = auth.uid()
      and public.is_customer() and status <> 'proposed'));

commit;
