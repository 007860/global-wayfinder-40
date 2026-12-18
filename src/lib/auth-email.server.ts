// Auth OTP emails via Resend — SERVER ONLY.
//
// Why: the Supabase project lives under Lovable Cloud, whose free
// plan exposes no custom SMTP or email-template editor, so Supabase
// auth emails cannot carry our branding or the {{ .Token }} code.
// Supabase's admin generateLink() creates the same one-time code
// WITHOUT sending any email — designed exactly for custom email
// flows. This handler generates the code server-side and sends it
// through Resend from no-reply@albahrtravels.com (domain verified
// in Resend, DNS in Spaceship). The existing verifyOtp() UI is
// unchanged. No database/user migration, sessions/RLS untouched.
//
// Where generateLink runs: Lovable Cloud does not expose the
// service-role key, and the copy in Vercel proved invalid (401
// "Invalid API key" in runtime logs), with no correct key
// available. So when AUTH_EDGE_SECRET is set, code generation is
// delegated to the `auth-otp` Supabase Edge Function
// (supabase/functions/auth-otp), which receives the real
// SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY injected by the
// platform and returns ONLY the email_otp digits to this route
// over HTTPS, gated by the shared secret. The action link and
// hashed token never leave Supabase. Rate limits, generic
// responses and the Resend send stay here. With AUTH_EDGE_SECRET
// unset, the previous direct generateLink path runs unchanged.
//
// Rollout is flag-gated and fail-safe:
//   AUTH_EMAIL_VIA_RESEND=1   enables this path (default: off)
//   RESEND_API_KEY            Resend API key (Vercel env, secret)
//   AUTH_EDGE_SECRET          shared secret with the auth-otp
//                             Edge Function (same generated value
//                             in Vercel env and Lovable Cloud
//                             function secrets, >= 32 chars)
// With the flag off or the key missing, the handler answers
// { mode: "fallback" } and the client runs the previous direct
// Supabase flow (signUp / resetPasswordForEmail / auth.resend), so
// merging this code changes nothing until the owner adds the key
// and flips the flag. Rollback = flag off (or revert the PR).
//
// Security:
// - The code, hashed token and action link are NEVER returned to
//   the browser and never logged; the code goes only into the
//   Resend email. Passwords transit this route over HTTPS to
//   Supabase and are never logged or stored.
// - Generic responses: recovery/resend always answer the same way
//   whether or not the account exists; duplicate signup does not
//   reveal that the email is registered.
// - Rate limits: per-IP cap plus per-email cooldown (60s) and
//   hourly cap, blunting code-spam / email-bombing. (In-memory,
//   per-instance — same trade-off as rate-limit.server.ts; the
//   Turnstile gate on the forms remains the captcha layer once
//   its keys are configured.)
// - Metadata is allow-listed and length-capped before it reaches
//   Supabase user_metadata.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { clientIpFromRequest, rateLimit } from "./rate-limit.server";

const RESEND_API_URL = "https://api.resend.com/emails";
const FROM = "Al Bahr Horizon Travels <no-reply@albahrtravels.com>";
// Lovable Cloud project gpwwjosckbesylfrqnvg, function auth-otp.
const AUTH_EDGE_URL = "https://gpwwjosckbesylfrqnvg.supabase.co/functions/v1/auth-otp";

export type AuthEmailAction = "signup" | "recovery" | "resend-signup";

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

function json(payload: unknown, status = 200, retryAfter = 0): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...(retryAfter > 0 ? { "Retry-After": String(retryAfter) } : {}),
    },
  });
}

export function authEmailViaResendEnabled(): boolean {
  return process.env.AUTH_EMAIL_VIA_RESEND === "1" && Boolean(process.env.RESEND_API_KEY);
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

function emailHtml(code: string, action: AuthEmailAction): string {
  const purpose =
    action === "recovery"
      ? "Use this code to reset your password."
      : "Use this code to verify your email and finish creating your account.";
  return `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f6f3ec;font-family:Arial,Helvetica,sans-serif;color:#0b2545">
  <div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e3dcc8;border-radius:12px;padding:32px">
    <p style="margin:0 0 4px;font-size:13px;letter-spacing:2px;color:#b8860b;font-weight:bold">AL BAHR HORIZON TRAVELS &amp; CONSULTANTS</p>
    <h1 style="margin:0 0 16px;font-size:22px">Your verification code</h1>
    <p style="margin:0 0 20px;font-size:15px;line-height:1.5">${purpose}</p>
    <p style="margin:0 0 20px;text-align:center;font-size:36px;font-weight:bold;letter-spacing:10px;background:#f6f3ec;border-radius:8px;padding:16px 8px">${code}</p>
    <p style="margin:0 0 8px;font-size:14px;line-height:1.5">This code expires soon and can be used only once. If you request a new code, this one will stop working.</p>
    <p style="margin:0;font-size:14px;line-height:1.5"><strong>Never share this code with anyone.</strong> Al Bahr Horizon Travels will never ask for it by phone or WhatsApp. If you did not request this code, you can ignore this email.</p>
  </div>
</body></html>`;
}

async function sendCodeEmail(
  email: string,
  code: string,
  action: AuthEmailAction,
): Promise<boolean> {
  const subject =
    action === "recovery"
      ? "Your password reset code — Al Bahr Horizon Travels"
      : "Your verification code — Al Bahr Horizon Travels";
  try {
    const res = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY as string}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM,
        to: [email],
        subject,
        html: emailHtml(code, action),
        text: `Your Al Bahr Horizon Travels verification code is: ${code}\n\nIt expires soon and can be used only once. Never share this code with anyone. If you did not request it, ignore this email.`,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      // Status only — never log the code or the request body.
      console.error("[auth-email] Resend send failed", { status: res.status, action });
      return false;
    }
    return true;
  } catch {
    console.error("[auth-email] Resend send unreachable", { action });
    return false;
  }
}

