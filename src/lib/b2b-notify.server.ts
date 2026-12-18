// B2B web-push sender — SERVER ONLY (imported by src/routes/api.b2b-notify.ts).
//
// Modes:
//  - { type: "new_request", requestId } — agent submitted a requirement:
//    push every admin device ("kis agent ki request aayi hai").
//  - { type: "quote", requestId } — admin saved a quote: push that agent
//    ("reply received").
//  - { type: "reminders" } — external cron (every 5–10 min): re-push
//    anything still unseen, at most once per 30 minutes per request,
//    for up to 7 days (cap 336 = 7 days × 48/day), until seen.
//    Cancelled/completed requests and non-approved agents are skipped.
//
// Immediate modes are throttled (M2 + re-audit B7): an immediate send is
// only allowed shortly after the request/quote was created, at most once
// per reminder interval per request, and (for new_request) at most a few
// times per agent in a rolling window — so an approved/compromised agent
// cannot re-push the admin every minute until seen; the 30-minute cron
// reminder is the only repeater. The slot is claimed with a conditional
// UPDATE before sending, so concurrent replays cannot both pass. The
// reminder count is never reset by an immediate send, the agent must be
// approved, and quote mode verifies a quote actually exists. Failures are
// logged and the claimed slot is released unless a push was actually
// sent (M7), so a failed attempt does not consume a reminder.
//
// Auth: header `x-cron-secret` (cron; may run any mode) OR a signed-in
// user's Supabase JWT (immediate modes only, scoped: approved agents may
// trigger their own new_request, only admins may trigger quote).
//
// Required Vercel env vars: SUPABASE_URL (or VITE_SUPABASE_URL),
// SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
// VAPID_SUBJECT, B2B_CRON_SECRET. Missing-env details are logged
// server-side only; clients get a generic 500.

import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendNotification, setVapidDetails } from "web-push";
import { VAPID_PUBLIC_KEY as VAPID_PUBLIC_KEY_FALLBACK } from "./vapid";
import { timingSafeEqual } from "node:crypto";
import {
  clientIpFromRequest,
  rateLimit,
  rateLimitExceeded,
} from "./rate-limit.server";

const REMINDER_INTERVAL_MS = 30 * 60 * 1000;
const REMINDER_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
// 7 days at one reminder per 30 minutes — reminders continue until seen
// for the whole window instead of stopping after ~24h (M6).
const REMINDER_CAP = 336;
// Per-request cooldown for immediate (non-reminder) sends (B7): the same
// 30 minutes as reminders. A fresh quote resets agent_last_notified_at in
// the admin save path, so a genuinely new quote still pushes at once.
const IMMEDIATE_COOLDOWN_MS = REMINDER_INTERVAL_MS;
// Immediate sends only make sense right after creation (B7). Older
// requests/quotes are covered by the cron reminders, never by replaying
// the immediate endpoint.
const IMMEDIATE_WINDOW_MS = 10 * 60 * 1000;
// Per-agent cap on immediate new_request pushes (B7): one agent creating
// many requirements at once must not flood admin devices. Requests over
// the cap still get their cron reminder.
const AGENT_IMMEDIATE_CAP = 5;
const AGENT_IMMEDIATE_WINDOW_MS = 10 * 60 * 1000;
// Per-agent cap per cron run, so a backlog/flood drains a few at a time
// instead of pushing dozens of reminders in one run.
const REMINDER_PER_AGENT_PER_RUN = 5;
const REMINDER_QUERY_LIMIT = 500;
// HTTP abuse brakes (re-audit S4). Per-instance sliding windows (see
// rate-limit.server.ts): blunts floods and cron-secret/JWT guessing
// without touching legit traffic — cron runs every 5-10 min and each
// immediate send is one small POST per request/quote.
const NOTIFY_WINDOW_MS = 60 * 1000;
const MAX_NOTIFY_PER_IP_PER_MINUTE = 60;
const AUTH_FAILURE_WINDOW_MS = 10 * 60 * 1000;
const MAX_AUTH_FAILURES_PER_IP = 20;
// Bodies are {type, requestId} only; anything larger is not a real call.
const MAX_BODY_BYTES = 4096;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = SupabaseClient<any, "public", any>;

interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

interface SubscriptionRow {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

interface AgentRow {
  id: string;
  user_id: string;
  agency_name: string | null;
  role: string;
  status: string;
}

interface RequestRow {
  id: string;
  agent_id: string;
  title: string | null;
  service_type: string | null;
  status: string;
  quote_text: string | null;
  quote_amount: number | null;
  quoted_at: string | null;
  created_at: string;
  admin_seen_at: string | null;
  agent_seen_at: string | null;
  admin_last_notified_at: string | null;
  agent_last_notified_at: string | null;
  admin_reminder_count: number;
  agent_reminder_count: number;
  agent: AgentRow | null;
}

// !inner so reminder queries can filter on the agent's status.
const REQUEST_SELECT =
  "id, agent_id, title, service_type, status, quote_text, quote_amount, " +
  "quoted_at, created_at, admin_seen_at, agent_seen_at, " +
  "admin_last_notified_at, agent_last_notified_at, admin_reminder_count, " +
  "agent_reminder_count, agent:b2b_agents!inner(id, user_id, agency_name, role, status)";

function json(
  body: Record<string, unknown>,
  status = 200,
  retryAfterSeconds = 0,
): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
  if (retryAfterSeconds > 0) {
    headers["Retry-After"] = String(retryAfterSeconds);
  }
  return new Response(JSON.stringify(body), { status, headers });
}

function logError(context: string, error: unknown): void {
  console.error(`[b2b-notify] ${context}`, error);
}

function getEnv(): { missing: string[]; values: Record<string, string> } {
  const values: Record<string, string> = {
    SUPABASE_URL:
      process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "",
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    VAPID_PUBLIC_KEY:
      process.env.VAPID_PUBLIC_KEY || VAPID_PUBLIC_KEY_FALLBACK,
    VAPID_PRIVATE_KEY: process.env.VAPID_PRIVATE_KEY || "",
    VAPID_SUBJECT:
      process.env.VAPID_SUBJECT ||
      "mailto:albahrtravelconsultants@gmail.com",
    B2B_CRON_SECRET: process.env.B2B_CRON_SECRET || "",
  };
  const missing = Object.entries(values)
    .filter(([, value]) => !value)
    .map(([name]) => name);
  return { missing, values };
}

function secretMatches(provided: string | null, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function sendToSubscriptions(
  db: Db,
  subscriptions: SubscriptionRow[],
  payload: PushPayload,
): Promise<{ sent: number; pruned: number; failed: number }> {
  let sent = 0;
  let pruned = 0;
  let failed = 0;
  await Promise.all(
    subscriptions.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify(payload),
          { TTL: 3600, urgency: "high" },
        );
        sent += 1;
      } catch (err) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          // Device unsubscribed / subscription expired — remove it.
          const { error } = await db
            .from("push_subscriptions")
            .delete()
            .eq("id", sub.id);
          if (error) logError("prune subscription failed", error);
          else pruned += 1;
        } else {
          failed += 1;
          logError(`push send failed (status ${statusCode ?? "unknown"})`, err);
        }
      }
    }),
  );
  return { sent, pruned, failed };
}

async function adminSubscriptions(db: Db): Promise<SubscriptionRow[]> {
  const { data: admins, error: adminsError } = await db
    .from("b2b_agents")
    .select("user_id")
    .eq("role", "admin")
    .eq("status", "approved");
  if (adminsError) {
    logError("load admins failed", adminsError);
    throw new Error("db_error");
  }
  const userIds = ((admins ?? []) as { user_id: string }[]).map(
    (row) => row.user_id,
  );
  if (userIds.length === 0) return [];
  const { data, error } = await db
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .in("user_id", userIds);
  if (error) {
    logError("load admin subscriptions failed", error);
    throw new Error("db_error");
  }
  return (data ?? []) as SubscriptionRow[];
}

