// Customer app Slice 1 — types + data helpers. RLS + RPCs in
// supabase/customer-app-slice1.sql are the authorization layer.
// This module must never query b2b_rates / b2b_requests (agent data).
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { REFUND_POLICY } from "@/lib/customer-spec";

export const customerDb = supabase as unknown as SupabaseClient;

export type ServiceType =
  | "umrah"
  | "visit_visa"
  | "air_ticket"
  | "gamca"
  | "jobs_abroad"
  | "study_germany"
  | "tour"
  | "other";
export type RequestStatus =
  | "received"
  | "under_review"
  | "quoted"
  | "accepted"
  | "declined"
  | "expired"
  | "cancelled";
export type Relation = "self" | "spouse" | "child" | "parent" | "sibling" | "other";

export interface CustomerProfile {
  user_id: string;
  full_name: string;
  whatsapp: string | null;
  city: string | null;
  email: string | null;
  created_at: string;
  updated_at: string;
}
export interface CustomerRequest {
  id: string;
  reference: string;
  customer_id: string;
  service_type: ServiceType;
  destination: string | null;
  travel_date: string | null;
  return_date: string | null;
  travellers_count: number;
  budget_pkr: number | null;
  notes: string | null;
  details: Record<string, string>;
  status: RequestStatus;
  created_at: string;
  updated_at: string;
}
export interface RequestTraveller {
  id: string;
  request_id: string;
  full_name: string;
  relation: Relation;
  sort_order: number;
}
export interface CustomerQuote {
  id: string;
  request_id: string;
  version: number;
  status: "sent" | "accepted" | "declined" | "expired" | "superseded";
  total_pkr: number;
  advance_pkr: number;
  balance_pkr: number;
  valid_until: string;
  hotel_makkah: string | null;
  distance_makkah: string | null;
  hotel_madinah: string | null;
  distance_madinah: string | null;
  inclusions: string | null;
  exclusions: string | null;
  notes: string | null;
  sent_at: string;
  accepted_at: string | null;
  declined_at: string | null;
}
export interface QuoteLine {
  id: string;
  quote_id: string;
  label: string;
  detail: string | null;
  amount_pkr: number;
  sort_order: number;
}

export const SERVICES: { value: ServiceType; label: string; hint: string }[] = [
  { value: "umrah", label: "Umrah Package", hint: "Makkah & Madinah, hotels, visa, transport" },
  { value: "visit_visa", label: "Visit Visa", hint: "Tourist and business visit visas" },
  { value: "air_ticket", label: "Air Ticket", hint: "International flights and group fares" },
  { value: "gamca", label: "GAMCA Medical", hint: "Wafid medical appointment" },
  { value: "jobs_abroad", label: "Jobs Abroad", hint: "Work visas and overseas jobs" },
  {
    value: "study_germany",
    label: "Study in Germany",
    hint: "University admission and student visa",
  },
  { value: "tour", label: "Tour Package", hint: "Holiday tours" },
  { value: "other", label: "Other", hint: "Tell us what you need" },
];

/** Service-specific demand fields (stored in customer_requests.details). */
export const SERVICE_FIELDS: Record<
  ServiceType,
  {
    destinationLabel: string;
    destinationPlaceholder: string;
    fields: { key: string; label: string; placeholder: string }[];
  }
> = {
  umrah: {
    destinationLabel: "Package preference",
    destinationPlaceholder: "e.g. 15 days, family package",
    fields: [
      { key: "room_sharing", label: "Room sharing", placeholder: "e.g. Double / Triple / Quad" },
      {
        key: "hotel_distance",
        label: "Hotel distance preference",
        placeholder: "e.g. Near Haram / shuttle service",
      },
    ],
  },
  visit_visa: {
    destinationLabel: "Country",
    destinationPlaceholder: "e.g. United Kingdom",
    fields: [
      {
        key: "visa_type",
        label: "Visa type",
        placeholder: "e.g. Tourist / Business / Family visit",
      },
      {
        key: "travel_history",
        label: "Previous travel (optional)",
        placeholder: "e.g. Travelled to UAE in 2024",
      },
    ],
  },
  air_ticket: {
    destinationLabel: "Route",
    destinationPlaceholder: "e.g. Lahore to London",
    fields: [
      { key: "cabin_class", label: "Class", placeholder: "e.g. Economy / Business" },
      { key: "trip_type", label: "Trip type", placeholder: "e.g. Return / One way" },
    ],
  },
  gamca: {
    destinationLabel: "Country",
    destinationPlaceholder: "e.g. Saudi Arabia",
    fields: [
      { key: "appointment_city", label: "Appointment city", placeholder: "e.g. Lahore" },
      { key: "job_trade", label: "Job / trade (optional)", placeholder: "e.g. Driver" },
    ],
  },
  jobs_abroad: {
    destinationLabel: "Country",
    destinationPlaceholder: "e.g. Saudi Arabia / Romania",
    fields: [
      {
        key: "trade",
        label: "Trade / profession",
        placeholder: "e.g. Electrician, 5 years experience",
      },
      { key: "experience", label: "Experience", placeholder: "e.g. 5 years in Pakistan" },
    ],
  },
  study_germany: {
    destinationLabel: "Field of study",
    destinationPlaceholder: "e.g. Computer Science",
    fields: [
      { key: "education", label: "Your education", placeholder: "e.g. Intermediate / Bachelor" },
      { key: "intake", label: "Intake", placeholder: "e.g. Winter 2027" },
      {
        key: "language_level",
        label: "German / English level",
        placeholder: "e.g. IELTS 6.5, German A1",
      },
    ],
  },
  tour: {
    destinationLabel: "Destination",
    destinationPlaceholder: "e.g. Turkey, 7 days",
    fields: [
      { key: "tour_type", label: "Tour type", placeholder: "e.g. Family / Honeymoon / Group" },
    ],
  },
  other: {
    destinationLabel: "What do you need?",
    destinationPlaceholder: "Describe your requirement",
    fields: [],
  },
};

