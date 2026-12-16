-- Slice 2 (17 Dec 2026): per-traveller documents (private storage),
-- manual advance payment claims, append-only ledger, receipts.
-- DO NOT APPLY until owner merges the PR; then apply once via SQL editor.
-- Idempotent. Requires Slice 0 + Slice 1 applied first.
--
-- Security model (same as Slice 1):
--   * anon: nothing. agent: nothing (is_customer/is_b2b_admin both false).
--   * customer: SELECT own rows only; storage objects only under own
--     {auth.uid()}/ prefix; every table write via SECURITY DEFINER RPC.
--   * admin (is_b2b_admin): SELECT all + read all storage objects;
--     review/verify/reject via RPC only. No admin upload policy.
--   * Ledger is append-only: no UPDATE/DELETE grants for anyone
--     (incl. service_role) and a trigger blocks them outright.
--     Corrections are new 'adjustment'/'refund' entries, never edits.
--   * A payment claim is NOT proof. Money counts only when the admin
--     verifies a matching bank credit (amount + reference) — that
--     creates the ledger entry. Screenshots are never accepted.
--
-- Status flow (single linear status; document completeness is also
-- derivable from customer_documents so a payment state never hides it):
--   received -> under_review -> quoted -> documents_pending
--     -> documents_submitted -> advance_pending -> advance_paid
--   ('accepted' kept for pre-Slice-2 rows; migration moves them to
--    documents_pending, and accept_customer_quote now lands there.)
--   Partial verified advance (< accepted quote advance_pkr) sets
--   advance_pending + advance_hold_until = first claim + 48 hours.
--   Verified total >= advance sets advance_paid. Doc events never move
--   the status backwards past advance_pending/advance_paid.

begin;

-- 1. Request status extension (idempotent) -------------------------------
alter table public.customer_requests
  add column if not exists advance_hold_until timestamptz;

do $$
begin
  -- Drop the Slice 1 inline check (auto-named) and any prior Slice 2 one.
  if exists (select 1 from pg_constraint
             where conname = 'customer_requests_status_check'
               and conrelid = 'public.customer_requests'::regclass) then
    alter table public.customer_requests
      drop constraint customer_requests_status_check;
  end if;
  if exists (select 1 from pg_constraint
             where conname = 'customer_requests_status_slice2_check'
               and conrelid = 'public.customer_requests'::regclass) then
    alter table public.customer_requests
      drop constraint customer_requests_status_slice2_check;
  end if;
end $$;

alter table public.customer_requests
  add constraint customer_requests_status_slice2_check check (status in
    ('received','under_review','quoted','accepted','declined','expired',
     'cancelled','documents_pending','documents_submitted',
     'advance_pending','advance_paid'));

-- Pre-Slice-2 accepted requests enter the documents step.
update public.customer_requests
set status = 'documents_pending', updated_at = now()
where status = 'accepted';

-- Accepting a quote now lands on documents_pending (was 'accepted').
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
  update public.customer_requests
  set status = 'documents_pending', updated_at = now()
  where id = v_req.id;
  return v_quote;
end;
$$;
revoke execute on function public.accept_customer_quote(uuid,boolean,boolean,boolean) from public, anon;
grant execute on function public.accept_customer_quote(uuid,boolean,boolean,boolean) to authenticated;

-- Required document types per service; a child traveller gives B-Form
-- instead of CNIC. Mirrors DOC_TYPES/docTypesFor in src/lib/customer.ts.
create or replace function public.customer_required_doc_types(
  p_service_type text, p_relation text)
returns text[] language sql immutable set search_path = ''
as $$
  select case
    when p_relation = 'child' then
      array_replace(base.types, 'cnic', 'b_form')
    else base.types end
  from (select case p_service_type
    when 'umrah'         then array['passport','cnic','photo']
    when 'visit_visa'    then array['passport','cnic','photo','other']
    when 'air_ticket'    then array['passport','cnic']
    when 'gamca'         then array['passport','cnic','photo']
    when 'jobs_abroad'   then array['passport','cnic','photo']
    when 'study_germany' then array['passport','cnic','photo','other']
    when 'tour'          then array['passport','cnic','photo']
    else array['passport','cnic','photo','other'] end as types) base;
$$;
revoke execute on function public.customer_required_doc_types(text,text) from public, anon;
grant execute on function public.customer_required_doc_types(text,text) to authenticated, service_role;

