# Security hardening — Turnstile, CSP nonce, Voucher Studio CDN (16 Dec 2026)

Zero-budget hardening. Nothing here needs a paid plan. Turnstile is
**off until the owner creates a free Cloudflare widget and sets two
env vars**; the CSP nonce change is always on in production.

## 1. Cloudflare Turnstile (CAPTCHA) — owner setup, ~10 minutes

Code is already wired into every public form:

| Form | Widget action | Verified where |
|---|---|---|
| Lead form (visa/medical/flight/hotel/study/countries) | `lead` | Inside `submitLead` server function, before DB/email |
| Job offer booking modal | `job-booking` | Inside `submitLead`, before DB/email |
| Homepage/B2B WhatsApp inquiry | `whatsapp-inquiry` | Inside `submitInquiryLead`, before the Make webhook copy |
| Umrah booking modal | `umrah-booking` | `POST /api/turnstile-verify`, before opening WhatsApp |
| B2B partner login (+ forgot password) | `b2b-login` | `POST /api/turnstile-verify`, before the Supabase sign-in call |
| B2B partner registration | `b2b-register` | `POST /api/turnstile-verify`, before the Supabase sign-up call |
| B2B admin login (+ forgot password) | `b2b-admin-login` | `POST /api/turnstile-verify`, before the Supabase sign-in call |

### Steps

1. Create a free Cloudflare account (no domain/DNS move needed —
   Turnstile works on any site), open **Turnstile → Add widget**.
2. Widget name: `Al-Bahr website`. Hostnames: `albahrtravels.com`
   and `www.albahrtravels.com`. Widget mode: **Managed** (recommended;
   mostly invisible, challenges only suspicious traffic).
3. Copy the **Site Key** and **Secret Key**.
4. In **Vercel → project → Settings → Environment Variables** add,
   for **Production** (and Preview if you want to test there — note
   preview hostnames `*.vercel.app` are accepted server-side, but the
   Cloudflare widget must also list the preview hostname or the
   widget will not render there):
   - `VITE_TURNSTILE_SITE_KEY` = the Site Key (public; inlined into
     the client bundle at build time)
   - `TURNSTILE_SECRET_KEY` = the Secret Key (server-only; never put
     it in code, chat, or any `VITE_` variable)
5. **Redeploy** (env vars only apply to new deployments; the site key
   is build-time). Then test: submit the homepage inquiry form, open
   a lead form, and sign in at `/b2b` — a small "security check"
   widget appears above each submit button.
6. Rollback: delete either env var in Vercel and redeploy. Turnstile
   only activates when **both** keys are present, so a half-finished
   setup can never lock anyone out; with keys unset every form works
   exactly as before.

### Behaviour notes / limits

- Tokens are single-use and expire in ~5 minutes; each form verifies
  once, immediately before the protected action, and resets the
  widget after every attempt. Verification checks Cloudflare's
  `success`, the form `action`, and the `hostname`
  (`albahrtravels.com`, `www.albahrtravels.com`, `localhost`,
  `*.vercel.app` — see `src/lib/turnstile.server.ts`; add a domain
  there and in the Cloudflare widget if the site ever moves).
- If Cloudflare is unreachable while Turnstile is on, verification
  fails closed and forms show a retry/WhatsApp fallback.
- The B2B auth forms call Supabase directly from the browser, so our
  verify endpoint gates the normal UI flow but cannot stop an
  attacker calling the Supabase Auth API directly. The stronger
  option is Supabase's built-in CAPTCHA protection (Supabase
  dashboard → Authentication → Bot and Abuse Protection → enable
  Turnstile with the same secret key, and pass `captchaToken` from
  the forms). That is a dashboard change + small code change; do it
  as a deliberate follow-up, not by accident — once enabled in
  Supabase, tokens must go to Supabase instead of (not as well as)
  our endpoint, because each token can be verified only once.
- A visitor's own WhatsApp message can never be gated server-side;
  Turnstile there protects the office copy and adds friction before
  the wa.me hand-off.

## 2. CSP: `script-src 'unsafe-inline'` removed (nonce-based)

TanStack Router supports a per-request nonce
(`router.options.ssr.nonce`): it stamps the nonce on head scripts
(incl. JSON-LD), `<Scripts />` tags and the streamed hydration
scripts, and emits `<meta property="csp-nonce">` for the client.
Wiring: `src/lib/csp.ts` (policy + nonce), request middleware in
`src/start.ts` (mint nonce, set header on HTML responses),
`src/router.tsx` (pass nonce to the router).

