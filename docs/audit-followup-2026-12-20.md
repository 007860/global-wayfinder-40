# External audit follow-up — 20 Dec 2026

Production database is the Lovable Cloud Supabase project
`gpwwjosckbesylfrqnvg`. The paused standalone Supabase project is
not production. OTP email already works via the `auth-otp` Edge
Function + Resend (verified 18 Dec); do not "fix" Vercel
`SUPABASE_SERVICE_ROLE_KEY` with a guessed value — Lovable does
not expose the correct key.

## Code-fixed in this PR (active on merge + deploy)

1. **Lead office email via Resend** (`src/lib/leads.functions.ts`).
   `submitLead` now emails `albahrtravelconsultants@gmail.com`
   from `no-reply@albahrtravels.com` using the existing
   `RESEND_API_KEY`, with the lead .txt attached; the old Gmail
   connector path remains a fallback. WhatsApp-inquiry leads
   (`submitInquiryLead`) also email the office; Make webhook is
   now an optional extra. All email paths are fail-soft: a lead
   save/WhatsApp flow never breaks because email failed.
   Note: the `country_leads` DB insert still uses the invalid
   Vercel service-role key, so `saved` may be false — the email
   is the reliable copy until/unless that insert moves behind an
   edge function too.

2. **B2B reminders without a Vercel service-role key**
   (`src/lib/b2b-notify.server.ts` +
   `supabase/functions/b2b-notify-data/`). DB work can run in a
   new Edge Function with the platform-injected service role,
   exposing only named notification actions gated by
   `B2B_NOTIFY_EDGE_SECRET`. **Activation needs owner steps, in
   this order:**
   a. In Lovable Cloud, deploy function `b2b-notify-data`
      (JWT verification disabled) from
      `supabase/functions/b2b-notify-data/index.ts`.
   b. Generate a random secret (>= 32 chars); set it as
      `B2B_NOTIFY_EDGE_SECRET` in Lovable Cloud function secrets.
   c. Set the same value as `B2B_NOTIFY_EDGE_SECRET` in Vercel
      (Production + Preview) and redeploy.
   Until (c), the old direct path runs unchanged (reminders keep
   failing with Invalid API key, as now). Rollback: remove the
   Vercel var.

## Prepared, NOT run — owner approval needed

3. **Anon write-grant revoke**: `supabase/revoke-anon-write-grants.sql`
   revokes INSERT/UPDATE/DELETE from `anon` on all public tables
   (RLS already blocks anon writes; defence-in-depth). SELECT and
   RPC execute grants untouched. Run in Lovable SQL editor only
   after approval, then run the verify query in the file.

## Report only

4. **`OPENAI_API_KEY`** in Vercel is not referenced anywhere in
   this repo (verified by search). Not removed — owner may delete
   it in Vercel if no other project needs it. Likewise
   `LOVABLE_API_KEY` / `GOOGLE_MAIL_API_KEY` / `MAKE_WEBHOOK_URL`
   remain optional fallbacks; lead email no longer depends on them.
