# Auth OTP emails via Resend (runbook)

The Supabase project is under Lovable Cloud (free plan: no custom
SMTP, no email-template editor). Instead of migrating the database,
the website server generates the Supabase one-time code with the
admin `generateLink` API (which sends no email itself) and delivers
it through Resend from `no-reply@albahrtravels.com`. Domain
`albahrtravels.com` is verified in Resend; DNS records live in
Spaceship Advanced DNS. Implementation: `src/lib/auth-email.server.ts`

- `POST /api/auth-email`; client helper `src/lib/auth-email.ts`.
  Covers customer app and B2B portal signup, resend, and password
  recovery (including B2B admin forgot-password).

## Enable (owner steps — secrets never in chat or code)

1. Resend dashboard → API Keys → Create API Key
   (name: `Al-Bahr Supabase SMTP` / website OTP, permission:
   Sending access). Copy it once; it is shown only at creation.
2. Vercel → project → Settings → Environment Variables, add for
   **Preview** first:
   - `RESEND_API_KEY` = the key from step 1
   - `AUTH_EMAIL_VIA_RESEND` = `1`
     Redeploy the preview and run the test checklist below with a
     dummy email you control.
3. Only after the preview test passes, add the same two variables
   to **Production** and redeploy.

With the flag unset/`0` or the key missing, every flow falls back
to the previous direct Supabase emails — merging this PR alone
changes nothing. Rollback at any time: set
`AUTH_EMAIL_VIA_RESEND=0` (or remove it) and redeploy.

## Test checklist (dummy email only, never a real customer)

- [ ] Customer register: code arrives from
      `no-reply@albahrtravels.com`, note its length (UI accepts
      6–8 digits), verify works, profile created.
- [ ] Wrong code rejected; expired/old code rejected after resend.
- [ ] Resend code (signup): new code arrives and verifies
      (magiclink code, verify type `email` fallback in UI).
- [ ] Forgot password (customer + B2B + admin): code arrives,
      verify, set new password, sign in with it.
- [ ] Duplicate signup: neutral message, no code, no reveal.
- [ ] Recovery for unknown email: same neutral behaviour.
- [ ] Rate limit: 2nd request within 60s / 6th within an hour is
      refused with a wait message.
- [ ] Existing logins unaffected (admin, Royal Wings, customer).
- [ ] Resend dashboard logs show delivered; check spam folder.
- [ ] Flag off: old Supabase email flow still works.

## Notes / limits

- Resend free tier: 3,000 emails/month, 100/day — monitor usage.
- Codes are single-use; expiry follows the Supabase project OTP
  expiry setting (Lovable showed 3600s).
- The code is never returned to the browser or logged; passwords
  transit the route over HTTPS to Supabase and are never logged.
- Rate limiting is in-memory per server instance (same trade-off
  as `src/lib/rate-limit.server.ts`); Turnstile remains the
  captcha layer on B2B forms once its keys are configured.