-- 2. Private storage bucket ----------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-documents', 'customer-documents', false, 5242880,
  array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp','application/pdf'];

-- Storage RLS: customer only under own {auth.uid()}/... prefix;
-- admin read-all; anon/agent match nothing.
drop policy if exists "customer documents: own upload" on storage.objects;
create policy "customer documents: own upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'customer-documents'
    and public.is_customer()
    and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "customer documents: own or admin read" on storage.objects;
create policy "customer documents: own or admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'customer-documents'
    and ((public.is_customer()
          and (storage.foldername(name))[1] = auth.uid()::text)
         or public.is_b2b_admin()));

drop policy if exists "customer documents: own replace" on storage.objects;
create policy "customer documents: own replace" on storage.objects
  for update to authenticated
  using (bucket_id = 'customer-documents'
    and public.is_customer()
    and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'customer-documents'
    and public.is_customer()
    and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "customer documents: own delete" on storage.objects;
create policy "customer documents: own delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'customer-documents'
    and public.is_customer()
    and (storage.foldername(name))[1] = auth.uid()::text);

-- 3. Tables ----------------------------------------------------------------
create table if not exists public.customer_documents (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.customer_requests (id) on delete cascade,
  traveller_id uuid not null references public.customer_request_travellers (id) on delete cascade,
  doc_type text not null check (doc_type in
    ('passport','cnic','photo','b_form','other')),
  status text not null default 'pending' check (status in
    ('pending','uploaded','verified','needs_fix')),
  storage_path text check (storage_path is null or length(storage_path) <= 500),
  file_name text check (file_name is null or length(file_name) <= 300),
  mime_type text check (mime_type is null or mime_type in
    ('image/jpeg','image/png','image/webp','application/pdf')),
  size_bytes integer check (size_bytes is null or size_bytes between 1 and 5242880),
  review_reason text check (review_reason is null or length(review_reason) <= 1000),
  reviewed_by uuid,
  reviewed_at timestamptz,
  uploaded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (traveller_id, doc_type),
  check (status = 'pending' or storage_path is not null)
);
create index if not exists customer_documents_request_idx
  on public.customer_documents (request_id, status);

