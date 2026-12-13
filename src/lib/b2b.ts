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

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                  */
/* ------------------------------------------------------------------ */

/** "PKR 125,000" — or "Price on request" when no price is set. */
export function formatPrice(
  price: number | null | undefined,
  currency: string | null | undefined,
): string {
  if (price === null || price === undefined || Number.isNaN(price)) {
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
  if (request.quote_amount !== null) {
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
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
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
 * Return the agent profile for a signed-in user, creating a pending one
 * from the sign-up metadata if it is missing. Normally the database
 * trigger creates the row at sign-up; this is a safety net for accounts
 * created before the trigger existed or via email confirmation links.
 */
export async function ensureAgentProfile(
  user: User,
  metadata?: Record<string, unknown>,
): Promise<B2BAgent> {
  const existing = await fetchCurrentAgent(user.id);
  if (existing) return existing;

  const meta = metadata ?? (user.user_metadata as Record<string, unknown> | undefined);
  const insert = {
    user_id: user.id,
    agency_name: metaString(meta, "agency_name"),
    owner_name: metaString(meta, "owner_name"),
    cnic: metaString(meta, "cnic") || null,
    ntn: metaString(meta, "ntn") || null,
    dts_licence_no: metaString(meta, "dts_licence_no") || null,
    city: metaString(meta, "city") || null,
    whatsapp: metaString(meta, "whatsapp") || null,
    email: user.email ?? null,
    status: "pending" as B2BAgentStatus,
    role: "agent" as B2BAgentRole,
  };

  const { data, error } = await b2bDb
    .from("b2b_agents")
    .insert(insert)
    .select("*")
    .single();

  if (error) {
    // Unique-violation: the trigger created the row between our fetch and
    // insert. Fetch and return that row instead of failing.
    if (error.code === "23505") {
      const raced = await fetchCurrentAgent(user.id);
      if (raced) return raced;
    }
    throw new Error(error.message);
  }
  return data as B2BAgent;
}

/** True when the agent row grants admin access (role + approved). */
export function isB2BAdmin(agent: B2BAgent | null | undefined): boolean {
  return !!agent && agent.role === "admin" && agent.status === "approved";
}
