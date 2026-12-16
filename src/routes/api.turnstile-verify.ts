import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleTurnstileVerify } from "@/lib/turnstile.server";

// POST /api/turnstile-verify — server-side Cloudflare Turnstile token
// verification for forms whose protected action runs outside our
// server (B2B login/register/admin via Supabase auth, Umrah booking
// via wa.me). Logic + env vars live in src/lib/turnstile.server.ts;
// with no keys configured this is a graceful no-op ({ ok: true,
// skipped: true }) and forms behave exactly as before.
export const Route = createFileRoute("/api/turnstile-verify")({
  server: {
    handlers: {
      POST: async ({ request }) => handleTurnstileVerify(request),
    },
  },
});