export const STATUS_LABEL: Record<RequestStatus, string> = {
  received: "Received",
  under_review: "Under Review",
  quoted: "Quoted",
  accepted: "Accepted",
  declined: "Declined",
  expired: "Expired",
  cancelled: "Cancelled",
};
/** Timeline steps shown to the customer (Slice 1 scope). */
export const TIMELINE: RequestStatus[] = ["received", "under_review", "quoted", "accepted"];

export const CONSENT_TEXT = {
  refund: `Refund policy: ${REFUND_POLICY.summary}`,
  visa: "Visa approval is decided by the embassy / Saudi authorities. Al-Bahr cannot guarantee a visa.",
  privacy:
    "Privacy: your details are used only to prepare and process this request. " +
    "Document scans (next step) are deleted 30 days after your return or case closure.",
} as const;

export function formatPKR(amount: number | null | undefined): string {
  if (amount == null) return "—";
  return `Rs ${Math.round(Number(amount)).toLocaleString("en-PK")}`;
}

export function friendlyCustomerError(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const known: Record<string, string> = {
    customer_only:
      "This account is not a customer account. Please sign in with your customer email.",
    partner_account:
      "This email belongs to a B2B partner account. Please use a different email for the customer app, or sign in at the Partner Portal.",
    admin_only: "Admin access only.",
    consent_required: "Please tick all three boxes to accept the quote.",
    quote_expired: "This quote has expired. Please ask us for a fresh quote from My Requests.",
    quote_not_open: "This quote is no longer open.",
    quote_not_found: "Quote not found.",
    total_below_advance:
      "Quote total is below the advance (Rs 70,000 per traveller). Increase the quote lines.",
    bad_validity: "Quote validity must be a future date and time.",
    lines_required: "Add at least one quote line.",
    travellers_required: "Add at least one traveller.",
    rate_limited: "You have sent many requests today. Please try again tomorrow.",
  };
  for (const [key, text] of Object.entries(known)) if (msg.includes(key)) return text;
  if (/invalid login credentials/i.test(msg))
    return "Email or password is incorrect. Please check and try again.";
  if (/email not confirmed/i.test(msg))
    return "Your email is not verified yet. Enter the 6-digit code we emailed you.";
  if (/already registered|already exists/i.test(msg))
    return "This email is already registered. Please sign in instead.";
  if (/rate limit|too many/i.test(msg))
    return "Too many attempts. Please wait a few minutes and try again.";
  if (/does not exist|relation .* does not exist|function .* does not exist/i.test(msg))
    return "The customer app database is not switched on yet. Please try again later.";
  return fallback;
}

export async function fetchMyCustomerProfile(userId: string) {
  const { data, error } = await customerDb
    .from("customer_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data as CustomerProfile | null;
}

export async function fetchAccountType(userId: string): Promise<string | null> {
  const { data, error } = await customerDb
    .from("app_profiles")
    .select("account_type")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return (data as { account_type: string } | null)?.account_type ?? null;
}

export async function ensureCustomerProfile(fullName: string, whatsapp?: string, city?: string) {
  const { data, error } = await customerDb.rpc("ensure_customer_profile", {
    p_full_name: fullName,
    p_whatsapp: whatsapp || null,
    p_city: city || null,
  });
  if (error) throw error;
  return data as CustomerProfile;
}

export async function fetchMyRequests() {
  const { data, error } = await customerDb
    .from("customer_requests")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as CustomerRequest[];
}

export async function fetchRequestDetail(requestId: string) {
  const [travellers, quotes] = await Promise.all([
    customerDb
      .from("customer_request_travellers")
      .select("*")
      .eq("request_id", requestId)
      .order("sort_order"),
    customerDb
      .from("customer_quotes")
      .select("*")
      .eq("request_id", requestId)
      .order("version", { ascending: false }),
  ]);
  if (travellers.error) throw travellers.error;
  if (quotes.error) throw quotes.error;
  const quoteRows = (quotes.data ?? []) as CustomerQuote[];
  let lines: QuoteLine[] = [];
  if (quoteRows.length) {
    const { data, error } = await customerDb
      .from("customer_quote_lines")
      .select("*")
      .in(
        "quote_id",
        quoteRows.map((q) => q.id),
      )
      .order("sort_order");
    if (error) throw error;
    lines = (data ?? []) as QuoteLine[];
  }
  return { travellers: (travellers.data ?? []) as RequestTraveller[], quotes: quoteRows, lines };
}