async function userSubscriptions(
  db: Db,
  userId: string,
): Promise<SubscriptionRow[]> {
  const { data, error } = await db
    .from("push_subscriptions")
    .select("id, user_id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  if (error) {
    logError("load user subscriptions failed", error);
    throw new Error("db_error");
  }
  return (data ?? []) as SubscriptionRow[];
}

async function loadRequest(
  db: Db,
  requestId: string,
): Promise<RequestRow | null> {
  const { data, error } = await db
    .from("b2b_requests")
    .select(REQUEST_SELECT)
    .eq("id", requestId)
    .maybeSingle();
  if (error) {
    logError("load request failed", error);
    throw new Error("db_error");
  }
  return (data as RequestRow | null) ?? null;
}

function agencyLabel(request: RequestRow): string {
  return request.agent?.agency_name?.trim() || "Ek B2B agent";
}

function requestLabel(request: RequestRow): string {
  return request.title?.trim() || request.service_type || "New requirement";
}

function hasQuote(request: RequestRow): boolean {
  return Boolean(request.quote_text?.trim()) ||
    (request.quote_amount !== null && request.quote_amount > 0);
}

function isDeadRequest(request: RequestRow): boolean {
  return request.status === "cancelled" || request.status === "completed";
}

function ageMs(iso: string | null): number | null {
  if (!iso) return null;
  const ms = Date.now() - new Date(iso).getTime();
  return Number.isNaN(ms) ? null : ms;
}

type NotifySide = "admin" | "agent";

function lastNotifiedColumn(side: NotifySide): string {
  return side === "admin" ? "admin_last_notified_at" : "agent_last_notified_at";
}

function lastNotifiedValue(request: RequestRow, side: NotifySide): string | null {
  return side === "admin"
    ? request.admin_last_notified_at
    : request.agent_last_notified_at;
}

/**
 * Atomically claim the right to push for this request/side (B7): set
 * last_notified = now only if it is still null or older than the
 * cooldown. Two concurrent replays cannot both claim — the loser's
 * conditional UPDATE matches 0 rows. Returns the claim timestamp, or
 * null when throttled. Throws on DB error (caller returns generic 500).
 */
async function claimNotifySlot(
  db: Db,
  request: RequestRow,
  side: NotifySide,
): Promise<string | null> {
  const column = lastNotifiedColumn(side);
  const claimedAt = new Date().toISOString();
  const cutoff = new Date(Date.now() - IMMEDIATE_COOLDOWN_MS).toISOString();
  // Two conditional updates (null first, then stale) instead of an .or()
  // filter — each is atomic, and a fresh claim is never < cutoff, so the
  // second update cannot steal a slot the first one just took.
  const first = await db
    .from("b2b_requests")
    .update({ [column]: claimedAt })
    .eq("id", request.id)
    .is(column, null)
    .select("id");
  if (first.error) {
    logError(`claim ${side} notify slot failed`, first.error);
    throw new Error("db_error");
  }
  if (first.data && first.data.length > 0) return claimedAt;
  const second = await db
    .from("b2b_requests")
    .update({ [column]: claimedAt })
    .eq("id", request.id)
    .lt(column, cutoff)
    .select("id");
  if (second.error) {
    logError(`claim ${side} notify slot failed`, second.error);
    throw new Error("db_error");
  }
  return second.data && second.data.length > 0 ? claimedAt : null;
}

/**
 * Finish a claimed slot (M7): if nothing was actually delivered, release
 * the claim (restore the previous stamp) so the cron reminder is not
 * consumed; if a reminder was delivered, consume one reminder. Immediate
 * sends never reset/increment the reminder count (M2) — a fresh quote
 * resets it in the admin save path.
 */
