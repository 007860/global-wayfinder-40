-- Unified app v8 (18 Dec 2026): admin Settings desk backing store
-- (app_settings), ziyarat snapshot columns, dual-control refund guard,
-- realtime publication for live B2B rates / published settings.
-- DO NOT APPLY until owner merges the PR; then apply once via the
-- Supabase SQL editor (Lovable Cloud project). Idempotent: safe to
-- re-run; seed rows use ON CONFLICT DO NOTHING so owner edits made in
-- the Settings desk are never overwritten by a re-apply.
-- Requires applied first: b2b-portal.sql (is_b2b_admin,
-- b2b_set_updated_at, b2b_rates) and customer-app-slice1.sql +
-- slice3.sql (customer_requests, customer_quotes, customer_refunds,
-- customer_ledger, admin_decide_refund).
--
-- Settings keys seeded below (value is jsonb: number / string / null):
--   advance_per_person_pkr  70000, published (current live rule)
--   ziyarat_price_sar       45,    published (src/lib/customer-spec.ts
--                           ZIYARAT_SAR_PER_PERSON; admin-editable here)
--   refund_policy_text      fault-only summary from customer-spec.ts
--                           REFUND_POLICY.summary, published, so the
--                           desk shows exactly what customers read
--   payment_bank_name / payment_account_title /
--   payment_account_number / payment_iban / payment_raast_id
--                           '',    unpublished, BLANK on purpose: the
--                           company bank account does not exist yet.
--                           Never seed invented account details; the
--                           app must show its honest placeholder while
--                           these are blank/unpublished.
--   announcement_text       '',    unpublished until owner publishes
-- Public (anon + signed-in) can read PUBLISHED rows only; admins
-- (is_b2b_admin) read all rows and are the only writers.

begin;

-- 1. app_settings -----------------------------------------------------------
create table if not exists public.app_settings (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,63}$'),
  value jsonb not null default 'null'::jsonb
    check (length(value::text) <= 8000),
  is_published boolean not null default false,
  description text check (description is null or length(description) <= 300),
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists app_settings_published_idx
  on public.app_settings (is_published, key);

drop trigger if exists app_settings_set_updated_at on public.app_settings;
create trigger app_settings_set_updated_at
  before update on public.app_settings
  for each row execute function public.b2b_set_updated_at();

alter table public.app_settings enable row level security;
revoke all on public.app_settings from public, anon, authenticated;
grant select on public.app_settings to anon, authenticated;
grant insert, update, delete on public.app_settings to authenticated;
revoke all on public.app_settings from service_role;
grant select, insert, update, delete on public.app_settings to service_role;

-- Separate anon/authenticated read policies: is_b2b_admin() EXECUTE is
-- revoked from anon, so the anon policy must not call it.
drop policy if exists "app settings: public read published" on public.app_settings;
create policy "app settings: public read published" on public.app_settings
  for select to anon
  using (is_published = true);

drop policy if exists "app settings: read published or admin" on public.app_settings;
create policy "app settings: read published or admin" on public.app_settings
  for select to authenticated
  using (is_published = true or public.is_b2b_admin());

drop policy if exists "app settings: admin insert" on public.app_settings;
create policy "app settings: admin insert" on public.app_settings
  for insert to authenticated
  with check (public.is_b2b_admin());

drop policy if exists "app settings: admin update" on public.app_settings;
create policy "app settings: admin update" on public.app_settings
  for update to authenticated
  using (public.is_b2b_admin())
  with check (public.is_b2b_admin());

drop policy if exists "app settings: admin delete" on public.app_settings;
create policy "app settings: admin delete" on public.app_settings
  for delete to authenticated
  using (public.is_b2b_admin());

-- Seed defaults (never overwrite owner edits on re-apply).
insert into public.app_settings (key, value, is_published, description) values
  ('advance_per_person_pkr', '70000'::jsonb, true,
   'Advance payable per traveller, in PKR.'),
  ('ziyarat_price_sar', '45'::jsonb, true,
   'Ziyarat add-on price per person, in SAR (customer-spec default 45).'),
  ('refund_policy_text',
   to_jsonb('Refunds are payable only where Al-Bahr is at fault. '
     || 'If a service is not delivered, our booking is incorrect, or the service is not provided, '
     || 'the full amount for that service will be refunded to the same bank account within seven '
     || 'working days, with tracking. '
     || 'For customer-side reasons — change of mind, delayed documents, no-show or missed flight, '
     || 'or incorrect information — the advance is not refundable; only any amount actually '
     || 'recovered from the supplier, if any, will be returned. '
     || 'If a visa is refused, the remaining amount will be refunded after deducting supplier and '
     || 'visa charges, with refusal proof and a complete breakdown shown in the app. '
     || 'Non-refundable ticket or hotel bookings are not confirmed before the visa.'),
   true,
   'Refund policy shown to customers (fault-only; seeded from customer-spec).'),
  ('payment_bank_name', '""'::jsonb, false,
   'Company bank name for customer payments. Blank until account opens.'),
  ('payment_account_title', '""'::jsonb, false,
   'Company account title. Blank until account opens.'),
  ('payment_account_number', '""'::jsonb, false,
   'Company account number. Blank until account opens.'),
  ('payment_iban', '""'::jsonb, false,
   'Company IBAN. Blank until account opens.'),
  ('payment_raast_id', '""'::jsonb, false,
   'Company Raast ID. Blank until account opens.'),
  ('announcement_text', '""'::jsonb, false,
   'Announcement banner text. Publish to show it in the app.')
