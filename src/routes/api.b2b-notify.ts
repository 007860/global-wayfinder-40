import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleB2BNotify } from "@/lib/b2b-notify.server";

// POST /api/b2b-notify — B2B web-push sender (immediate + cron reminders).
// Auth and logic live in src/lib/b2b-notify.server.ts (server-only).
export const Route = createFileRoute("/api/b2b-notify")({
  server: {
    handlers: {
      POST: async ({ request }) => handleB2BNotify(request),
    },
  },
});
