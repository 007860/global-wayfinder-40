-- ============================================================================
-- Al-Bahr Horizon Travels & Consultants — B2B Partner Portal (database)
-- ============================================================================
-- Purpose
--   Creates the tables, auth trigger, helper functions, Row Level Security
--   (RLS) policies and published Visit Visa poster rates for the B2B
--   partner portal:
--     * public.b2b_agents   — one profile per registered partner agency
--     * public.b2b_rates    — daily rates board (admin-managed)
--     * public.b2b_requests — partner requirement / quote requests
--
-- How to run
--   Paste this whole file into the Supabase SQL editor (or run it through
--   Lovable's database query tool) against the website's Supabase project
--   and execute it once. It is idempotent and safe to re-run: tables and
--   indexes use IF NOT EXISTS, functions use CREATE OR REPLACE, policies
--   and triggers are dropped-if-exists before being recreated, and the
--   seed uses ON CONFLICT (seed_key) DO NOTHING so re-running NEVER
--   overwrites rates an admin has edited or published.
--   Note: creating the trigger on auth.users needs a role allowed to do
--   so (the Supabase SQL editor's postgres role can; if a restricted
--   runner refuses that one statement, run just that section in the
--   Supabase SQL editor — the frontend fallback insert policy below
--   still lets a signed-in user create their own pending profile).
--
-- Registration flow
--   Partners register with Supabase Auth email/password, passing this
--   user metadata: agency_name, owner_name, cnic, ntn, dts_licence_no,
--   city, whatsapp. A trigger on auth.users creates their b2b_agents
--   profile immediately (status='pending', role='agent'), so the pending
--   profile exists even while email confirmation is outstanding. An
--   admin then approves/rejects/suspends the agent. Only approved
--   agents can see published rates and submit requests.
--
-- Admin access — IMPORTANT
--   Admin is NEVER granted automatically by email address (that would
--   let whoever registers that email first take over the portal).
--   Admin means a b2b_agents row with role='admin' AND
--   status='approved'. To create the first admin:
--     1. Register normally in the portal with
--        albahrtravelconsultants@gmail.com and confirm the email.
--     2. Verify in Supabase Auth that this account really is yours.
--     3. Run the commented-out promotion snippet at the END of this
--        file once, in the Supabase SQL editor.
--
-- Seed data
--   The 44 Visit Visa rows seeded at the end are the official poster
--   rates, PUBLISHED (is_published = true) per the owner's order on
--   12 Dec 2026, so approved agents see them on the Daily Rates board
--   immediately. Where the poster differed from the older price list,
--   the poster wins. An admin can edit any price to a B2B net rate at
--   any time; re-running this file will not overwrite those edits
--   (ON CONFLICT (seed_key) DO NOTHING).
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- Tables
-- ----------------------------------------------------------------------------

create table if not exists public.b2b_agents (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null unique
                   references auth.users (id) on delete cascade,
  agency_name    text not null,
  owner_name     text not null,
  cnic           text not null,
  ntn            text,
  dts_licence_no text,
  city           text not null,
  whatsapp       text not null,
  email          text not null,
  status         text not null default 'pending'
                   constraint b2b_agents_status_check
                   check (status in ('pending', 'approved', 'rejected', 'suspended')),
  role           text not null default 'agent'
                   constraint b2b_agents_role_check
                   check (role in ('agent', 'admin')),
  approved_at    timestamptz,
  approved_by    uuid,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.b2b_rates (
  id             uuid primary key default gen_random_uuid(),
  seed_key       text unique,
  category       text not null
                   constraint b2b_rates_category_check
                   check (category in ('visit_visa', 'air_ticket', 'umrah', 'gamca')),
  title          text not null,
  subtitle       text,
  price          numeric(14, 2)
                   constraint b2b_rates_price_check check (price is null or price >= 0),
  currency       text not null default 'PKR',
  unit_label     text,
  notes          text,
  is_published   boolean not null default false,
  sort_order     integer not null default 0,
  valid_from     date,
  valid_until    date,
  created_by     uuid,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint b2b_rates_validity_check
    check (valid_from is null or valid_until is null or valid_until >= valid_from)
);

create table if not exists public.b2b_requests (
  id                  uuid primary key default gen_random_uuid(),
  agent_id            uuid not null
                        references public.b2b_agents (id) on delete cascade,
  service_type        text not null
                        constraint b2b_requests_service_type_check
                        check (service_type in ('air_ticket', 'visit_visa', 'umrah', 'gamca', 'other')),
  title               text,
  route_from          text,
  route_to            text,
  destination_country text,
  travel_date         date,
  return_date         date,
  travellers_count    integer
                        constraint b2b_requests_travellers_check
                        check (travellers_count is null or travellers_count > 0),
  details             jsonb not null default '{}'::jsonb
                        constraint b2b_requests_details_check
                        check (jsonb_typeof(details) = 'object'),
  notes               text,
  status              text not null default 'pending'
                        constraint b2b_requests_status_check
                        check (status in ('pending', 'quoted', 'confirmed', 'completed', 'cancelled')),
  quote_text          text,
  quote_amount        numeric(14, 2)
                        constraint b2b_requests_quote_amount_check
                        check (quote_amount is null or quote_amount >= 0),
  quote_currency      text not null default 'PKR',
  quoted_at           timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint b2b_requests_dates_check
    check (travel_date is null or return_date is null or return_date >= travel_date)
  -- Deliberately NO internal admin_notes column here: agents can read
  -- their own requests, so internal notes must never live on this table.
);

create index if not exists b2b_agents_status_idx
  on public.b2b_agents (status);
create index if not exists b2b_agents_role_status_idx
  on public.b2b_agents (role, status);
create index if not exists b2b_rates_board_idx
  on public.b2b_rates (category, is_published, sort_order);
create index if not exists b2b_requests_agent_idx
  on public.b2b_requests (agent_id, created_at desc);
create index if not exists b2b_requests_status_idx
  on public.b2b_requests (status, created_at desc);

-- ----------------------------------------------------------------------------
-- updated_at maintenance
-- ----------------------------------------------------------------------------

create or replace function public.b2b_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists b2b_agents_set_updated_at on public.b2b_agents;
create trigger b2b_agents_set_updated_at
  before update on public.b2b_agents
  for each row execute function public.b2b_set_updated_at();

drop trigger if exists b2b_rates_set_updated_at on public.b2b_rates;
create trigger b2b_rates_set_updated_at
  before update on public.b2b_rates
  for each row execute function public.b2b_set_updated_at();

drop trigger if exists b2b_requests_set_updated_at on public.b2b_requests;
create trigger b2b_requests_set_updated_at
  before update on public.b2b_requests
  for each row execute function public.b2b_set_updated_at();

-- ----------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so RLS policies can check the
-- caller's agent row without recursing into b2b_agents' own policies;
-- empty search_path + fully-qualified names keep them hijack-safe)
-- ----------------------------------------------------------------------------

create or replace function public.is_b2b_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.b2b_agents
    where user_id = auth.uid()
      and role = 'admin'
      and status = 'approved'
  );
