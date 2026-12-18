// auth-otp — Supabase Edge Function (Deno), server-to-server ONLY.
//
// Why this exists: the Supabase project lives under Lovable Cloud,
// which does not expose the service-role key. The copy configured
// in Vercel is invalid (GoTrue answers 401 "Invalid API key" on
// auth.admin.generateLink), and there is no correct key available
// to put there. Edge Functions, however, run inside the project
// and receive SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY injected by
// the platform automatically. So the Vercel route
// (src/lib/auth-email.server.ts) asks this function to mint the
// one-time code, then emails it itself via Resend. The service
// role key never leaves Supabase.
//
// Security contract:
// - verify_jwt is OFF for this function (supabase/config.toml):
//   the caller has no user JWT. The gate is instead the shared
//   secret in the `x-auth-edge-secret` header, compared in
//   constant time against the AUTH_EDGE_SECRET function secret.
//   The same value is set in Vercel env; it is never committed,
//   never sent to a browser, and this function sends no CORS
//   headers, so browsers cannot use it as a public API.
// - Fail closed: missing/short AUTH_EDGE_SECRET, missing injected
//   Supabase env, or a wrong secret all refuse before any auth
//   call is made.
// - Returns ONLY { ok: true, code } — the email_otp digits — or
//   { ok: true, code: null } for the expected anti-enumeration
//   outcomes (unknown email, duplicate signup). The action link
//   and hashed token from generateLink are discarded here and
//   never leave this function; nothing sensitive is logged
//   (no email, password, code, token or link).
// - Input is re-validated here (action/email/password allow-list,
//   metadata allow-list + length cap, redirectTo allow-list) even
//   though the Vercel caller already validates and rate-limits:
//   rate limiting stays on Vercel, this function trusts nothing
//   beyond the shared secret.
//
// Deploy (Lovable Cloud): deploy this function as `auth-otp` with
// JWT verification disabled, and set the AUTH_EDGE_SECRET secret
// (same generated value as in Vercel, at least 32 characters).

import { createClient } from "jsr:@supabase/supabase-js@2";

// Minimal Deno typing so the repo's eslint/tsc stay quiet; the
// real Deno runtime provides these in the Edge Function.
declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

type AuthOtpAction = "signup" | "recovery" | "resend-signup";

const METADATA_KEYS = [
  "account_type",
  "full_name",
  "whatsapp",
  "city",
  "agency_name",
  "owner_name",
  "cnic",
  "ntn",
  "dts_licence_no",
] as const;

const ALLOWED_REDIRECTS = new Set([
  "https://albahrtravels.com/app",
  "https://www.albahrtravels.com/app",
]);
const DEFAULT_REDIRECT = "https://www.albahrtravels.com/app";

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

// Constant-time secret comparison: hash both sides first so the
// compare loop never leaks length or matching-prefix timing.
async function secretMatches(provided: string, expected: string): Promise<boolean> {
  const encoder = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(provided)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const aBytes = new Uint8Array(a);
  const bBytes = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) diff |= aBytes[i] ^ bBytes[i];
  return diff === 0;
}

// Platform-injected service-role key. Lovable Cloud fills the
// legacy SUPABASE_SERVICE_ROLE_KEY name; newer Supabase projects
// inject SUPABASE_SECRET_KEYS as a JSON object instead, so accept
// either shape — the key itself is never handled by a human.
function injectedServiceRoleKey(): string {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (legacy) return legacy;
  try {
    const parsed = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}") as Record<
      string,
      unknown
    >;
    if (typeof parsed.default === "string") return parsed.default;
    for (const value of Object.values(parsed)) {
      if (typeof value === "string" && value) return value;
    }
  } catch {
    // Fall through to the not_configured refusal below.
  }
  return "";
}

function sanitizeMetadata(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input || typeof input !== "object") return out;
  const record = input as Record<string, unknown>;
  for (const key of METADATA_KEYS) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) {
      out[key] = value.trim().slice(0, 200);
    }
  }
  if (out.account_type && out.account_type !== "customer" && out.account_type !== "agent") {
    delete out.account_type;
  }
  return out;
}

