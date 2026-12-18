// B2B Partner Portal — shared types, constants and data helpers.
//
// The generated Supabase `Database` types do not include the b2b_* tables
// (they are created by supabase/b2b-portal.sql), so this module defines
// local row types and exposes an untyped-schema client wrapper (`b2bDb`)
// for querying them. Row Level Security in the database is the real
// authorization layer: pending agents see no rates, approved agents see
// published rates + their own requests, and admins (role = 'admin' and
// status = 'approved') manage everything.

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

/* ------------------------------------------------------------------ */
/* Contact / brand constants                                           */
/* ------------------------------------------------------------------ */

export const B2B_WHATSAPP_DISPLAY = "+92 343 4762264";
export const B2B_WHATSAPP_LINK = "https://wa.me/923434762264";
export const B2B_OFFICE_ADDRESS =
  "78 E Block, Architect Engineering Housing Society, Lahore 54600";

// Admin authorization is ONLY the b2b_agents.role column + RLS.
// No admin email is hard-coded or shown in the UI.

/* ------------------------------------------------------------------ */
/* Row types (mirror supabase/b2b-portal.sql)                          */
/* ------------------------------------------------------------------ */

export type B2BAgentStatus = "pending" | "approved" | "rejected" | "suspended";
export type B2BAgentRole = "agent" | "admin";

export interface B2BAgent {
  id: string;
  user_id: string;
  agency_name: string;
  owner_name: string;
  cnic: string | null;
  ntn: string | null;
  dts_licence_no: string | null;
  city: string | null;
  whatsapp: string | null;
  email: string | null;
  status: B2BAgentStatus;
  role: B2BAgentRole;
  approved_at: string | null;
  approved_by: string | null;
  created_at: string;
  updated_at: string;
}

export type B2BRateCategory = "visit_visa" | "air_ticket" | "umrah" | "gamca";

