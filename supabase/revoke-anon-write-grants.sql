-- Revoke anon write grants (audit follow-up, 20 Dec 2026)
-- =========================================================
-- STATUS: PREPARED ONLY — NOT RUN. Run only after owner approval,
-- in the Lovable Cloud SQL editor (production project
-- gpwwjosckbesylfrqnvg). No data is changed by this file.
--
-- Finding: the `anon` role holds INSERT/UPDATE/DELETE grants on
-- tables such as public.user_roles and public.umrah_packages.
-- RLS currently blocks anon writes, so this is defence-in-depth,
-- not an open hole. SELECT grants are left untouched (public
-- pages read published blogs/packages/settings as anon), and
-- RPC EXECUTE grants are untouched (customer/B2B writes go
-- through authenticated RPCs, not anon table writes).
--
-- Before running, optionally inspect current grants:
--   select table_name, privilege_type
--   from information_schema.role_table_grants
--   where grantee = 'anon' and table_schema = 'public'
--     and privilege_type in ('INSERT','UPDATE','DELETE')
--   order by table_name, privilege_type;
--
-- The DO block covers every current public table (including
-- user_roles, umrah_packages, country_leads, blogs,
-- analytics_counters, ai_gen_events, app_settings, b2b_*,
-- customer_*, app_profiles) so tables created outside this repo
-- are not missed. If a future public form ever needs anon table
-- INSERT, grant it back on that one table with an RLS policy —
-- do not re-grant broadly.

begin;

do $$
declare
  t record;
begin
  for t in
    select tablename
    from pg_tables
    where schemaname = 'public'
  loop
    execute format(
      'revoke insert, update, delete on public.%I from anon',
      t.tablename
    );
  end loop;
end $$;

commit;

-- Verify afterwards (expect zero rows):
--   select table_name, privilege_type
--   from information_schema.role_table_grants
--   where grantee = 'anon' and table_schema = 'public'
--     and privilege_type in ('INSERT','UPDATE','DELETE');
