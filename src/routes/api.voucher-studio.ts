import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { handleVoucherStudio } from "@/lib/voucher-studio.server";

// GET /api/voucher-studio — authenticated Voucher Studio document
// (re-audit S1). Auth (approved-admin Supabase JWT) and the studio HTML
// itself live in src/lib/voucher-studio.server.ts (server-only), so the
// forgeable template is not part of any public JS chunk.
export const Route = createFileRoute("/api/voucher-studio")({
  server: {
    handlers: {
      GET: async ({ request }) => handleVoucherStudio(request),
    },
  },
});