export interface B2BRate {
  id: string;
  seed_key: string | null;
  category: B2BRateCategory;
  title: string;
  subtitle: string | null;
  price: number | null;
  currency: string;
  unit_label: string | null;
  notes: string | null;
  is_published: boolean;
  sort_order: number;
  valid_from: string | null;
  valid_until: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type B2BServiceType = "air_ticket" | "visit_visa" | "umrah" | "gamca" | "other";
export type B2BRequestStatus =
  | "pending"
  | "quoted"
  | "confirmed"
  | "completed"
  | "cancelled";

export interface B2BRequest {
  id: string;
  agent_id: string;
  service_type: B2BServiceType;
  title: string;
  route_from: string | null;
  route_to: string | null;
  destination_country: string | null;
  travel_date: string | null;
  return_date: string | null;
  travellers_count: number | null;
  details: Record<string, unknown> | null;
  notes: string | null;
  status: B2BRequestStatus;
  quote_text: string | null;
  quote_amount: number | null;
  quote_currency: string | null;
  quoted_at: string | null;
  // Notification seen-tracking (web-push reminders stop once seen).
  admin_seen_at: string | null;
  agent_seen_at: string | null;
  admin_last_notified_at: string | null;
  agent_last_notified_at: string | null;
  admin_reminder_count: number;
  agent_reminder_count: number;
  created_at: string;
  updated_at: string;
}

/** A request joined with its agent (admin inbox). */
export interface B2BRequestWithAgent extends B2BRequest {
  agent: Pick<
    B2BAgent,
    "agency_name" | "owner_name" | "city" | "whatsapp" | "email"
  > | null;
}

/** Metadata keys collected at registration (read by the DB trigger). */
export interface B2BRegistrationMetadata {
  agency_name: string;
  owner_name: string;
  cnic: string;
  ntn: string;
  dts_licence_no: string;
  city: string;
  whatsapp: string;
}

/* ------------------------------------------------------------------ */
/* Labels                                                              */
/* ------------------------------------------------------------------ */

export const B2B_RATE_CATEGORIES: { value: B2BRateCategory; label: string }[] = [
  { value: "visit_visa", label: "Visit Visa" },
  { value: "air_ticket", label: "Air Ticket Special Fares" },
  { value: "umrah", label: "Umrah Packages" },
  { value: "gamca", label: "GAMCA" },
];

export const B2B_RATE_CATEGORY_LABELS: Record<B2BRateCategory, string> = {
  visit_visa: "Visit Visa",
  air_ticket: "Air Ticket Special Fares",
  umrah: "Umrah Packages",
  gamca: "GAMCA",
};

export const B2B_SERVICE_TYPES: { value: B2BServiceType; label: string }[] = [
  { value: "air_ticket", label: "Air Ticket" },
  { value: "visit_visa", label: "Visit Visa" },
  { value: "umrah", label: "Umrah Package" },
  { value: "gamca", label: "GAMCA Medical" },
  { value: "other", label: "Other Requirement" },
];

export const B2B_SERVICE_LABELS: Record<B2BServiceType, string> = {
  air_ticket: "Air Ticket",
  visit_visa: "Visit Visa",
  umrah: "Umrah Package",
  gamca: "GAMCA Medical",
  other: "Other Requirement",
};

export const B2B_AGENT_STATUS_LABELS: Record<B2BAgentStatus, string> = {
  pending: "Pending Approval",
  approved: "Approved",
  rejected: "Rejected",
  suspended: "Suspended",
};

export const B2B_REQUEST_STATUS_LABELS: Record<B2BRequestStatus, string> = {
  pending: "Pending",
  quoted: "Quoted",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

/* ------------------------------------------------------------------ */
/* Client wrapper                                                      */
/* ------------------------------------------------------------------ */

// The b2b_* tables are not in the generated Database types yet, so query
// them through an untyped-schema view of the same client. Auth still goes
// through the typed `supabase` export.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const b2bDb = supabase as unknown as SupabaseClient<any, "public", any>;

/** Max rows loaded per B2B list; totals are fetched with exact counts so
 *  truncation is surfaced in the UI instead of silently vanishing (M14). */
export const B2B_LIST_LIMIT = 500;

/** Explicit column lists (no select("*")) so internal fields such as rate
 *  seed_key/created_by and request reminder internals are not shipped to
 *  agents (audit minor 10, applied while touching these queries). */
export const B2B_RATE_SELECT =
  "id, category, title, subtitle, price, currency, unit_label, notes, " +
  "is_published, sort_order, valid_from, valid_until, created_at, updated_at";
export const B2B_REQUEST_SELECT_AGENT =
  "id, agent_id, service_type, title, route_from, route_to, " +
  "destination_country, travel_date, return_date, travellers_count, details, " +
  "notes, status, quote_text, quote_amount, quote_currency, quoted_at, " +
  "agent_seen_at, created_at, updated_at";
export const B2B_AGENT_SELECT =
  "id, user_id, agency_name, owner_name, cnic, ntn, dts_licence_no, city, " +
  "whatsapp, email, status, role, approved_at, approved_by, created_at, updated_at";

/**
 * Map a raw Supabase/Postgres/Auth error to a friendly message for the UI
 * (audit minor 9). The original error is logged to the console for
 * debugging; constraint/policy names never reach the user.
 */
export function friendlyB2BError(error: unknown, fallback: string): string {
  console.error("[b2b]", fallback, error);
  const e = (error ?? {}) as { code?: string; message?: string; status?: number };
  const msg = (e.message ?? "").toLowerCase();
  if (e.code === "23505" || msg.includes("duplicate key") || msg.includes("already registered")) {
    return "This record already exists. If you already registered, please sign in instead.";
  }
  if (e.code === "42501" || msg.includes("row-level security") || msg.includes("permission denied")) {
    return "You do not have permission to do that. Please sign in again, or contact our B2B desk on WhatsApp.";
  }
  if (e.code === "23514" || e.code === "22P02" || msg.includes("check constraint") || msg.includes("invalid input syntax")) {
    return "Some details were not accepted. Please check the form values and try again.";
  }
  if (msg.includes("invalid login credentials")) {
    return "Email or password is incorrect. Please check and try again, or use “Forgot password”.";
  }
  if (msg.includes("email not confirmed")) {
    return "Your email is not confirmed yet. Enter the 6-digit code sent to your inbox, then sign in.";
  }
  if (
    e.code === "otp_expired" ||
    msg.includes("token has expired") ||
    msg.includes("otp expired") ||
    msg.includes("invalid token")
  ) {
    return "Ye code expire ho gaya hai ya sahi nahi hai. “Code dobara bhejein” se naya code mangwayein.";
  }
  if (
    e.code === "email_address_not_authorized" ||
    msg.includes("email address not authorized")
  ) {
    return "Email bhejna abhi setup nahi hua. Barah-e-karam WhatsApp par B2B desk se rabta karein.";
  }
  if (e.code === "over_email_send_rate_limit") {
    return "Bohat zyada codes bheje gaye hain. Kuch dair intezar karke dobara try karein.";
  }
  if (msg.includes("password should be") || msg.includes("weak password") || msg.includes("password is too")) {
    return "That password is too weak. Use at least 12 characters with letters and numbers.";
  }
  if (msg.includes("rate limit") || msg.includes("too many requests") || e.status === 429) {
    return "Too many attempts. Please wait a few minutes and try again.";
  }
  if (msg.includes("failed to fetch") || msg.includes("network") || msg.includes("load failed")) {
    return "Network problem — please check your internet connection and try again.";
  }
  if (msg.includes("jwt") || msg.includes("session") || msg.includes("refresh token")) {
    return "Your session has expired. Please sign in again.";
  }
  return fallback;
}

/** Normalise a CNIC to 35202-1234567-1, or null if not 13 digits. */
export function normalizeCnic(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length !== 13) return null;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

/** Normalise a WhatsApp number to +92… form, or null if implausible. */
export function normalizeWhatsapp(raw: string): string | null {
  const trimmed = raw.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("0") && digits.length === 11) digits = `92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith("3")) digits = `92${digits}`;
  if (digits.length < 10 || digits.length > 15) return null;
  // Pakistani mobile numbers are +92 3XX XXXXXXX.
  if (digits.startsWith("92") && !/^923\d{9}$/.test(digits)) return null;
  return `+${digits}`;
}

/**
 * Validate registration fields (M13): whitespace-only values are rejected
 * and CNIC/WhatsApp must be well-formed. Returns an error message or null.
 */
export function validateRegistrationFields(fields: {
  agency_name: string;
  owner_name: string;
  cnic: string;
  city: string;
  whatsapp: string;
}): string | null {
  if (!fields.agency_name.trim()) return "Please enter your agency name.";
  if (!fields.owner_name.trim()) return "Please enter the owner name.";
  if (!normalizeCnic(fields.cnic)) {
    return "Please enter a valid 13-digit CNIC (with or without dashes).";
  }
  if (!fields.city.trim()) return "Please enter your city.";
  if (!normalizeWhatsapp(fields.whatsapp)) {
    return "Please enter a valid WhatsApp number, e.g. +92 3XX XXXXXXX.";
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Tab-in-URL helpers (M25) — refresh keeps the tab, Back returns to   */
/* the previous tab, and push notifications can deep-link a tab.       */
/* ------------------------------------------------------------------ */

export function readTabParam<T extends string>(valid: readonly T[], fallback: T): T {
  if (typeof window === "undefined") return fallback;
  const tab = new URLSearchParams(window.location.search).get("tab");
  return tab && (valid as readonly string[]).includes(tab) ? (tab as T) : fallback;
}

export function writeTabParam(tab: string): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (url.searchParams.get("tab") === tab) return;
  url.searchParams.set("tab", tab);
  window.history.pushState(null, "", url.toString());
}

/** Scroll the active tab into view inside its (possibly overflowing) tab
 *  bar so it never starts off-screen on phones (M24). */
export function scrollActiveTabIntoView(container: HTMLElement | null): void {
  const active = container?.querySelector<HTMLElement>('[aria-selected="true"]');
  active?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
}


/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

/** "PKR 125,000" — or "Price on request" when no price is set. */
export function formatPrice(
  price: number | null | undefined,
  currency: string | null | undefined,
): string {
  // 0 / negative is never a real price — show "Price on request"
  // instead of "PKR 0" (re-audit minor 6).
  if (price === null || price === undefined || Number.isNaN(price) || price <= 0) {
    return "Price on request";
  }
  const amount = new Intl.NumberFormat("en-PK", {
    maximumFractionDigits: 2,
  }).format(price);
  return currency ? `${currency} ${amount}` : amount;
}

/** "12 Dec 2026" from an ISO date/timestamp; "—" when empty/invalid. */
export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

/** Human-readable summary lines for a request's route/dates/details. */
export function requestSummaryLines(request: B2BRequest): string[] {
  const lines: string[] = [];
  if (request.route_from || request.route_to) {
    lines.push(
      `Route: ${request.route_from ?? "—"} → ${request.route_to ?? "—"}`,
    );
  }
  if (request.destination_country) {
    lines.push(`Destination: ${request.destination_country}`);
  }
  if (request.travel_date) {
    lines.push(`Travel date: ${formatDate(request.travel_date)}`);
  }
  if (request.return_date) {
    lines.push(`Return date: ${formatDate(request.return_date)}`);
  }
  if (request.travellers_count) {
    lines.push(`Travellers: ${request.travellers_count}`);
  }
  const details = request.details ?? {};
  const detailLabels: Record<string, string> = {
    cabin_class: "Cabin class",
    visa_type: "Visa type",
    package_preference: "Package preference",
    preferred_city: "Preferred city",
  };
  for (const [key, label] of Object.entries(detailLabels)) {
    const value = details[key];
    if (typeof value === "string" && value.trim()) {
      lines.push(`${label}: ${value}`);
    }
  }
  return lines;
}

/**
 * A quote the agent may act on (re-audit minor 4): status quoted or
 * confirmed AND a positive amount or a non-blank message. Legacy
 * residue (0/negative amount, whitespace text, quote left on a
 * cancelled/completed/pending request) never shows Confirm.
 */
export function hasValidB2BQuote(
  request: Pick<B2BRequest, "status" | "quote_amount" | "quote_text">,
): boolean {
  return (
    (request.status === "quoted" || request.status === "confirmed") &&
    ((request.quote_amount !== null && request.quote_amount > 0) ||
      Boolean(request.quote_text?.trim()))
  );
}

/**
 * WhatsApp deep link for an agent confirming a quoted request. The
 * prefilled message carries the full request details + quoted price so
 * the Al-Bahr desk receives a ready-to-book confirm message.
 */
export function quoteConfirmWhatsAppLink(
  request: B2BRequest,
  agent?: Pick<B2BAgent, "agency_name" | "owner_name" | "city"> | null,
): string {
  const lines: string[] = [
    "Assalam-o-Alaikum, main is booking ko confirm karna chahta hoon.",
    "",
  ];
  const agency = agent?.agency_name?.trim();
  const owner = agent?.owner_name?.trim();
  if (agency || owner) {
    lines.push(
      `Agency: ${agency || owner}${agency && owner ? ` (${owner})` : ""}${
        agent?.city?.trim() ? `, ${agent.city.trim()}` : ""
      }`,
    );
  }
  lines.push(`Service: ${B2B_SERVICE_LABELS[request.service_type]}`);
  lines.push(`Request: ${request.title}`);
  lines.push(...requestSummaryLines(request));
  if (request.notes?.trim()) {
    lines.push(`Notes: ${request.notes.trim()}`);
  }
  if (request.quote_amount !== null && request.quote_amount > 0) {
    lines.push(
      `Quoted price: ${formatPrice(request.quote_amount, request.quote_currency ?? "PKR")}`,
    );
  }
  if (request.quote_text?.trim()) {
    lines.push(`Quote note: ${request.quote_text.trim()}`);
  }
  lines.push(`Request sent: ${formatDate(request.created_at)}`);
  lines.push("", "Baraye meharbani booking confirm kar dein. Shukriya.");
  return `${B2B_WHATSAPP_LINK}?text=${encodeURIComponent(lines.join("\n"))}`;
}

/* ------------------------------------------------------------------ */
/* Agent profile helpers                                               */
/* ------------------------------------------------------------------ */

/** Fetch the b2b_agents row for an auth user, or null if none exists. */
export async function fetchCurrentAgent(userId: string): Promise<B2BAgent | null> {
  const { data, error } = await b2bDb
    .from("b2b_agents")
    .select(B2B_AGENT_SELECT)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    throw new Error(
      friendlyB2BError(error, "Your partner profile could not be loaded. Please try again."),
    );
  }
  return (data as B2BAgent | null) ?? null;
}

function metaString(
  metadata: Record<string, unknown> | undefined,
  key: keyof B2BRegistrationMetadata,
): string {
  const value = metadata?.[key];
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Return the agent profile for a signed-in user, or null if none exists.
 *
 * A profile is created ONLY on explicit registration intent (M13): either
 * the registration form passes `allowCreate`, or the sign-up metadata
 * carries complete, valid registration fields (the email-confirmation
 * path, where the DB trigger normally created the row already). Any other
 * signed-in user gets null — never an empty auto-created agent profile.
 */
export async function ensureAgentProfile(
  user: User,
  metadata?: Record<string, unknown>,
  options?: { allowCreate?: boolean },
): Promise<B2BAgent | null> {
  const existing = await fetchCurrentAgent(user.id);
  if (existing) return existing;

  const meta = metadata ?? (user.user_metadata as Record<string, unknown> | undefined);
  const fields = {
    agency_name: metaString(meta, "agency_name"),
    owner_name: metaString(meta, "owner_name"),
    cnic: metaString(meta, "cnic"),
    city: metaString(meta, "city"),
    whatsapp: metaString(meta, "whatsapp"),
  };
  // Slice 0: a customer account must never become an agent by accident.
  // Explicit non-agent account_type blocks creation outright; creation
  // otherwise requires the B2B registration form (allowCreate) or
  // metadata that declares account_type='agent' with valid fields.
  const declaredType =
    typeof meta?.account_type === "string" ? meta.account_type.trim() : "";
  if (declaredType && declaredType !== "agent") return null;
  const hasRegistrationIntent =
    options?.allowCreate === true ||
    (declaredType === "agent" && validateRegistrationFields(fields) === null);
  if (!hasRegistrationIntent) return null;
  const validationError = validateRegistrationFields(fields);
  if (validationError) throw new Error(validationError);

  const insert = {
    user_id: user.id,
    agency_name: fields.agency_name,
    owner_name: fields.owner_name,
    cnic: normalizeCnic(fields.cnic),
    ntn: metaString(meta, "ntn") || null,
    dts_licence_no: metaString(meta, "dts_licence_no") || null,
    city: fields.city,
    whatsapp: normalizeWhatsapp(fields.whatsapp),
    email: user.email ?? null,
    status: "pending" as B2BAgentStatus,
    role: "agent" as B2BAgentRole,
  };

  const { data, error } = await b2bDb
    .from("b2b_agents")
    .insert(insert)
    .select(B2B_AGENT_SELECT)
    .single();

  if (error) {
    // Unique-violation: the trigger created the row between our fetch and
    // insert. Fetch and return that row instead of failing.
    if (error.code === "23505") {
      const raced = await fetchCurrentAgent(user.id);
      if (raced) return raced;
    }
    throw new Error(
      friendlyB2BError(
        error,
        "Your partner profile could not be saved. Please try again or contact our B2B desk on WhatsApp.",
      ),
    );
  }
  return data as unknown as B2BAgent;
}

/** True when the agent row grants admin access (role + approved). */
export function isB2BAdmin(agent: B2BAgent | null | undefined): boolean {
  return !!agent && agent.role === "admin" && agent.status === "approved";
}
