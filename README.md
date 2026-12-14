# AL BAHR HORIZON TRAVELS AND CONSULTANTS — website

Production site: https://www.albahrtravels.com
Lahore travel agency: Umrah packages, visit visas, GAMCA/Wafid medical
appointments, jobs abroad, study abroad, and a B2B partner portal
(`/b2b`, admin at `/b2b/admin`).

## Stack

- TanStack Start (React 19, SSR) + Vite + Tailwind CSS 4, deployed on Vercel
  (Nitro `vercel` preset — see `vite.config.ts`).
- Supabase for data/auth (Umrah packages, blogs, B2B portal, push
  subscriptions). Schema lives in `supabase/`.
- Originally generated with Lovable; the Lovable copy is **not** published —
  only albahrtravels.com is live. Do not republish the Lovable preview.

## Local development

```sh
cp .env.example .env.local   # fill in values (see below)
bun install                  # or npm install
bun run dev                  # vite dev
bun run build                # production build
bun run lint
```

Without Supabase env vars the public pages still render with empty states;
B2B sign-in, admin and push notifications need the full set.

## Environment variables

See `.env.example` for the full list. `SUPABASE_SERVICE_ROLE_KEY`,
`VAPID_PRIVATE_KEY`, `B2B_CRON_SECRET` and the mail API keys are
server-only secrets — never commit them or expose them to the browser.
Only the `VITE_*` publishable values ship in the client bundle.

## Notes for contributors

- `src/server.ts` rewrites unknown paths to a real 404 — when adding a
  route, add its path to `KNOWN_PATHS` there or it will answer 404.
- Expired Umrah packages are hidden by the query in
  `src/lib/listings.functions.ts` (no writes on public GETs).
- Binary assets (logo/favicon) cannot be pushed through every tool;
  coordinate before replacing files in `public/`.
- No test suite or CI yet — verify changes with a local build and a
  phone-width check before merging.
