// b2b-notify-data — Supabase Edge Function (Deno), server-to-server ONLY.
//
// Why: B2B web-push reminders (src/lib/b2b-notify.server.ts) need
// service-role DB access, but Lovable Cloud does not expose the
// service-role key and the copy in Vercel is invalid (401 "Invalid
// API key", 608 failed reminder queries 14-20 Dec 2026). Like
// auth-otp, this function runs inside the project with the
// platform-injected service role; the key never leaves Supabase.
// Push sending (VAPID) stays on Vercel.
//
// Security contract:
// - verify_jwt OFF (supabase/config.toml); gate is the shared secret
//   in `x-b2b-notify-secret`, constant-time compared against the
//   B2B_NOTIFY_EDGE_SECRET function secret. Same value in Vercel
//   env; never committed, never sent to a browser, no CORS headers.
// - Fail closed: missing/short secret or missing injected env
//   refuses before any DB call.
// - ONLY the named actions below — not a generic DB proxy. Inputs
//   are re-validated (ids, side enum, timestamps, counts) even
//   though the Vercel caller already authorizes cron/JWT callers.
// - Nothing sensitive is logged (no token, subscription keys, PII).
//
// Deploy (Lovable Cloud): deploy as `b2b-notify-data`, JWT
// verification disabled, set B2B_NOTIFY_EDGE_SECRET (>= 32 chars),
// THEN set the same value in Vercel env and redeploy. Until the
// Vercel var is set, the old direct path runs unchanged.

import { createClient } from "jsr:@supabase/supabase-js@2";

declare const Deno: {
  env: { get(name: string): string | undefined };
  serve(handler: (request: Request) => Promise<Response>): void;
};

const REQUEST_SELECT =
  "id, agent_id, title, service_type, status, quote_text, quote_amount, " +
  "quoted_at, created_at, admin_seen_at, agent_seen_at, " +
  "admin_last_notified_at, agent_last_notified_at, admin_reminder_count, " +
  "agent_reminder_count, agent:b2b_agents!inner(id, user_id, agency_name, role, status)";
// Keep in sync with src/lib/b2b-notify.server.ts.
const COOLDOWN_MS = 30 * 60 * 1000;
const REMINDER_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const REMINDER_CAP = 336;
const REMINDER_QUERY_LIMIT = 500;
const AGENT_WINDOW_MS = 10 * 60 * 1000;

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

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
    // Fall through to not_configured.
  }
  return "";
}