create table if not exists public.customer_payment_claims (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.customer_requests (id) on delete cascade,
  customer_id uuid not null references auth.users (id) on delete cascade,
  amount_pkr numeric(14,2) not null check (amount_pkr > 0),
  method text not null check (method in ('bank','raast')),
  sender_name text not null check (length(btrim(sender_name)) between 2 and 200),
  transaction_ref text not null
    check (length(btrim(transaction_ref)) between 3 and 100),
  transaction_date date not null,
  status text not null default 'claimed' check (status in
    ('claimed','verified','rejected')),
  hold_until timestamptz,
  review_reason text check (review_reason is null or length(review_reason) <= 1000),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists customer_payment_claims_request_idx
  on public.customer_payment_claims (request_id, created_at desc);
create index if not exists customer_payment_claims_status_idx
  on public.customer_payment_claims (status, created_at desc);
-- Same transaction cannot be claimed twice while open/verified.
create unique index if not exists customer_payment_claims_txn_uidx
  on public.customer_payment_claims (request_id, lower(btrim(transaction_ref)))
  where status in ('claimed','verified');

create sequence if not exists public.customer_receipt_seq start with 1;

create table if not exists public.customer_ledger (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.customer_requests (id) on delete cascade,
  entry_type text not null check (entry_type in
    ('advance_verified','balance_verified','refund','adjustment')),
  amount_pkr numeric(14,2) not null check (amount_pkr <> 0),
  reference text not null check (reference ~ '^AB-[0-9]{6}$'),
  receipt_no text not null unique
    default ('AB-R' || lpad(nextval('public.customer_receipt_seq')::text, 6, '0')),
  claim_id uuid references public.customer_payment_claims (id),
  note text check (note is null or length(note) <= 1000),
  created_by uuid,
  created_at timestamptz not null default now()
);
create index if not exists customer_ledger_request_idx
  on public.customer_ledger (request_id, created_at);
-- One ledger entry per verified claim: double-verify is impossible.
create unique index if not exists customer_ledger_claim_uidx
  on public.customer_ledger (claim_id) where claim_id is not null;

create or replace function public.customer_ledger_append_only()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception 'ledger_append_only';
end;
$$;
revoke execute on function public.customer_ledger_append_only()
  from public, anon, authenticated;
drop trigger if exists customer_ledger_no_update on public.customer_ledger;
create trigger customer_ledger_no_update
  before update or delete on public.customer_ledger
  for each row execute function public.customer_ledger_append_only();

-- Receipts are a view over the ledger (security_invoker: caller's RLS).
create or replace view public.customer_receipts
with (security_invoker = true) as
select l.id as ledger_id, l.receipt_no, l.request_id, r.reference,
       l.entry_type, l.amount_pkr, l.claim_id,
       c.method, c.sender_name, c.transaction_ref, c.transaction_date,
       l.note, l.created_at as issued_at
from public.customer_ledger l
join public.customer_requests r on r.id = l.request_id
left join public.customer_payment_claims c on c.id = l.claim_id;

-- 4. Helpers ---------------------------------------------------------------
-- Recompute documents_pending/documents_submitted (never regress payment).
create or replace function public.customer_refresh_document_status(p_request_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests; v_missing integer;
begin
  select * into v_req from public.customer_requests where id = p_request_id;
  if v_req.id is null
     or v_req.status not in ('accepted','documents_pending','documents_submitted') then
    return;
  end if;
  select count(*) into v_missing
  from public.customer_request_travellers t
  cross join unnest(public.customer_required_doc_types(
    v_req.service_type, t.relation)) as req(doc_type)
  left join public.customer_documents d
    on d.traveller_id = t.id and d.doc_type = req.doc_type
  where t.request_id = p_request_id
    and (d.id is null or d.status not in ('uploaded','verified'));
  update public.customer_requests
  set status = case when v_missing = 0
                    then 'documents_submitted' else 'documents_pending' end,
      updated_at = now()
  where id = p_request_id;
end;
$$;
revoke execute on function public.customer_refresh_document_status(uuid)
  from public, anon, authenticated;

-- 5. RPCs (only write path) -------------------------------------------------
create or replace function public.register_document_upload(
  p_request_id uuid, p_traveller_id uuid, p_doc_type text,
  p_storage_path text, p_file_name text, p_mime_type text,
  p_size_bytes integer)
returns public.customer_documents
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests; v_trav public.customer_request_travellers;
  v_doc public.customer_documents; v_obj_size bigint;
begin
  if not public.is_customer() then raise exception 'customer_only'; end if;
  select * into v_req from public.customer_requests
  where id = p_request_id and customer_id = auth.uid() for update;
  if v_req.id is null then raise exception 'request_not_found'; end if;
  if v_req.status not in ('accepted','documents_pending','documents_submitted',
                          'advance_pending','advance_paid') then
    raise exception 'documents_not_open';
  end if;
  select * into v_trav from public.customer_request_travellers
  where id = p_traveller_id and request_id = p_request_id;
  if v_trav.id is null then raise exception 'traveller_not_found'; end if;
  if p_doc_type <> 'other' and not (p_doc_type = any(
       public.customer_required_doc_types(v_req.service_type, v_trav.relation))) then
    raise exception 'doc_type_not_required';
  end if;
  -- Path must be {own uid}/{request_id}/... — no other customer's folder.
  if p_storage_path is null
     or split_part(p_storage_path, '/', 1) <> auth.uid()::text
     or split_part(p_storage_path, '/', 2) <> p_request_id::text
     or length(p_storage_path) > 500 then
    raise exception 'bad_storage_path';
  end if;
  if p_mime_type not in ('image/jpeg','image/png','image/webp','application/pdf') then
    raise exception 'bad_file_type';
  end if;
  if p_size_bytes is null or p_size_bytes < 1 or p_size_bytes > 5242880 then
    raise exception 'file_too_large';
  end if;
  -- The object must really exist in the private bucket (no phantom rows),
  -- and its stored size must match what the client claims.
  select (metadata ->> 'size')::bigint into v_obj_size
  from storage.objects
  where bucket_id = 'customer-documents' and name = p_storage_path;
  if not found then raise exception 'upload_not_found'; end if;
  if v_obj_size is not null and v_obj_size <> p_size_bytes then
    raise exception 'upload_size_mismatch';
  end if;
  insert into public.customer_documents
    (request_id, traveller_id, doc_type, status, storage_path,
     file_name, mime_type, size_bytes, uploaded_at)
  values (p_request_id, p_traveller_id, p_doc_type, 'uploaded', p_storage_path,
    nullif(btrim(coalesce(p_file_name,'')),''),
    p_mime_type, p_size_bytes, now())
  on conflict (traveller_id, doc_type) do update set
    status = 'uploaded',
    storage_path = excluded.storage_path,
    file_name = excluded.file_name,
    mime_type = excluded.mime_type,
    size_bytes = excluded.size_bytes,
    review_reason = null, reviewed_by = null, reviewed_at = null,
    uploaded_at = now(), updated_at = now()
  returning * into v_doc;
  perform public.customer_refresh_document_status(p_request_id);
  return v_doc;
end;
$$;

create or replace function public.admin_review_document(
  p_document_id uuid, p_decision text, p_reason text default null)
returns public.customer_documents
language plpgsql security definer set search_path = ''
as $$
declare v_doc public.customer_documents;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  if p_decision not in ('verified','needs_fix') then
    raise exception 'bad_decision';
  end if;
  if p_decision = 'needs_fix'
     and length(btrim(coalesce(p_reason,''))) < 3 then
    raise exception 'reason_required';
  end if;
  update public.customer_documents set
    status = p_decision,
    review_reason = case when p_decision = 'needs_fix'
                         then btrim(p_reason) else null end,
    reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
  where id = p_document_id and status in ('uploaded','verified','needs_fix')
  returning * into v_doc;
  if v_doc.id is null then raise exception 'document_not_found'; end if;
  perform public.customer_refresh_document_status(v_doc.request_id);
  return v_doc;
end;
$$;

create or replace function public.submit_payment_claim(
  p_request_id uuid, p_amount_pkr numeric, p_method text,
  p_sender_name text, p_transaction_ref text, p_transaction_date date)
returns public.customer_payment_claims
language plpgsql security definer set search_path = ''
as $$
declare v_req public.customer_requests; v_total numeric(14,2);
  v_claim public.customer_payment_claims;
begin
  if not public.is_customer() then raise exception 'customer_only'; end if;
  select * into v_req from public.customer_requests
  where id = p_request_id and customer_id = auth.uid() for update;
  if v_req.id is null then raise exception 'request_not_found'; end if;
  -- Only after a quote is accepted (documents/advance stages).
  if v_req.status not in ('accepted','documents_pending','documents_submitted',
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
       transaction_ref, transaction_date)
    values (p_request_id, auth.uid(), p_amount_pkr, p_method,
      btrim(p_sender_name), btrim(p_transaction_ref), p_transaction_date)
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
  v_advance numeric(14,2); v_verified numeric(14,2);
  v_entry public.customer_ledger; v_hold timestamptz;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  select * into v_claim from public.customer_payment_claims
  where id = p_claim_id for update;
  if v_claim.id is null then raise exception 'claim_not_found'; end if;
  if v_claim.status <> 'claimed' then raise exception 'claim_not_open'; end if;
  select * into v_req from public.customer_requests
  where id = v_claim.request_id for update;
  -- Bank-credit match: the credit the admin sees must equal the claimed
  -- amount, and its narration/reference must carry the request reference
  -- (AB-000123) or the customer's transaction reference.
  if p_bank_amount_pkr is null or p_bank_amount_pkr <> v_claim.amount_pkr then
    raise exception 'payment_mismatch';
  end if;
  if position(upper(v_req.reference) in upper(coalesce(p_bank_reference,''))) = 0
     and upper(btrim(coalesce(p_bank_reference,'')))
         <> upper(btrim(v_claim.transaction_ref)) then
    raise exception 'payment_mismatch';
  end if;
  select advance_pkr into v_advance from public.customer_quotes
  where request_id = v_req.id and status = 'accepted'
  order by version desc limit 1;
  if v_advance is null then raise exception 'payment_not_open'; end if;

  insert into public.customer_ledger
    (request_id, entry_type, amount_pkr, reference, claim_id, created_by)
  values (v_req.id, 'advance_verified', v_claim.amount_pkr,
          v_req.reference, v_claim.id, auth.uid())
  returning * into v_entry;

  select coalesce(sum(amount_pkr),0) into v_verified
  from public.customer_ledger
  where request_id = v_req.id
    and entry_type in ('advance_verified','balance_verified','adjustment');

  if v_verified >= v_advance then
    update public.customer_payment_claims set
      status = 'verified', reviewed_by = auth.uid(),
      reviewed_at = now(), updated_at = now()
    where id = v_claim.id;
    update public.customer_requests set
      status = 'advance_paid', advance_hold_until = null, updated_at = now()
    where id = v_req.id;
  else
    -- Partial: hold the booking 48 hours from the first claim.
    v_hold := coalesce(v_req.advance_hold_until,
      (select min(created_at) from public.customer_payment_claims
       where request_id = v_req.id) + interval '48 hours');
    update public.customer_payment_claims set
      status = 'verified', hold_until = v_hold,
      reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
    where id = v_claim.id;
    update public.customer_requests set
      status = 'advance_pending', advance_hold_until = v_hold,
      updated_at = now()
    where id = v_req.id;
  end if;
  return v_entry;
end;
$$;

create or replace function public.admin_reject_payment(
  p_claim_id uuid, p_reason text)
returns public.customer_payment_claims
language plpgsql security definer set search_path = ''
as $$
declare v_claim public.customer_payment_claims;
begin
  if not public.is_b2b_admin() then raise exception 'admin_only'; end if;
  if length(btrim(coalesce(p_reason,''))) < 3 then
    raise exception 'reason_required';
  end if;
  update public.customer_payment_claims set
    status = 'rejected', review_reason = btrim(p_reason),
    reviewed_by = auth.uid(), reviewed_at = now(), updated_at = now()
  where id = p_claim_id and status = 'claimed'
  returning * into v_claim;
  if v_claim.id is null then raise exception 'claim_not_open'; end if;
  return v_claim;
end;
$$;

revoke execute on function public.register_document_upload(uuid,uuid,text,text,text,text,integer) from public, anon;
revoke execute on function public.admin_review_document(uuid,text,text) from public, anon;
revoke execute on function public.submit_payment_claim(uuid,numeric,text,text,text,date) from public, anon;
revoke execute on function public.admin_verify_payment(uuid,numeric,text) from public, anon;
revoke execute on function public.admin_reject_payment(uuid,text) from public, anon;
grant execute on function public.register_document_upload(uuid,uuid,text,text,text,text,integer) to authenticated;
grant execute on function public.admin_review_document(uuid,text,text) to authenticated;
grant execute on function public.submit_payment_claim(uuid,numeric,text,text,text,date) to authenticated;
grant execute on function public.admin_verify_payment(uuid,numeric,text) to authenticated;
grant execute on function public.admin_reject_payment(uuid,text) to authenticated;

-- 6. RLS: SELECT-only; writes only via RPCs above. --------------------------
do $$
declare t text;
begin
  foreach t in array array['customer_documents','customer_payment_claims',
    'customer_ledger'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
-- service_role may read/insert (server jobs) but never rewrite history.
revoke all on public.customer_documents from service_role;
revoke all on public.customer_payment_claims from service_role;
revoke all on public.customer_ledger from service_role;
grant select, insert, update, delete on public.customer_documents to service_role;
grant select, insert, update, delete on public.customer_payment_claims to service_role;
grant select, insert on public.customer_ledger to service_role;
revoke update, delete on public.customer_ledger
  from public, anon, authenticated, service_role;

revoke all on public.customer_receipts from public, anon, authenticated;
grant select on public.customer_receipts to authenticated, service_role;

drop policy if exists "customer documents: own or admin" on public.customer_documents;
create policy "customer documents: own or admin" on public.customer_documents
  for select to authenticated
  using (public.is_b2b_admin() or exists (
    select 1 from public.customer_requests r
    where r.id = request_id and r.customer_id = auth.uid()
      and public.is_customer()));

drop policy if exists "payment claims: own or admin" on public.customer_payment_claims;
create policy "payment claims: own or admin" on public.customer_payment_claims
  for select to authenticated
  using ((customer_id = auth.uid() and public.is_customer())
         or public.is_b2b_admin());

drop policy if exists "customer ledger: own or admin" on public.customer_ledger;
create policy "customer ledger: own or admin" on public.customer_ledger
  for select to authenticated
  using (public.is_b2b_admin() or exists (
    select 1 from public.customer_requests r
    where r.id = request_id and r.customer_id = auth.uid()
      and public.is_customer()));

commit;