$$;

create or replace function public.is_approved_b2b_agent()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.b2b_agents
    where user_id = auth.uid()
      and status = 'approved'
  );
$$;

create or replace function public.current_b2b_agent_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id
  from public.b2b_agents
  where user_id = auth.uid()
  limit 1;
$$;

revoke execute on function public.is_b2b_admin()          from public, anon;
revoke execute on function public.is_approved_b2b_agent() from public, anon;
revoke execute on function public.current_b2b_agent_id()  from public, anon;
grant execute on function public.is_b2b_admin()          to authenticated, service_role;
grant execute on function public.is_approved_b2b_agent() to authenticated, service_role;
grant execute on function public.current_b2b_agent_id()  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Auto-create the pending agent profile on Supabase Auth sign-up.
-- Only sign-ups carrying B2B registration metadata (agency_name key)
-- get a profile, so unrelated auth users are untouched. Status/role
-- are hard-coded: metadata can never self-approve or self-promote.
-- ----------------------------------------------------------------------------

create or replace function public.handle_b2b_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_user_meta_data is null
     or not (new.raw_user_meta_data ? 'agency_name') then
    return new;
  end if;

  insert into public.b2b_agents (
    user_id, agency_name, owner_name, cnic, ntn, dts_licence_no,
    city, whatsapp, email, status, role
  ) values (
    new.id,
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'agency_name'), ''), ''),
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'owner_name'), ''), ''),
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'cnic'), ''), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'ntn'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'dts_licence_no'), ''),
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'city'), ''), ''),
    coalesce(nullif(btrim(new.raw_user_meta_data ->> 'whatsapp'), ''), ''),
    coalesce(new.email, ''),
    'pending',
    'agent'
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke execute on function public.handle_b2b_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_b2b_agent on auth.users;
create trigger on_auth_user_created_b2b_agent
  after insert on auth.users
  for each row execute function public.handle_b2b_new_user();