function isId(v: unknown): v is string {
  return typeof v === "string" && v.length >= 1 && v.length <= 64;
}
function isSide(v: unknown): v is "admin" | "agent" {
  return v === "admin" || v === "agent";
}
function isIsoOrNull(v: unknown): v is string | null {
  return v === null || (typeof v === "string" && !Number.isNaN(Date.parse(v)));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = any;

async function handle(db: Db, body: Record<string, unknown>): Promise<Response> {
  const action = body.action;
  switch (action) {
    case "verify_user": {
      if (typeof body.token !== "string" || body.token.length > 4096) {
        return json({ ok: false, error: "bad_input" }, 400);
      }
      const { data, error } = await db.auth.getUser(body.token);
      return json({ ok: true, result: error || !data.user ? null : data.user.id });
    }
    case "caller_by_user": {
      if (!isId(body.userId)) return json({ ok: false, error: "bad_input" }, 400);
      const { data, error } = await db
        .from("b2b_agents")
        .select("id, user_id, agency_name, role, status")
        .eq("user_id", body.userId)
        .maybeSingle();
      if (error) return json({ ok: false, error: "db_error" }, 500);
      return json({ ok: true, result: data ?? null });
    }
    case "load_request": {
      if (!isId(body.requestId)) return json({ ok: false, error: "bad_input" }, 400);
      const { data, error } = await db
        .from("b2b_requests")
        .select(REQUEST_SELECT)
        .eq("id", body.requestId)
        .maybeSingle();
      if (error) return json({ ok: false, error: "db_error" }, 500);
      return json({ ok: true, result: data ?? null });
    }
    case "admin_subscriptions": {
      const { data: admins, error: adminsError } = await db
        .from("b2b_agents")
        .select("user_id")
        .eq("role", "admin")
        .eq("status", "approved");
      if (adminsError) return json({ ok: false, error: "db_error" }, 500);
      const userIds = ((admins ?? []) as { user_id: string }[]).map((r) => r.user_id);
      if (userIds.length === 0) return json({ ok: true, result: [] });
      const { data, error } = await db
        .from("push_subscriptions")
        .select("id, user_id, endpoint, p256dh, auth")
        .in("user_id", userIds);
      if (error) return json({ ok: false, error: "db_error" }, 500);
      return json({ ok: true, result: data ?? [] });
    }
    case "user_subscriptions": {
      if (!isId(body.userId)) return json({ ok: false, error: "bad_input" }, 400);
      const { data, error } = await db
        .from("push_subscriptions")
        .select("id, user_id, endpoint, p256dh, auth")
        .eq("user_id", body.userId);
      if (error) return json({ ok: false, error: "db_error" }, 500);
      return json({ ok: true, result: data ?? [] });
    }
    case "prune_subscription": {
      if (!isId(body.id)) return json({ ok: false, error: "bad_input" }, 400);
      const { error } = await db.from("push_subscriptions").delete().eq("id", body.id);
      return json({ ok: true, result: !error });
    }
    case "claim_slot": {
      if (!isId(body.requestId) || !isSide(body.side)) {
        return json({ ok: false, error: "bad_input" }, 400);
      }
      const column = body.side === "admin" ? "admin_last_notified_at" : "agent_last_notified_at";
      const claimedAt = new Date().toISOString();
      const cutoff = new Date(Date.now() - COOLDOWN_MS).toISOString();
      const first = await db
        .from("b2b_requests")
        .update({ [column]: claimedAt })
        .eq("id", body.requestId)
        .is(column, null)
        .select("id");
      if (first.error) return json({ ok: false, error: "db_error" }, 500);
      if (first.data && first.data.length > 0) return json({ ok: true, result: claimedAt });
      const second = await db
        .from("b2b_requests")
        .update({ [column]: claimedAt })
        .eq("id", body.requestId)
        .lt(column, cutoff)
        .select("id");
      if (second.error) return json({ ok: false, error: "db_error" }, 500);
      return json({
        ok: true,
        result: second.data && second.data.length > 0 ? claimedAt : null,
      });
    }
    case "finish_slot": {
      if (
        !isId(body.requestId) ||
        !isSide(body.side) ||
        !isIsoOrNull(body.claimedAt) ||
        body.claimedAt === null ||
        typeof body.reminder !== "boolean" ||
        typeof body.sent !== "number" ||
        !isIsoOrNull(body.previous) ||
        typeof body.nextCount !== "number" ||
        body.nextCount < 0 ||
        body.nextCount > REMINDER_CAP + 1
      ) {
        return json({ ok: false, error: "bad_input" }, 400);
      }
      const column = body.side === "admin" ? "admin_last_notified_at" : "agent_last_notified_at";
      if (body.sent <= 0) {
        const { error } = await db
          .from("b2b_requests")
          .update({ [column]: body.previous })
          .eq("id", body.requestId)
          .eq(column, body.claimedAt);
        return json({ ok: true, result: !error });
      }
      if (!body.reminder) return json({ ok: true, result: true });
      const countColumn = body.side === "admin" ? "admin_reminder_count" : "agent_reminder_count";
      const { error } = await db
        .from("b2b_requests")
        .update({ [countColumn]: Math.floor(body.nextCount) })
        .eq("id", body.requestId)
        .eq(column, body.claimedAt);
      return json({ ok: true, result: !error });
    }
    case "agent_recent_admin_pushes": {
      if (!isId(body.agentId) || !isId(body.excludeId)) {
        return json({ ok: false, error: "bad_input" }, 400);
      }
      const windowStart = new Date(Date.now() - AGENT_WINDOW_MS).toISOString();
      const { count, error } = await db
        .from("b2b_requests")
        .select("id", { count: "exact", head: true })
        .eq("agent_id", body.agentId)
        .neq("id", body.excludeId)
        .gte("admin_last_notified_at", windowStart);
      if (error) return json({ ok: false, error: "db_error" }, 500);
      return json({ ok: true, result: count ?? 0 });
    }
    case "reminder_candidates": {
      if (!isSide(body.side)) return json({ ok: false, error: "bad_input" }, 400);
      const windowStart = new Date(Date.now() - REMINDER_WINDOW_MS).toISOString();
      const query =
        body.side === "admin"
          ? db
              .from("b2b_requests")
              .select(REQUEST_SELECT)
              .is("admin_seen_at", null)
              .in("status", ["pending", "quoted", "confirmed"])
              .eq("agent.status", "approved")
              .gte("created_at", windowStart)
              .lt("admin_reminder_count", REMINDER_CAP)
              .order("created_at", { ascending: false })
              .limit(REMINDER_QUERY_LIMIT)
          : db
              .from("b2b_requests")
              .select(REQUEST_SELECT)
              .not("quoted_at", "is", null)
              .in("status", ["quoted", "confirmed"])
              .eq("agent.status", "approved")
              .gte("quoted_at", windowStart)
              .lt("agent_reminder_count", REMINDER_CAP)
              .order("quoted_at", { ascending: false })
              .limit(REMINDER_QUERY_LIMIT);
      const { data, error } = await query;
      if (error) return json({ ok: false, error: "db_error" }, 500);
      return json({ ok: true, result: data ?? [] });
    }
    default:
      return json({ ok: false, error: "unknown_action" }, 400);
  }
}

Deno.serve(async (request: Request) => {
  if (request.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const expected = Deno.env.get("B2B_NOTIFY_EDGE_SECRET") ?? "";
  const provided = request.headers.get("x-b2b-notify-secret") ?? "";
  if (expected.length < 32 || !(await secretMatches(provided, expected))) {
    return json({ ok: false, error: "unauthorized" }, 401);
  }
  const url = Deno.env.get("SUPABASE_URL") ?? "";
  const key = injectedServiceRoleKey();
  if (!url || !key) return json({ ok: false, error: "not_configured" }, 500);
  let body: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 8192) return json({ ok: false, error: "body_too_large" }, 413);
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }
  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }) as Db;
  try {
    return await handle(db, body);
  } catch {
    return json({ ok: false, error: "db_error" }, 500);
  }
});
