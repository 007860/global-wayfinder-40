// Cloudflare Turnstile server-side verification — SERVER ONLY.
//
// Imported by the lead server functions (src/lib/leads.functions.ts)
// and by POST /api/turnstile-verify (src/routes/api.turnstile-verify.ts),
// which the B2B login/register/admin forms and the Umrah booking modal
// call before proceeding (their next step is a direct browser ->
// Supabase auth call or a wa.me navigation, so there is no server
// handler of ours to verify inside).
//
// Configuration (see docs/security-hardening.md for the full runbook):
//   VITE_TURNSTILE_SITE_KEY  public site key, build-time (Vercel env)
//   TURNSTILE_SECRET_KEY     secret key, server-only (Vercel env)
// Turnstile is ON only when BOTH are set. With either missing this is
// a graceful no-op and every form works exactly as before — a
// half-finished setup can never lock customers or partners out.
// Never hardcode either key; the secret must never reach the client.
//
// Tokens are single-use and expire after ~5 minutes, so each form
// verifies exactly once, immediately before the protected action,
// and resets its widget after every attempt.

import { clientIpFromRequest, rateLimit } from "./rate-limit.server";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Actions a widget on this site may be rendered with. */
export const TURNSTILE_ACTIONS = [
  "lead",
  "job-booking",
  "whatsapp-inquiry",
  "umrah-booking",
  "b2b-login",
  "b2b-register",
  "b2b-admin-login",
] as const;

export type TurnstileAction = (typeof TURNSTILE_ACTIONS)[number];

export function isTurnstileAction(value: unknown): value is TurnstileAction {
  return typeof value === "string" && (TURNSTILE_ACTIONS as readonly string[]).includes(value);
}

/**
 * Both keys present in the server environment. Vercel exposes every
 * env var to server functions (the VITE_ prefix only controls what
 * Vite inlines into the client bundle), so the site key is readable
 * here as a configuration check — it is public by design.
 */
export function turnstileServerEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.VITE_TURNSTILE_SITE_KEY);
}

export interface TurnstileVerdict {
  ok: boolean;
  /** True when Turnstile is not configured and the check was skipped. */
  skipped: boolean;
  reason?: string;
}

// Hostnames a genuine token for this site may carry. The Cloudflare
// widget itself is restricted to the hostnames registered in the
// dashboard; this is the matching server-side check. Add a domain
// here (and in the Cloudflare widget) if the site ever moves.
function hostnameAllowed(hostname: unknown): boolean {
  if (typeof hostname !== "string" || !hostname) return false;
  const host = hostname.toLowerCase();
  return (
    host === "albahrtravels.com" ||
    host === "www.albahrtravels.com" ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host.endsWith(".vercel.app")
  );
}

export async function verifyTurnstileToken(
  token: string | undefined | null,
  options: { action: TurnstileAction; remoteIp?: string },
): Promise<TurnstileVerdict> {
  if (!turnstileServerEnabled()) return { ok: true, skipped: true };

  const secret = process.env.TURNSTILE_SECRET_KEY as string;
  if (!token || typeof token !== "string" || token.length > 2048) {
    return { ok: false, skipped: false, reason: "missing_token" };
  }

  const body = new URLSearchParams({
    secret,
    response: token,
    idempotency_key: crypto.randomUUID(),
  });
  if (options.remoteIp && options.remoteIp !== "unknown") {
    body.set("remoteip", options.remoteIp);
  }

  let outcome: {
    success?: boolean;
    action?: string;
    hostname?: string;
    "error-codes"?: string[];
  };
  try {
    const res = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(5000),
    });
    outcome = (await res.json()) as typeof outcome;
  } catch (error) {
    // Fail closed when Turnstile is configured: a network error must
    // not become a captcha bypass. Forms surface a retry/WhatsApp
    // fallback, so a Cloudflare outage degrades, not blocks, leads.
    console.error("[turnstile] siteverify request failed", error);
    return { ok: false, skipped: false, reason: "verify_unreachable" };
  }

  if (outcome.success !== true) {
    console.error("[turnstile] verification failed", {
      action: options.action,
      errorCodes: outcome["error-codes"] ?? [],
    });
    return { ok: false, skipped: false, reason: "verification_failed" };
  }
  if (outcome.action && outcome.action !== options.action) {
    console.error("[turnstile] action mismatch", {
      expected: options.action,
      got: outcome.action,
    });
    return { ok: false, skipped: false, reason: "action_mismatch" };
  }
  if (!hostnameAllowed(outcome.hostname)) {
    console.error("[turnstile] hostname mismatch", {
      action: options.action,
      hostname: outcome.hostname,
    });
    return { ok: false, skipped: false, reason: "hostname_mismatch" };
  }
  return { ok: true, skipped: false };
}

/**
 * POST /api/turnstile-verify — { token, action } -> { ok, skipped }.
 * Used by forms whose protected action happens outside our server
 * (Supabase auth, wa.me). Rate-limited per IP; the verdict reveals
 * nothing beyond ok/not-ok.
 */
export async function handleTurnstileVerify(request: Request): Promise<Response> {
  const json = (payload: unknown, status = 200, retryAfter = 0) =>
    new Response(JSON.stringify(payload), {
      status,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...(retryAfter > 0 ? { "Retry-After": String(retryAfter) } : {}),
      },
    });

  const ip = clientIpFromRequest(request);
  const limit = rateLimit(`turnstile-verify:${ip}`, 30, 10 * 60 * 1000);
  if (!limit.allowed) {
    return json({ ok: false, error: "rate_limited" }, 429, limit.retryAfterSeconds);
  }

  let payload: { token?: unknown; action?: unknown };
  try {
    const text = await request.text();
    if (text.length > 4096) return json({ ok: false, error: "too_large" }, 413);
    payload = JSON.parse(text) as typeof payload;
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }
  if (!isTurnstileAction(payload.action)) {
    return json({ ok: false, error: "invalid_action" }, 400);
  }

  const verdict = await verifyTurnstileToken(
    typeof payload.token === "string" ? payload.token : "",
    { action: payload.action, remoteIp: ip },
  );
  return json({ ok: verdict.ok, skipped: verdict.skipped });
}