// GoTrue does not set error.code for every failure (notably the
// recovery/magiclink "user not found" 404 arrives with code
// undefined), so logging only error.code made production failures
// undiagnosable ("{ code: undefined }"). Log status/name/message
// instead — never the email, code, token or link. An unknown email
// on recovery is expected anti-enumeration behaviour, not an
// error: generateLink can only mint a recovery code for an
// existing auth user, so unregistered addresses end generic.
function logGenerateLinkFailure(
  action: AuthEmailAction,
  error: { code?: string; status?: number; name?: string; message?: string },
): void {
  const detail = {
    action,
    status: error.status,
    name: error.name,
    code: error.code,
    message: error.message?.slice(0, 200),
  };
  const userNotFound =
    error.status === 404 || /user not found/i.test(error.message ?? "");
  if (userNotFound && action !== "signup") {
    console.info("[auth-email] generateLink: no account for email (generic response)", detail);
  } else {
    console.error("[auth-email] generateLink failed", detail);
  }
}

// The OTP is typed into the app, so the action link is never used,
// but pass an explicit allow-listed redirectTo anyway so link
// generation never depends on the project's Site URL fallback.
// Preview hosts are not on the Supabase redirect allow list
// (albahrtravels.com/**), so they also use the production URL.
function authRedirectTo(host: string | null): string {
  if (host === "albahrtravels.com" || host === "www.albahrtravels.com") {
    return `https://${host}/app`;
  }
  return "https://www.albahrtravels.com/app";
}

// Mint the code via the auth-otp Edge Function, which holds the
// platform-injected service-role key. Returns the digits, or
// undefined for every generic/failure outcome (the caller answers
// mode "generic" either way, so nothing here can leak account
// existence). Failures log status/error codes only — never the
// email, password, secret or code. No silent fallback to the
// direct path: if the secret is configured, this path is the
// configuration, and a failure must stay visible in logs instead
// of masking itself behind the known-invalid Vercel key.
async function generateCodeViaEdge(
  action: AuthEmailAction,
  email: string,
  password: string,
  data: Record<string, string>,
  redirectTo: string,
  secret: string,
): Promise<string | undefined> {
  try {
    const publishableKey =
      process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || "";
    const res = await fetch(AUTH_EDGE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-auth-edge-secret": secret,
        // Publishable key only (already public in the browser
        // bundle); helps gateway routing, grants nothing. The
        // shared secret above is the actual gate.
        ...(publishableKey ? { apikey: publishableKey } : {}),
      },
      body: JSON.stringify({
        action,
        email,
        ...(action === "signup" ? { password, data } : {}),
        redirectTo,
      }),
      signal: AbortSignal.timeout(10000),
    });
    const text = (await res.text()).slice(0, 4096);
    let body: {
      ok?: unknown;
      code?: unknown;
      error?: unknown;
      upstreamStatus?: unknown;
      upstreamCode?: unknown;
    } = {};
    try {
      body = JSON.parse(text) as typeof body;
    } catch {
      // Non-JSON (e.g. gateway 404 before the function is
      // deployed) — handled by the status log below.
    }
    if (res.ok && body.ok === true) {
      // code: null is the function's anti-enumeration answer
      // (unknown email / duplicate signup), not a failure.
      if (body.code === null) {
        console.info("[auth-email] edge generateLink generic outcome", { action });
        return undefined;
      }
      if (typeof body.code === "string" && /^\d{6,8}$/.test(body.code)) {
        return body.code;
      }
      console.error("[auth-email] edge returned no usable code", { action });
      return undefined;
    }
    console.error("[auth-email] edge generateLink failed", {
      action,
      status: res.status,
      error: typeof body.error === "string" ? body.error.slice(0, 100) : undefined,
      upstreamStatus: typeof body.upstreamStatus === "number" ? body.upstreamStatus : undefined,
      upstreamCode:
        typeof body.upstreamCode === "string" ? body.upstreamCode.slice(0, 100) : undefined,
    });
    return undefined;
  } catch {
    console.error("[auth-email] edge function unreachable", { action });
    return undefined;
  }
}

