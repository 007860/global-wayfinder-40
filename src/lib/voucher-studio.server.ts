// Voucher Studio document server — SERVER ONLY (re-audit S1).
//
// Imported only by src/routes/api.voucher-studio.ts. The studio HTML is
// imported here with ?raw so it is bundled into the SERVER build only:
// it no longer ships in a public JS chunk that anyone can download to
// forge Al-Bahr-branded vouchers. Do not import this module (or the
// ?raw HTML) from any client component — that would re-publish it.
//
// Access: GET /api/voucher-studio with `Authorization: Bearer <Supabase
// JWT>`. The token is verified server-side (auth.getUser) and the
// caller must have an approved admin row in b2b_agents — the same gate
// as the admin panel tab that embeds the studio. Approved agents do
// NOT get the studio here (partner own-name vouchers are a separate,
// unmerged feature); widening this is an owner decision.
//
// The response is the full studio document; the admin UI renders it in
// the same sandboxed srcDoc iframe as before (no allow-same-origin),
// so the studio scripts still cannot reach the admin session.

import { createClient } from "@supabase/supabase-js";
import studioHtml from "../components/b2b/voucher-studio.html?raw";
import { CSP_NONCE_PATTERN } from "./csp";
import {
  clientIpFromRequest,
  rateLimit,
  rateLimitExceeded,
} from "./rate-limit.server";

const WINDOW_MS = 10 * 60 * 1000;
// Legit use is one fetch per admin opening the tab (plus retries).
const MAX_REQUESTS_PER_WINDOW = 30;
// Failed-auth attempts per IP before we stop spending Supabase auth
// calls on guessed tokens.
const MAX_AUTH_FAILURES_PER_WINDOW = 10;

function jsonError(error: string, status: number, retryAfter = 0): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
  if (retryAfter > 0) headers["Retry-After"] = String(retryAfter);
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers,
  });
}

export async function handleVoucherStudio(
  request: Request,
): Promise<Response> {
  const ip = clientIpFromRequest(request);

  const overall = rateLimit(
    `voucher-studio:${ip}`,
    MAX_REQUESTS_PER_WINDOW,
    WINDOW_MS,
  );
  if (!overall.allowed) {
    return jsonError("rate_limited", 429, overall.retryAfterSeconds);
  }
  const failures = rateLimitExceeded(
    `voucher-studio-auth-fail:${ip}`,
    MAX_AUTH_FAILURES_PER_WINDOW,
    WINDOW_MS,
  );
  if (!failures.allowed) {
    return jsonError("rate_limited", 429, failures.retryAfterSeconds);
  }
  const recordAuthFailure = () => {
    rateLimit(
      `voucher-studio-auth-fail:${ip}`,
      MAX_AUTH_FAILURES_PER_WINDOW,
      WINDOW_MS,
    );
  };

  const supabaseUrl =
    process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "";
  // Prefer the service role (bypasses RLS for the admin-row lookup, same
  // as b2b-notify). Fall back to the publishable key + the caller's JWT,
  // where RLS "select own or admin" still lets the caller read their own
  // row — so the studio keeps working if only public env is configured.
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const publishableKey =
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    "";
  const apiKey = serviceRoleKey || publishableKey;
  if (!supabaseUrl || !apiKey) {
    console.error("[voucher-studio] missing Supabase env vars");
    return jsonError("server_error", 500);
  }

  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token) {
    recordAuthFailure();
    return jsonError("unauthorized", 401);
  }

  const db = createClient(supabaseUrl, apiKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(serviceRoleKey
      ? {}
      : { global: { headers: { Authorization: `Bearer ${token}` } } }),
  });

  const {
    data: { user },
    error: userError,
  } = await db.auth.getUser(token);
  if (userError || !user) {
    recordAuthFailure();
    return jsonError("unauthorized", 401);
  }

  const { data: agentRow, error: agentError } = await db
    .from("b2b_agents")
    .select("role, status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (agentError) {
    console.error("[voucher-studio] admin lookup failed", agentError);
    return jsonError("server_error", 500);
  }
  const isApprovedAdmin =
    agentRow?.role === "admin" && agentRow?.status === "approved";
  if (!isApprovedAdmin) {
    recordAuthFailure();
    return jsonError("forbidden", 403);
  }

  // The studio renders in a sandboxed srcDoc iframe, which inherits
  // the admin page's nonce CSP (script-src has no 'unsafe-inline'
  // and no CDN host allowlist any more — src/lib/csp.ts). The admin
  // UI echoes its page nonce in x-csp-nonce; stamp it onto every
  // script/style tag so the studio's inline script and its four
  // SRI-pinned CDN libraries are allowed by that policy. The value
  // is charset-gated, and only an approved admin ever receives this
  // document, so this cannot inject markup. Without a valid nonce
  // (e.g. local dev, where no CSP header is emitted) the document is
  // served unstamped, exactly as before.
  const pageNonce = request.headers.get("x-csp-nonce") ?? "";
  const document = CSP_NONCE_PATTERN.test(pageNonce)
    ? studioHtml
        .replace(/<script(?=[\s>])/g, `<script nonce="${pageNonce}"`)
        .replace(/<style(?=[\s>])/g, `<style nonce="${pageNonce}"`)
    : studioHtml;

  return new Response(document, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // Authenticated, forgeable template: never cache it anywhere.
      "Cache-Control": "private, no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      // Defence in depth for direct navigation. In the srcDoc iframe
      // this header is not applied — the parent page's nonce CSP is
      // inherited instead, and the nonce stamping above is what lets
      // the studio scripts run under it. For direct navigation the
      // script hosts stay path-pinned to the exact SRI'd files the
      // studio loads; see voucher-studio.html.
      "Content-Security-Policy": [
        "default-src 'none'",
        "script-src 'unsafe-inline' https://cdn.tailwindcss.com/3.4.17 https://unpkg.com/lucide@0.460.0/ https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/ https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/",
        "style-src 'unsafe-inline' https://fonts.googleapis.com",
        "font-src https://fonts.gstatic.com data:",
        "img-src data: blob:",
        "connect-src 'none'",
        "media-src data: blob:",
        "worker-src blob:",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'self'",
      ].join("; "),
    },
  });
}