-- ----------------------------------------------------------------------------
-- Row Level Security
--   anon: no access at all.
--   agent: own profile (read), own requests (read + create while
--          approved), published rates (read while approved).
--   admin (role='admin' AND status='approved'): everything below.
--   Agents have NO update policy anywhere, so they cannot change their
--   own status/role or any quote fields.
-- ----------------------------------------------------------------------------

alter table public.b2b_agents   enable row level security;
alter table public.b2b_rates    enable row level security;
alter table public.b2b_requests enable row level security;

-- Revoke from authenticated too: Supabase default privileges can leave
-- DELETE/TRUNCATE/TRIGGER/REFERENCES behind, and RLS does not govern
-- TRUNCATE. Re-grant only the operations the portal actually uses.
revoke all on public.b2b_agents   from public, anon, authenticated;
revoke all on public.b2b_rates    from public, anon, authenticated;
revoke all on public.b2b_requests from public, anon, authenticated;

grant select, insert, update         on public.b2b_agents   to authenticated;
grant select, insert, update, delete on public.b2b_rates    to authenticated;
grant select, insert, update, delete on public.b2b_requests to authenticated;

grant all on public.b2b_agents   to service_role;
grant all on public.b2b_rates    to service_role;
grant all on public.b2b_requests to service_role;

-- b2b_agents ---------------------------------------------------------------

drop policy if exists "b2b agents: select own or admin" on public.b2b_agents;
create policy "b2b agents: select own or admin"
  on public.b2b_agents
  for select
  to authenticated
  using (user_id = auth.uid() or public.is_b2b_admin());

-- Frontend fallback if the auth trigger did not run: a signed-in user
-- may create ONLY their own profile, ONLY as pending/agent, with no
-- admin fields set and the email matching their auth account.
drop policy if exists "b2b agents: insert own pending profile" on public.b2b_agents;
create policy "b2b agents: insert own pending profile"
  on public.b2b_agents
  for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and role = 'agent'
    and approved_at is null
    and approved_by is null
    and lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "b2b agents: admin update" on public.b2b_agents;
create policy "b2b agents: admin update"
  on public.b2b_agents
  for update
  to authenticated
  using (public.is_b2b_admin())
  with check (public.is_b2b_admin());

-- (No agent update policy and no delete policy: agents cannot change
--  their own status/role, and profiles are removed only by deleting
--  the auth user, which cascades, or via the service role.)

-- b2b_rates ----------------------------------------------------------------

drop policy if exists "b2b rates: select published or admin" on public.b2b_rates;
create policy "b2b rates: select published or admin"
  on public.b2b_rates
  for select
  to authenticated
  using (
    public.is_b2b_admin()
    or (
      is_published = true
      and public.is_approved_b2b_agent()
      and (valid_from is null or valid_from <= current_date)
      and (valid_until is null or valid_until >= current_date)
    )
  );

drop policy if exists "b2b rates: admin insert" on public.b2b_rates;
create policy "b2b rates: admin insert"
  on public.b2b_rates
  for insert
  to authenticated
  with check (public.is_b2b_admin());

drop policy if exists "b2b rates: admin update" on public.b2b_rates;
create policy "b2b rates: admin update"
  on public.b2b_rates
  for update
  to authenticated
  using (public.is_b2b_admin())
  with check (public.is_b2b_admin());

drop policy if exists "b2b rates: admin delete" on public.b2b_rates;
create policy "b2b rates: admin delete"
  on public.b2b_rates
  for delete
  to authenticated
  using (public.is_b2b_admin());

-- b2b_requests -------------------------------------------------------------

drop policy if exists "b2b requests: select own or admin" on public.b2b_requests;
create policy "b2b requests: select own or admin"
  on public.b2b_requests
  for select
  to authenticated
  using (
    public.is_b2b_admin()
    or (
      public.is_approved_b2b_agent()
      and agent_id = public.current_b2b_agent_id()
    )
  );

-- Approved agents create requests only for themselves, only as
-- 'pending', and cannot set any quote fields.
drop policy if exists "b2b requests: approved agent insert own" on public.b2b_requests;
create policy "b2b requests: approved agent insert own"
  on public.b2b_requests
  for insert
  to authenticated
  with check (
    public.is_approved_b2b_agent()
    and agent_id = public.current_b2b_agent_id()
    and status = 'pending'
    and quote_text is null
    and quote_amount is null
    and quote_currency = 'PKR'
    and quoted_at is null
  );

