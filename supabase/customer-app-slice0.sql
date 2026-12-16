-- Slice 0 (17 Dec 2026): customer/agent/admin separation groundwork.
-- DO NOT APPLY until owner merges the PR; then apply once via Lovable/SQL editor.
-- Idempotent. No customer tables yet — this only closes role hazards.

begin;

-- 1) Approved-agent check must look at role, not status alone.
--    role in ('agent','admin') keeps existing admin behaviour (rates +
--    own test requests) while excluding any future customer row.
create or replace function public.is_approved_b2b_agent()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.b2b_agents
    where user_id = auth.uid()
      and role in ('agent', 'admin')
      and status = 'approved'
  );
$$;

-- 2) Auth trigger: only explicit agent registrations create an agent.
create or replace function public.handle_b2b_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.raw_user_meta_data is null
     or coalesce(new.raw_user_meta_data ->> 'account_type', '') <> 'agent'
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
    coalesce(new.email, ''), 'pending', 'agent'
  ) on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke execute on function public.handle_b2b_new_user() from public, anon, authenticated;

-- 3) One account-type record per auth user. Default customer; agent/admin
--    types can only be set by admin/service role, never self-assigned.
create table if not exists public.app_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  account_type text not null default 'customer'
    check (account_type in ('customer', 'agent', 'admin')),
  display_name text check (display_name is null or length(display_name) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Backfill existing agents/admins (Royal Wings + owner admin keep access).
insert into public.app_profiles (user_id, account_type, display_name)
select user_id, role, owner_name from public.b2b_agents
on conflict (user_id) do update
  set account_type = excluded.account_type, updated_at = now();

create or replace function public.current_account_type()
returns text language sql stable security definer set search_path = ''
as $$
  select account_type from public.app_profiles where user_id = auth.uid();
$$;
revoke execute on function public.current_account_type() from public, anon;
grant execute on function public.current_account_type() to authenticated, service_role;

alter table public.app_profiles enable row level security;
revoke all on public.app_profiles from public, anon, authenticated;
grant select, insert, update on public.app_profiles to authenticated;
grant all on public.app_profiles to service_role;

drop policy if exists "app profiles: select own or admin" on public.app_profiles;
create policy "app profiles: select own or admin" on public.app_profiles
  for select to authenticated
  using (user_id = auth.uid() or public.is_b2b_admin());

-- Self-insert only as customer. No self-update policy: account_type
-- changes are admin/service-role only.
drop policy if exists "app profiles: insert own customer" on public.app_profiles;
create policy "app profiles: insert own customer" on public.app_profiles
  for insert to authenticated
  with check (user_id = auth.uid() and account_type = 'customer');

drop policy if exists "app profiles: admin update" on public.app_profiles;
create policy "app profiles: admin update" on public.app_profiles
  for update to authenticated
  using (public.is_b2b_admin()) with check (public.is_b2b_admin());

commit;