Production policy (per request, `<nonce>` = 128-bit random):

```
default-src 'self';
script-src 'self' 'nonce-<nonce>' https://challenges.cloudflare.com;
script-src-attr 'none';
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
img-src 'self' data: blob: https:;
font-src 'self' data: https://fonts.gstatic.com;
connect-src 'self' https://*.supabase.co wss://*.supabase.co;
frame-src 'self' https://maps.google.com https://www.google.com https://challenges.cloudflare.com;
worker-src 'self' blob:; manifest-src 'self';
media-src 'self' data: blob:; object-src 'none'; base-uri 'self';
form-action 'self' https://wa.me https://api.whatsapp.com;
frame-ancestors 'self'; upgrade-insecure-requests
```

Changes vs the old static `vercel.json` policy:

- `script-src`: `'unsafe-inline'` and the four Voucher Studio CDN
  hosts are gone. The studio iframe inherits the admin page policy;
  `/api/voucher-studio` stamps the admin page's nonce onto the
  studio's script tags (the admin UI echoes it in `x-csp-nonce`), so
  no CDN allowlist is needed. `https://challenges.cloudflare.com`
  is added for the Turnstile widget (script + iframe).
- The static CSP header was removed from `vercel.json` (a static
  header cannot carry a per-request nonce, and two CSP headers are
  enforced as their intersection). Other security headers stay in
  `vercel.json` so static assets keep them. The header is
  production-only; Vite dev/HMR is not blocked.
- **HTML is no longer CDN-cached** (`private, no-store` in
  `src/server.ts`): a shared cache would serve one visitor's nonce
  to everyone, defeating the nonce. This gives back the 60s public
  HTML cache added for TTFB (re-audit P4) — DB-backed pages pay
  their loader round-trip per visitor again. That is the accepted
  cost of nonce CSP; the alternative (prerender + hashed inline
  scripts) is a bigger project.
- `style-src 'unsafe-inline'` **remains**, deliberately: React SSRs
  inline `style="..."` attributes throughout the app, the Tailwind
  Play CDN in the Voucher Studio injects a generated `<style>`
  element at runtime, and toasts/dialogs inject style elements
  client-side. Inline styles cannot run script, and
  `script-src-attr 'none'` already blocks inline event handlers.
  Removing it needs a style-attribute refactor across the app plus
  precompiled studio CSS — future work, not a config flip.
- `img-src https:` remains for Supabase Storage signed URLs and
  off-origin blog images.

If a future feature needs an inline script, do not re-add
`'unsafe-inline'`: render it through the router head/`ScriptOnce`
(automatically nonced) or stamp the page nonce like the Voucher
Studio does.

## 3. Voucher Studio CDN scripts — self-hosting deferred (size)

Measured 16 Dec 2026 from the exact SRI-pinned URLs (hashes verified
against the pins in `src/components/b2b/voucher-studio.html`):

| Script | Bytes | Gzip | Licence | SRI |
|---|---:|---:|---|---|
| Tailwind Play 3.4.17 (`cdn.tailwindcss.com/3.4.17`) | 407,279 | 123,119 | MIT | sha256 |
| Lucide 0.460.0 UMD (`unpkg.com`) | 355,975 | 80,312 | ISC | sha256 |
| jsPDF 2.5.1 UMD (`cdnjs`) | 364,463 | 114,855 | MIT | sha512 |
| html2canvas 1.4.1 (`cdnjs`) | 198,689 | 45,618 | MIT | sha512 |
| **Total** | **1,326,406** | **363,904** | all permit redistribution | |

Decision: **keep the SRI-pinned CDN scripts for now.** Total size is
over the ~1 MB budget and each file is one very long minified line
(up to ~327 KB), which the text-only snapshot-push path used for
this repo may reject — a failed/huge push is worse than the current
control. Licences are not the blocker. Current protection stack:
version pin + SRI (browser refuses altered bytes) + admin-only
authenticated delivery + sandboxed opaque-origin iframe + nonce CSP
with no CDN host allowlist on the site policy.

Revisit when either (a) the push path handles large files, then
vendor all four under `public/vendor/` and point the studio at
same-origin paths (keep SRI), or (b) shrink first: replace Tailwind
Play with precompiled CSS for the studio's classes and Lucide UMD
with only the icons the studio uses — that removes ~763 KB of the
1.33 MB and is the better long-term fix.