drop policy if exists "b2b requests: admin update" on public.b2b_requests;
create policy "b2b requests: admin update"
  on public.b2b_requests
  for update
  to authenticated
  using (public.is_b2b_admin())
  with check (public.is_b2b_admin());

drop policy if exists "b2b requests: admin delete" on public.b2b_requests;
create policy "b2b requests: admin delete"
  on public.b2b_requests
  for delete
  to authenticated
  using (public.is_b2b_admin());


-- ----------------------------------------------------------------------------
-- Hardening (security audit, 12 Dec 2026)
--   * No internal-notes column on b2b_agents: agents can SELECT their
--     own row, so internal notes must never live there.
--   * Bound supplied text/JSON sizes against abuse.
-- ----------------------------------------------------------------------------

alter table public.b2b_agents drop column if exists admin_notes;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'b2b_agents_text_limits') then
    alter table public.b2b_agents add constraint b2b_agents_text_limits check (
      length(agency_name) <= 200 and length(owner_name) <= 200
      and length(cnic) <= 30 and length(coalesce(ntn, '')) <= 50
      and length(coalesce(dts_licence_no, '')) <= 50
      and length(city) <= 100 and length(whatsapp) <= 30
      and length(email) <= 320
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'b2b_rates_text_limits') then
    alter table public.b2b_rates add constraint b2b_rates_text_limits check (
      length(coalesce(seed_key, '')) <= 200 and length(title) <= 300
      and length(coalesce(subtitle, '')) <= 500
      and length(currency) <= 10 and length(coalesce(unit_label, '')) <= 100
      and length(coalesce(notes, '')) <= 2000
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'b2b_requests_text_limits') then
    alter table public.b2b_requests add constraint b2b_requests_text_limits check (
      length(coalesce(title, '')) <= 300
      and length(coalesce(route_from, '')) <= 300
      and length(coalesce(route_to, '')) <= 300
      and length(coalesce(destination_country, '')) <= 300
      and length(coalesce(notes, '')) <= 5000
      and length(coalesce(quote_text, '')) <= 5000
      and length(quote_currency) <= 10
      and (travellers_count is null or travellers_count <= 1000)
      and pg_column_size(details) <= 16384
    );
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- Seed: Visit Visa poster rates (44 priced rows, all published)
-- Source: official Al-Bahr visit-visa poster, transcribed exactly;
-- published per the owner's order on 12 Dec 2026 (poster wins over the
-- older visit-visa-prices.json where they differ). Bahrain document
-- lines are not priced rows; the docs/processing details are in the
-- notes of the Bahrain E-Visa rows. Unlabelled poster rows keep a NULL
-- subtitle rather than an invented label. ON CONFLICT DO NOTHING keeps
-- admin edits intact when this file is re-run.
-- ----------------------------------------------------------------------------

insert into public.b2b_rates
  (seed_key, category, title, subtitle, price, currency, notes, is_published, sort_order)