async function finishNotifySlot(
  db: Db,
  request: RequestRow,
  side: NotifySide,
  claimedAt: string,
  reminder: boolean,
  sent: number,
): Promise<void> {
  const column = lastNotifiedColumn(side);
  if (sent <= 0) {
    const { error } = await db
      .from("b2b_requests")
      .update({ [column]: lastNotifiedValue(request, side) })
      .eq("id", request.id)
      .eq(column, claimedAt);
    if (error) logError(`release ${side} notify slot failed`, error);
    return;
  }
  if (!reminder) return;
  const countColumn =
    side === "admin" ? "admin_reminder_count" : "agent_reminder_count";
  const nextCount =
    (side === "admin"
      ? request.admin_reminder_count
      : request.agent_reminder_count) + 1;
  const { error } = await db
    .from("b2b_requests")
    .update({ [countColumn]: nextCount })
    .eq("id", request.id)
    .eq(column, claimedAt);
  if (error) logError(`stamp ${side} reminder count failed`, error);
}

/**
 * How many of this agent's other requests pushed the admin inside the
 * rolling window (B7 per-agent cap). Returns null on DB error — the
 * caller fails closed for immediate sends (cron reminders still cover
 * the request), never open.
 */
async function agentRecentAdminPushes(
  db: Db,
  request: RequestRow,
): Promise<number | null> {
  const windowStart = new Date(
    Date.now() - AGENT_IMMEDIATE_WINDOW_MS,
  ).toISOString();
  const { count, error } = await db
    .from("b2b_requests")
    .select("id", { count: "exact", head: true })
    .eq("agent_id", request.agent_id)
    .neq("id", request.id)
    .gte("admin_last_notified_at", windowStart);
  if (error) {
    logError("per-agent notify cap check failed", error);
    return null;
  }
  return count ?? 0;
}

async function notifyAdminsNewRequest(
  db: Db,
  request: RequestRow,
  reminder: boolean,
): Promise<Record<string, unknown>> {
  if (request.admin_seen_at) return { skipped: "already_seen" };
  if (isDeadRequest(request)) return { skipped: "request_closed" };
  if (request.agent?.status !== "approved") {
    return { skipped: "agent_not_approved" };
  }
  if (!reminder) {
    // B7: immediate pushes only right after creation, and only a few per
    // agent per window. Anything older / over the cap is left to the
    // 30-minute cron reminder — replaying this endpoint cannot re-push.
    const createdAge = ageMs(request.created_at);
    if (createdAge === null || createdAge > IMMEDIATE_WINDOW_MS) {
      return { skipped: "stale_request" };
    }
    const recent = await agentRecentAdminPushes(db, request);
    if (recent === null || recent >= AGENT_IMMEDIATE_CAP) {
      return { skipped: "agent_throttled" };
    }
  }
  const claimedAt = await claimNotifySlot(db, request, "admin");
  if (!claimedAt) return { skipped: "throttled" };
  const subscriptions = await adminSubscriptions(db);
  if (subscriptions.length === 0) {
    // Explicit no-subscription outcome: release the claim so no reminder
    // is consumed and the cron retries once a device is registered (M7).
    logError("new_request: no admin push subscriptions", request.id);
    await finishNotifySlot(db, request, "admin", claimedAt, reminder, 0);
    return { sent: 0, no_subscriptions: true };
  }
  const result = await sendToSubscriptions(db, subscriptions, {
    title: reminder ? "Reminder: B2B request pending" : "New B2B Request",
    body: reminder
      ? `Reminder: ${agencyLabel(request)}'s request has not been viewed yet — ${requestLabel(request)}`
      : `${agencyLabel(request)} — ${requestLabel(request)}`,
    url: "/b2b/admin?tab=requests",
    tag: `b2b-request-${request.id}`,
  });
  await finishNotifySlot(db, request, "admin", claimedAt, reminder, result.sent);
  return { ...result };
}