Deno.serve(async (request: Request): Promise<Response> => {
  if (request.method !== "POST") {
    return json({ ok: false, error: "method_not_allowed" }, 405);
  }

  const expectedSecret = Deno.env.get("AUTH_EDGE_SECRET") ?? "";
  if (expectedSecret.length < 32) {
    console.error("[auth-otp] AUTH_EDGE_SECRET missing or too short; refusing");
    return json({ ok: false, error: "not_configured" }, 503);
  }
  const providedSecret = request.headers.get("x-auth-edge-secret") ?? "";
  if (!(await secretMatches(providedSecret, expectedSecret))) {
    return json({ ok: false, error: "unauthorized" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = injectedServiceRoleKey();
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("[auth-otp] injected SUPABASE_URL/service-role key missing");
    return json({ ok: false, error: "not_configured" }, 503);
  }

  let payload: {
    action?: unknown;
    email?: unknown;
    password?: unknown;
    data?: unknown;
    redirectTo?: unknown;
  };
  try {
    const text = await request.text();
    if (text.length > 8192) return json({ ok: false, error: "too_large" }, 413);
    payload = JSON.parse(text) as typeof payload;
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const action = payload.action;
  if (action !== "signup" && action !== "recovery" && action !== "resend-signup") {
    return json({ ok: false, error: "invalid_action" }, 400);
  }
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return json({ ok: false, error: "invalid_email" }, 400);
  }
  const password = typeof payload.password === "string" ? payload.password : "";
  if (action === "signup" && (password.length < 8 || password.length > 200)) {
    return json({ ok: false, error: "invalid_password" }, 400);
  }
  const redirectTo =
    typeof payload.redirectTo === "string" && ALLOWED_REDIRECTS.has(payload.redirectTo)
      ? payload.redirectTo
      : DEFAULT_REDIRECT;

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    // resend-signup has no password (and must not ask for one
    // again): a magiclink code verifies via verifyOtp type
    // "email" and confirms the address, same as the direct path.
    const { data, error } =
      action === "signup"
        ? await supabaseAdmin.auth.admin.generateLink({
            type: "signup",
            email,
            password,
            options: { data: sanitizeMetadata(payload.data), redirectTo },
          })
        : action === "recovery"
          ? await supabaseAdmin.auth.admin.generateLink({
              type: "recovery",
              email,
              options: { redirectTo },
            })
          : await supabaseAdmin.auth.admin.generateLink({
              type: "magiclink",
              email,
              options: { redirectTo },
            });

    if (error) {
      const detail = { action, status: error.status, code: error.code };
      // Expected anti-enumeration outcomes — unknown email on
      // recovery/resend, duplicate/confirmed email on signup —
      // answer code:null so the caller stays generic. Anything
      // else (401 bad key, 429, 5xx) is a real failure: report
      // the upstream status/code to the secret-authenticated
      // caller for its server log, still nothing to the browser.
      const expectedGeneric =
        error.status === 404 ||
        error.status === 422 ||
        error.code === "user_not_found" ||
        error.code === "email_exists" ||
        error.code === "user_already_exists";
      if (expectedGeneric) {
        console.info("[auth-otp] generateLink generic outcome", detail);
        return json({ ok: true, code: null });
      }
      console.error("[auth-otp] generateLink failed", detail);
      return json(
        { ok: false, error: "generate_link_failed", upstreamStatus: error.status, upstreamCode: error.code },
        502,
      );
    }

    const code = data.properties?.email_otp;
    if (!code || !/^\d{6,8}$/.test(code)) {
      console.error("[auth-otp] generateLink returned no usable code", { action });
      return json({ ok: false, error: "no_code" }, 502);
    }
    // Only the digits leave this function — never the action
    // link or hashed token in data.properties.
    return json({ ok: true, code });
  } catch {
    console.error("[auth-otp] unexpected failure", { action });
    return json({ ok: false, error: "unexpected" }, 502);
  }
});