on conflict (key) do nothing;

-- 2. Ziyarat snapshot columns ----------------------------------------------
-- Request records what the customer asked for; the quote snapshots the
-- SAR price offered at quote time so a later Settings change never
-- rewrites an already-sent quote. No SAR->PKR conversion is stored:
-- the PKR amount, if any, belongs in the itemised quote lines.
alter table public.customer_requests
  add column if not exists ziyarat_included boolean not null default false,
  add column if not exists ziyarat_price_sar numeric(12,2)
    check (ziyarat_price_sar is null or ziyarat_price_sar >= 0);

alter table public.customer_quotes
  add column if not exists ziyarat_included boolean not null default false,
  add column if not exists ziyarat_price_sar numeric(12,2)
    check (ziyarat_price_sar is null or ziyarat_price_sar >= 0),
  add column if not exists ziyarat_notes text
    check (ziyarat_notes is null or length(ziyarat_notes) <= 500);

comment on column public.customer_requests.ziyarat_price_sar is
  'Ziyarat price (SAR) shown/requested at demand time; null = not priced.';
comment on column public.customer_quotes.ziyarat_price_sar is
  'Ziyarat price (SAR) snapshotted on this quote version; null = not priced.';

-- 3. Dual-control refund guard ---------------------------------------------
-- Recreated verbatim from customer-app-slice3.sql with ONE added guard:
-- the admin who proposed a refund cannot decide it (approve OR reject);
-- a different approved admin must decide. Operational note: with only
-- one admin account, that admin''s own proposals cannot be decided at
-- all — a second approved admin account must exist before this is
-- relied on in production.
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
  -- v8 dual control: proposer <> decider.
  if v_row.proposed_by is not null and v_row.proposed_by = auth.uid() then
    raise exception 'refund_self_decide_forbidden';
  end if;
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

revoke execute on function public.admin_decide_refund(uuid,boolean) from public, anon;
grant execute on function public.admin_decide_refund(uuid,boolean) to authenticated;

-- Defence in depth at the table level. NOT VALID so pre-v8 rows decided
-- by their proposer do not block applying this migration; every new
-- insert/update is still checked.
do $$
begin
  if not exists (select 1 from pg_constraint
                 where conname = 'customer_refunds_dual_control_check'
                   and conrelid = 'public.customer_refunds'::regclass) then
    alter table public.customer_refunds
      add constraint customer_refunds_dual_control_check
      check (decided_by is null or proposed_by is null
             or decided_by <> proposed_by) not valid;
  end if;
end $$;

-- 4. Realtime publication ---------------------------------------------------
-- B2B portal now refreshes daily rates live (realtime + focus + 60s
-- poll fallback); published app_settings can drive the customer app
-- announcement the same way. RLS still filters every realtime event,
-- so agents only receive published-rate changes they may read and the
-- public only receives published settings.
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['b2b_rates', 'app_settings'] loop
      if not exists (select 1 from pg_publication_tables
                     where pubname = 'supabase_realtime'
                       and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- 5. Push deep-link note (no SQL change needed) -----------------------------
-- Push payloads are built server-side (src/lib/b2b-notify.server.ts) and
-- already deep-link with the ?tab= convention: admin requests land on
-- /b2b/admin?tab=requests, agent quotes on /b2b?tab=requests. The new
-- Settings desk follows the same convention: /b2b/admin?tab=settings
-- (tab value is in ADMIN_TABS, so an in-app push tap switches tabs
-- without a reload). Customer-app pushes should keep using ?tab= on
-- their app route so the service worker (public/sw.js) navigates the
-- existing window instead of opening a second one.

commit;

-- Verify after applying (run separately, expect 9 seed rows; advance,
-- ziyarat and refund policy published; payment rows blank + unpublished):
--   select key, value, is_published from public.app_settings order by key;
--   select column_name from information_schema.columns
--    where table_schema = 'public' and column_name like 'ziyarat%'
--    order by table_name, column_name;
--   select tablename from pg_publication_tables
--    where pubname = 'supabase_realtime'
--      and tablename in ('b2b_rates', 'app_settings');