async function notifyAgentQuote(
  db: Db,
  request: RequestRow,
  reminder: boolean,
): Promise<Record<string, unknown>> {
  if (!hasQuote(request)) return { skipped: "no_quote" };
  if (isDeadRequest(request)) return { skipped: "request_closed" };
  if (request.agent?.status !== "approved") {
    return { skipped: "agent_not_approved" };
  }
  const seenAfterQuote =
    request.agent_seen_at &&
    request.quoted_at &&
    new Date(request.agent_seen_at).getTime() >=
      new Date(request.quoted_at).getTime();
  if (seenAfterQuote) return { skipped: "already_seen" };
  if (!reminder) {
    // B7 (quote side): immediate push only right after the quote was
    // saved. A fresh quote resets agent_last_notified_at in the admin
    // save path, so the legitimate first push is never blocked; replays
    // of an old quote fall back to the cron reminder. Legacy rows with
    // no quoted_at may push once (claim below enforces the cooldown).
    const quotedAge = ageMs(request.quoted_at);
    if (quotedAge !== null && quotedAge > IMMEDIATE_WINDOW_MS) {
      return { skipped: "stale_quote" };
    }
    if (quotedAge === null && request.agent_last_notified_at) {
      return { skipped: "stale_quote" };
    }
  }
  if (!request.agent?.user_id) return { sent: 0, no_agent: true };
  const claimedAt = await claimNotifySlot(db, request, "agent");
  if (!claimedAt) return { skipped: "throttled" };
  const subscriptions = await userSubscriptions(db, request.agent.user_id);
  if (subscriptions.length === 0) {
    logError("quote: agent has no push subscriptions", request.id);
    await finishNotifySlot(db, request, "agent", claimedAt, reminder, 0);
    return { sent: 0, no_subscriptions: true };
  }
  const result = await sendToSubscriptions(db, subscriptions, {
    title: reminder ? "Reminder: Your Quote Is Ready" : "Reply Received",
    body: reminder
      ? "Reminder: your quote is waiting in the portal — please review it"
      : "Al Bahr has sent the quote for your request — please review it in the portal",
    url: "/b2b?tab=requests",
    tag: `b2b-quote-${request.id}`,
  });
  await finishNotifySlot(db, request, "agent", claimedAt, reminder, result.sent);
  return { ...result };
}

