import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleAuthEmail } from "@/lib/auth-email.server";

// POST /api/auth-email — OTP code emails via Resend (flag-gated,
// default off; see src/lib/auth-email.server.ts). With the flag off
// this answers { mode: "fallback" } and clients run the previous
// direct Supabase auth-email flow unchanged.
export const Route = createFileRoute("/api/auth-email")({
  server: {
    handlers: {
      POST: async ({ request }) => handleAuthEmail(request),
    },
  },
});