// Direct generateLink with the Vercel service-role key. Kept for
// when AUTH_EDGE_SECRET is unset (and as the rollback path);
// currently known-broken in production because that key is
// invalid and Lovable Cloud does not expose the real one.
async function generateCodeDirect(
  action: AuthEmailAction,
  email: string,
  password: string,
  data: Record<string, string>,
  redirectTo: string,
): Promise<string | undefined> {
  if (action === "signup") {
    const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({
      type: "signup",
      email,
      password,
      options: { data, redirectTo },
    });
    if (error) {
      // Duplicate/confirmed email and any other failure look the
      // same from outside (anti-enumeration).
      logGenerateLinkFailure(action, error);
      return undefined;
    }
    return link.properties?.email_otp;
  }
  if (action === "recovery") {
    const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({
      type: "recovery",
      email,
      options: { redirectTo },
    });
    if (error) {
      logGenerateLinkFailure(action, error);
      return undefined;
    }
    return link.properties?.email_otp;
  }
  // Resend-signup: the account exists but is unconfirmed and we
  // do not have (and must not ask for) the password again. A
  // magiclink code verifies through verifyOtp type "email" and
  // confirms the address; the client tries "signup" first, then
  // "email". Proven in the dummy-email preview test before the
  // flag is enabled in production.
  const { data: link, error } = await supabaseAdmin.auth.admin.generateLink({
    type: "magiclink",
    email,
    options: { redirectTo },
  });
  if (error) {
    logGenerateLinkFailure(action, error);
    return undefined;
  }
  return link.properties?.email_otp;
}

/**
 * POST /api/auth-email
 * { action: "signup" | "recovery" | "resend-signup", email,
 *   password? (signup), data? (signup metadata) }
 * -> { ok, mode: "resend" | "fallback" | "generic" }
 *
 * mode "fallback": feature off/unconfigured — client must run the
 *   previous direct Supabase flow.
 * mode "resend": code generated and emailed via Resend.
 * mode "generic": nothing sent (duplicate signup, unknown email,
 *   or a send failure we must not distinguish); client shows a
 *   neutral message. Recovery/resend always end here or "resend"
 *   with identical client wording.
 */
export async function handleAuthEmail(request: Request): Promise<Response> {
  if (!authEmailViaResendEnabled()) {
    return json({ ok: true, mode: "fallback" });
  }

  // Same-origin only: this route mints auth codes, it is not a
  // public API for other sites.
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host) {
    try {
      if (new URL(origin).host !== host) return json({ ok: false, error: "forbidden" }, 403);
    } catch {
      return json({ ok: false, error: "forbidden" }, 403);
    }
  }

  const ip = clientIpFromRequest(request);
  const ipLimit = rateLimit(`auth-email:ip:${ip}`, 20, 60 * 60 * 1000);
  if (!ipLimit.allowed) {
    return json({ ok: false, error: "rate_limited" }, 429, ipLimit.retryAfterSeconds);
  }

  let payload: {
    action?: unknown;
    email?: unknown;
    password?: unknown;
    data?: unknown;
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

  // Per-email cooldown + hourly cap across all actions, so one
  // inbox cannot be bombed by rotating actions or IPs alone.
  const cooldown = rateLimit(`auth-email:cooldown:${email}`, 1, 60 * 1000);
  if (!cooldown.allowed) {
    return json({ ok: false, error: "rate_limited" }, 429, cooldown.retryAfterSeconds);
  }
  const hourly = rateLimit(`auth-email:email:${email}`, 5, 60 * 60 * 1000);
  if (!hourly.allowed) {
    return json({ ok: false, error: "rate_limited" }, 429, hourly.retryAfterSeconds);
  }

  try {
    const redirectTo = authRedirectTo(host);
    const metadata = sanitizeMetadata(payload.data);
    const edgeSecret = process.env.AUTH_EDGE_SECRET?.trim() ?? "";
    let code: string | undefined;
    if (edgeSecret) {
      if (edgeSecret.length < 32) {
        // Configured but unusable: fail generic and loud in logs
        // rather than silently using the known-invalid direct key.
        console.error("[auth-email] AUTH_EDGE_SECRET set but shorter than 32 chars", { action });
        return json({ ok: true, mode: "generic" });
      }
      code = await generateCodeViaEdge(action, email, password, metadata, redirectTo, edgeSecret);
    } else {
      code = await generateCodeDirect(action, email, password, metadata, redirectTo);
    }

    if (!code || !/^\d{6,8}$/.test(code)) {
      // generateCode* already logged the specific reason; the
      // browser only ever sees the generic mode.
      return json({ ok: true, mode: "generic" });
    }
    const sent = await sendCodeEmail(email, code, action);
    return json({ ok: true, mode: sent ? "resend" : "generic" });
  } catch {
    console.error("[auth-email] unexpected failure", { action });
    return json({ ok: true, mode: "generic" });
  }
}