async function runReminders(db: Db): Promise<Record<string, unknown>> {
  const now = Date.now();
  const windowStart = new Date(now - REMINDER_WINDOW_MS).toISOString();
  let adminReminders = 0;
  let agentReminders = 0;

  // Newest relevant first with a high limit, so fresh requests are never
  // starved by a backlog of old ones (M6). Dead requests and
  // non-approved (e.g. suspended) agents are filtered out.
  const { data: unseenByAdmin, error: adminQueryError } = await db
    .from("b2b_requests")
    .select(REQUEST_SELECT)
    .is("admin_seen_at", null)
    .in("status", ["pending", "quoted", "confirmed"])
    .eq("agent.status", "approved")
    .gte("created_at", windowStart)
    .lt("admin_reminder_count", REMINDER_CAP)
    .order("created_at", { ascending: false })
    .limit(REMINDER_QUERY_LIMIT);
  if (adminQueryError) logError("admin reminders query failed", adminQueryError);
  const adminRemindersByAgent = new Map<string, number>();
  for (const request of (unseenByAdmin ?? []) as unknown as RequestRow[]) {
    const last = request.admin_last_notified_at
      ? new Date(request.admin_last_notified_at).getTime()
      : 0;
    if (now - last < REMINDER_INTERVAL_MS) continue;
    // B7: a flood/backlog from one agent drains a few per cron run.
    if ((adminRemindersByAgent.get(request.agent_id) ?? 0) >= REMINDER_PER_AGENT_PER_RUN) {
      continue;
    }
    const result = await notifyAdminsNewRequest(db, request, true);
    if (typeof result.sent === "number" && result.sent > 0) {
      adminReminders += 1;
      adminRemindersByAgent.set(
        request.agent_id,
        (adminRemindersByAgent.get(request.agent_id) ?? 0) + 1,
      );
    }
  }

  const { data: quotedUnseen, error: agentQueryError } = await db
    .from("b2b_requests")
    .select(REQUEST_SELECT)
    .not("quoted_at", "is", null)
    .in("status", ["quoted", "confirmed"])
    .eq("agent.status", "approved")
    .gte("quoted_at", windowStart)
    .lt("agent_reminder_count", REMINDER_CAP)
    .order("quoted_at", { ascending: false })
    .limit(REMINDER_QUERY_LIMIT);
  if (agentQueryError) logError("agent reminders query failed", agentQueryError);
  const agentRemindersByAgent = new Map<string, number>();
  for (const request of (quotedUnseen ?? []) as unknown as RequestRow[]) {
    if (!hasQuote(request)) continue;
    const seenAfterQuote =
      request.agent_seen_at &&
      request.quoted_at &&
      new Date(request.agent_seen_at).getTime() >=
        new Date(request.quoted_at).getTime();
    if (seenAfterQuote) continue;
    const last = request.agent_last_notified_at
      ? new Date(request.agent_last_notified_at).getTime()
      : 0;
    if (now - last < REMINDER_INTERVAL_MS) continue;
    if ((agentRemindersByAgent.get(request.agent_id) ?? 0) >= REMINDER_PER_AGENT_PER_RUN) {
      continue;
    }
    const result = await notifyAgentQuote(db, request, true);
    if (typeof result.sent === "number" && result.sent > 0) {
      agentReminders += 1;
      agentRemindersByAgent.set(
        request.agent_id,
        (agentRemindersByAgent.get(request.agent_id) ?? 0) + 1,
      );
    }
  }

  return { admin_reminders: adminReminders, agent_reminders: agentReminders };
}