values
  ('visit_visa:malaysia:1', 'visit_visa', 'Malaysia', 'Normal', 15500, 'PKR', NULL, true, 10),
  ('visit_visa:malaysia:2', 'visit_visa', 'Malaysia', 'Done Base (24-48 hrs)', 20500, 'PKR', 'Processing: 24-48 hrs.', true, 20),
  ('visit_visa:malaysia:3', 'visit_visa', 'Malaysia', 'Multiple (Done Base)', 63000, 'PKR', NULL, true, 30),
  ('visit_visa:malaysia:4', 'visit_visa', 'Malaysia', 'Reference Number (Clearance)', 13000, 'PKR', NULL, true, 40),
  ('visit_visa:indonesia:1', 'visit_visa', 'Indonesia', 'Normal (Passport, Pic, ID Card, Bank Statement & Account Maintenance Letter)', 25000, 'PKR', 'Docs: Passport, Pic, ID Card, Bank Statement & Account Maintenance Letter.', true, 50),
  ('visit_visa:indonesia:2', 'visit_visa', 'Indonesia', 'Done Base (Passport, Pic & ID Card)', 30000, 'PKR', 'Docs: Passport, Pic & ID Card.', true, 60),
  ('visit_visa:thailand:1', 'visit_visa', 'Thailand', 'Normal (Passport, Pic, ID Card, Bank Statement & Account Maintenance Letter)', 19000, 'PKR', 'Docs: Passport, Pic, ID Card, Bank Statement & Account Maintenance Letter.', true, 70),
  ('visit_visa:thailand:2', 'visit_visa', 'Thailand', 'Done Base (Passport, Pic, ID Card & Bank Account Details)', 45500, 'PKR', 'Docs: Passport, Pic, ID Card & Bank Account Details.', true, 80),
  ('visit_visa:thailand:3', 'visit_visa', 'Thailand', 'Done Base (Passport, Pic & ID Card)', 71000, 'PKR', 'Docs: Passport, Pic & ID Card.', true, 90),
  ('visit_visa:sri-lanka:1', 'visit_visa', 'Sri Lanka', '(Passport, Pic, ID Card)', 13500, 'PKR', 'Docs: Passport, Pic, ID Card.', true, 100),
  ('visit_visa:bahrain:1', 'visit_visa', 'Bahrain', 'E-Visa 14 Days Single Entry (Normal)', 15500, 'PKR', 'E-Visa. Processing: 7-10 WD. Normal docs: Passport, Pic, ID Card. If applicant has an Alethashi name, Done Base will be applicable (Rates below) 60 / 75 / 110 (as printed on poster).', true, 110),
  ('visit_visa:bahrain:2', 'visit_visa', 'Bahrain', 'E-Visa 90 Days Multiple Entry (Normal)', 19500, 'PKR', 'E-Visa. Processing: 7-10 WD. Normal docs: Passport, Pic, ID Card. If applicant has an Alethashi name, Done Base will be applicable (Rates below) 60 / 75 / 110 (as printed on poster).', true, 120),
  ('visit_visa:bahrain:3', 'visit_visa', 'Bahrain', 'E-Visa 1 Year Multiple Entry (Normal)', 55000, 'PKR', 'E-Visa. Processing: 7-10 WD. Normal docs: Passport, Pic, ID Card. If applicant has an Alethashi name, Done Base will be applicable (Rates below) 60 / 75 / 110 (as printed on poster).', true, 130),
  ('visit_visa:bahrain:4', 'visit_visa', 'Bahrain', 'E-Visa 14 Days (Done Base)', 27500, 'PKR', 'E-Visa. Processing: 7-10 WD. Done Base docs: Passport, Pic, ID Card & Bank Account Details. If applicant has an Alethashi name, Done Base will be applicable (Rates below) 60 / 75 / 110 (as printed on poster).', true, 140),
  ('visit_visa:bahrain:5', 'visit_visa', 'Bahrain', 'E-Visa 90 Days (Done Base)', 36000, 'PKR', 'E-Visa. Processing: 7-10 WD. Done Base docs: Passport, Pic, ID Card & Bank Account Details. If applicant has an Alethashi name, Done Base will be applicable (Rates below) 60 / 75 / 110 (as printed on poster).', true, 150),
  ('visit_visa:bahrain:6', 'visit_visa', 'Bahrain', 'E-Visa 1 Year Multiple (Done Base)', 58000, 'PKR', 'E-Visa. Processing: 7-10 WD. Done Base docs: Passport, Pic, ID Card & Bank Account Details. If applicant has an Alethashi name, Done Base will be applicable (Rates below) 60 / 75 / 110 (as printed on poster).', true, 160),
  ('visit_visa:vietnam:1', 'visit_visa', 'Vietnam', 'Normal (Passport, Pic, ID Card, Bank Statement & Account Maintenance Letter)', 15500, 'PKR', 'Docs: Passport, Pic, ID Card, Bank Statement & Account Maintenance Letter.', true, 170),
  ('visit_visa:vietnam:2', 'visit_visa', 'Vietnam', 'Done Base (Passport, Pic & ID Card)', 3420, 'PKR', 'Docs: Passport, Pic & ID Card.', true, 180),
  ('visit_visa:nepal:1', 'visit_visa', 'Nepal', 'E-Visa with Docs 15 Days (Normal), 15-18 WD', 21000, 'PKR', 'Processing: 15-18 WD.', true, 190),
  ('visit_visa:nepal:2', 'visit_visa', 'Nepal', 'E-Visa without Docs 15 Days (Done Base), 15-18 WD', 25000, 'PKR', 'Processing: 15-18 WD.', true, 200),
  ('visit_visa:nepal:3', 'visit_visa', 'Nepal', 'E-Visa with Docs 30 Days (Normal), 15-18 WD', 28000, 'PKR', 'Processing: 15-18 WD.', true, 210),
  ('visit_visa:nepal:4', 'visit_visa', 'Nepal', 'E-Visa without Docs 30 Days (Normal), 15-18 WD', 33000, 'PKR', 'Processing: 15-18 WD.', true, 220),
  ('visit_visa:bangladesh:1', 'visit_visa', 'Bangladesh', 'Normal', 41000, 'PKR', NULL, true, 230),
  ('visit_visa:bangladesh:2', 'visit_visa', 'Bangladesh', 'Done Base', 51000, 'PKR', NULL, true, 240),
  ('visit_visa:tajikistan:1', 'visit_visa', 'Tajikistan', 'Normal', 43500, 'PKR', NULL, true, 250),
  ('visit_visa:tajikistan:2', 'visit_visa', 'Tajikistan', 'Done Base', 51500, 'PKR', NULL, true, 260),
  ('visit_visa:uzbekistan:1', 'visit_visa', 'Uzbekistan', 'Normal', 41000, 'PKR', NULL, true, 270),
  ('visit_visa:uzbekistan:2', 'visit_visa', 'Uzbekistan', 'Done Base', 51500, 'PKR', NULL, true, 280),
  ('visit_visa:ethiopia:1', 'visit_visa', 'Ethiopia', 'Done Base', 28500, 'PKR', NULL, true, 290),
  ('visit_visa:kenya:1', 'visit_visa', 'Kenya', 'Done Base', 21000, 'PKR', NULL, true, 300),
  ('visit_visa:malawi:1', 'visit_visa', 'Malawi', NULL, 53500, 'PKR', NULL, true, 310),
  ('visit_visa:malawi:2', 'visit_visa', 'Malawi', 'Done Base', 161000, 'PKR', NULL, true, 320),
  ('visit_visa:malawi:3', 'visit_visa', 'Malawi', NULL, 188000, 'PKR', NULL, true, 330),
  ('visit_visa:namibia:1', 'visit_visa', 'Namibia', NULL, 28500, 'PKR', NULL, true, 340),
  ('visit_visa:tanzania:1', 'visit_visa', 'Tanzania', NULL, 28000, 'PKR', NULL, true, 350),
  ('visit_visa:tanzania:2', 'visit_visa', 'Tanzania', 'Done Base', 88000, 'PKR', NULL, true, 360),
  ('visit_visa:tanzania:3', 'visit_visa', 'Tanzania', 'Done Base', 138000, 'PKR', NULL, true, 370),
  ('visit_visa:tanzania:4', 'visit_visa', 'Tanzania', 'Done Base (Afghani)', 168000, 'PKR', NULL, true, 380),
  ('visit_visa:uganda:1', 'visit_visa', 'Uganda', 'Done Base', 25500, 'PKR', NULL, true, 390),
  ('visit_visa:zimbabwe:1', 'visit_visa', 'Zimbabwe', NULL, 18000, 'PKR', NULL, true, 400),
  ('visit_visa:zimbabwe:2', 'visit_visa', 'Zimbabwe', 'Done Base (DOB must under 2000)', 313000, 'PKR', NULL, true, 410),
  ('visit_visa:zimbabwe:3', 'visit_visa', 'Zimbabwe', 'Done Base (DOB 2000 & Above)', 343000, 'PKR', NULL, true, 420),
  ('visit_visa:zambia:1', 'visit_visa', 'Zambia', NULL, 28000, 'PKR', NULL, true, 430),
  ('visit_visa:zambia:2', 'visit_visa', 'Zambia', 'Done Base', 178000, 'PKR', NULL, true, 440)
on conflict (seed_key) do nothing;

commit;

-- ============================================================================
-- ONE-TIME ADMIN PROMOTION — run manually, do NOT uncomment in this file.
-- Only after albahrtravelconsultants@gmail.com has registered in the
-- portal, confirmed its email, and you have verified in Supabase Auth
-- that the account is really yours, run this once in the SQL editor.
-- It matches on the AUTH account email (not just the profile email),
-- so a profile row that merely claims this address cannot be promoted.
--
--   update public.b2b_agents as a
--   set role = 'admin',
--       status = 'approved',
--       approved_at = now(),
--       approved_by = a.id
--   from auth.users as u
--   where a.user_id = u.id
--     and lower(u.email) = lower('albahrtravelconsultants@gmail.com');
--
-- Then verify exactly one row came back as admin/approved:
--
--   select a.email, a.agency_name, a.role, a.status
--   from public.b2b_agents as a
--   join auth.users as u on u.id = a.user_id
--   where lower(u.email) = lower('albahrtravelconsultants@gmail.com');
-- ============================================================================