export async function handleB2BNotify(request: Request): Promise<Response> {
  try {
    const ip = clientIpFromRequest(request);
    const overall = rateLimit(
      `b2b-notify:${ip}`,
      MAX_NOTIFY_PER_IP_PER_MINUTE,
      NOTIFY_WINDOW_MS,
    );
    if (!overall.allowed) {
      return json(
        { ok: false, error: "rate_limited" },
        429,
        overall.retryAfterSeconds,
      );
    }
    // Stop spending Supabase auth calls on an IP that keeps failing
    // auth (JWT / cron-secret guessing). Failures are recorded below;
    // successful and cron calls are never counted here.
    const failures = rateLimitExceeded(
      `b2b-notify-auth-fail:${ip}`,
      MAX_AUTH_FAILURES_PER_IP,
      AUTH_FAILURE_WINDOW_MS,
    );
    if (!failures.allowed) {
      return json(
        { ok: false, error: "rate_limited" },
        429,
        failures.retryAfterSeconds,
      );
    }
    const recordAuthFailure = () => {
      rateLimit(
        `b2b-notify-auth-fail:${ip}`,
        MAX_AUTH_FAILURES_PER_IP,
        AUTH_FAILURE_WINDOW_MS,
      );
    };

    const { missing, values } = getEnv();
    if (missing.length > 0) {
      // Env var names are server-side diagnostics only — never returned
      // to (possibly unauthenticated) callers (M2).
      logError("missing env vars", missing.join(", "));
      return json({ ok: false, error: "server_error" }, 500);
    }

    // Body-size cap before parsing (re-audit S4): reject on the
    // declared length first, then on the actual bytes read.
    const declaredLength = Number(request.headers.get("content-length"));
    if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
      return json({ ok: false, error: "body_too_large" }, 413);
    }
    let body: {
      type?: string;
      requestId?: string;
      company_website?: string;
      website?: string;
    };
    try {
      const text = await request.text();
      if (text.length > MAX_BODY_BYTES) {
        return json({ ok: false, error: "body_too_large" }, 413);
      }
      body = JSON.parse(text) as typeof body;
    } catch {
      return json({ ok: false, error: "invalid_json" }, 400);
    }
    // Honeypot: real callers (portal + cron) never send these fields.
    // A filled honeypot means a bot probing the endpoint — answer with
    // a bland success and do nothing (no auth call, no push).
    if (body.company_website?.trim() || body.website?.trim()) {
      return json({ ok: true, skipped: "honeypot" });
    }
    if (
      body.requestId !== undefined &&
      (typeof body.requestId !== "string" || body.requestId.length > 64)
    ) {
      return json({ ok: false, error: "invalid_request_id" }, 400);
    }
    const type = body.type;
    if (type !== "new_request" && type !== "quote" && type !== "reminders") {
      return json({ ok: false, error: "unknown_type" }, 400);
    }

    const db = createClient(values.SUPABASE_URL, values.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    }) as Db;

    const isCron = secretMatches(
      request.headers.get("x-cron-secret"),
      values.B2B_CRON_SECRET,
    );

    let caller: AgentRow | null = null;
    if (!isCron) {
      const authHeader = request.headers.get("authorization") || "";
      const token = authHeader.replace(/^Bearer\s+/i, "").trim();
      if (!token) {
        recordAuthFailure();
        return json({ ok: false, error: "unauthorized" }, 401);
      }
      const {
        data: { user },
        error,
      } = await db.auth.getUser(token);
      if (error || !user) {
        recordAuthFailure();
        return json({ ok: false, error: "unauthorized" }, 401);
      }
      const { data: agentRow, error: agentError } = await db
        .from("b2b_agents")
        .select("id, user_id, agency_name, role, status")
        .eq("user_id", user.id)
        .maybeSingle();
      if (agentError) {
        logError("caller lookup failed", agentError);
        return json({ ok: false, error: "server_error" }, 500);
      }
      caller = (agentRow as AgentRow | null) ?? null;
      if (!caller) {
        recordAuthFailure();
        return json({ ok: false, error: "not_a_b2b_user" }, 403);
      }
      if (caller.status !== "approved") {
        recordAuthFailure();
        return json({ ok: false, error: "agent_not_approved" }, 403);
      }
    }

    setVapidDetails(
      values.VAPID_SUBJECT,
      values.VAPID_PUBLIC_KEY,
      values.VAPID_PRIVATE_KEY,
    );

    if (type === "reminders") {
      if (!isCron) return json({ ok: false, error: "cron_only" }, 403);
      const summary = await runReminders(db);
      return json({ ok: true, type, ...summary });
    }

    if (!body.requestId) {
      return json({ ok: false, error: "missing_request_id" }, 400);
    }
    const b2bRequest = await loadRequest(db, body.requestId);
    if (!b2bRequest) return json({ ok: false, error: "request_not_found" }, 404);

    const callerIsAdmin =
      caller?.role === "admin" && caller?.status === "approved";

    if (type === "new_request") {
      if (!isCron && !callerIsAdmin && caller?.id !== b2bRequest.agent_id) {
        return json({ ok: false, error: "forbidden" }, 403);
      }
      if (b2bRequest.agent?.status !== "approved") {
        return json({ ok: false, error: "agent_not_approved" }, 403);
      }
      const result = await notifyAdminsNewRequest(db, b2bRequest, false);
      return json({ ok: true, type, ...result });
    }

    // type === "quote"
    if (!isCron && !callerIsAdmin) {
      return json({ ok: false, error: "forbidden" }, 403);
    }
    if (!hasQuote(b2bRequest)) {
      return json({ ok: false, error: "no_quote" }, 422);
    }
    if (b2bRequest.agent?.status !== "approved") {
      return json({ ok: false, error: "agent_not_approved" }, 403);
    }
    const result = await notifyAgentQuote(db, b2bRequest, false);
    return json({ ok: true, type, ...result });
  } catch (err) {
    logError("unhandled failure", err);
    return json({ ok: false, error: "server_error" }, 500);
  }
}
