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
  | "hotel_booking"
  | "other";
export type RequestStatus =
  | "received"
  | "under_review"
  | "quoted"
  | "accepted"
  | "declined"
  | "expired"
  | "cancelled"
  | "documents_pending"
  | "documents_submitted"
  | "advance_pending"
  | "advance_paid"
  | "visa_ready"
  | "documents_ready"
  | "completed";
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
  /** unified-app-v8.sql snapshot columns (absent before that SQL). */
  ziyarat_included?: boolean | null;
  ziyarat_price_sar?: number | null;
  advance_hold_until: string | null;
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
  /** unified-app-v8.sql snapshot columns (absent before that SQL). */
  ziyarat_included?: boolean | null;
  ziyarat_price_sar?: number | null;
  ziyarat_notes?: string | null;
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

export interface ServiceInfo {
  value: ServiceType;
  label: string;
  hint: string;
  /** Photo card crop class (customer-unified.css): a CSS background crop
   *  of the existing destinations-grid.jpg / travel-istanbul.jpg assets,
   *  so no new binary files are needed. null = icon fallback. */
  photoClass: string | null;
  /** The clear next step shown on the service card. */
  nextStep: string;
}

/** Owner-approved order: Umrah first, then every other service. */
export const SERVICES: ServiceInfo[] = [
  {
    value: "umrah",
    label: "Umrah Package",
    hint: "Makkah & Madinah, hotels, visa, transport — air ticket included",
    photoClass: "capp-photo-umrah",
    nextStep: "Send request",
  },
  {
    value: "visit_visa",
    label: "Visit Visa",
    hint: "Tourist and business visit visas",
    photoClass: "capp-photo-visit-visa",
    nextStep: "Choose country",
  },
  {
    value: "air_ticket",
    label: "Air Ticket",
    hint: "Exact fare + luggage, international flights and group fares",
    photoClass: "capp-photo-air-ticket",
    nextStep: "Enter route",
  },
  {
    value: "gamca",
    label: "GAMCA Medical",
    hint: "Wafid medical appointment",
    photoClass: "capp-photo-gamca",
    nextStep: "Book slot",
  },
  {
    value: "jobs_abroad",
    label: "Jobs Abroad",
    hint: "Work visas and overseas jobs",
    photoClass: "capp-photo-jobs-abroad",
    nextStep: "Send demand",
  },
  {
    value: "study_germany",
    label: "Study in Germany",
    hint: "University admission and student visa",
    photoClass: "capp-photo-study-germany",
    nextStep: "Check eligibility",
  },
  {
    value: "tour",
    label: "Tour Package",
    hint: "Group and corporate holiday tours",
    photoClass: "capp-photo-tour",
    nextStep: "See tours",
  },
  {
    value: "hotel_booking",
    label: "Hotel Booking",
    hint: "Hotels in Makkah, Madinah and worldwide",
    photoClass: "capp-photo-tour",
    nextStep: "Choose city",
  },
  {
    value: "other",
    label: "Other",
    hint: "Tell us what you need",
    photoClass: null,
    nextStep: "Describe your requirement",
  },
];

/** Service-specific demand fields (stored in customer_requests.details). */
export const SERVICE_FIELDS: Record<
  ServiceType,
  {
    destinationLabel: string;
    destinationPlaceholder: string;
    fields: { key: string; label: string; placeholder: string; options?: string[] }[];
    destinationOptions?: string[];
  }
> = {
  umrah: {
    destinationLabel: "Package preference",
    destinationPlaceholder: "Select package", destinationOptions: ["14 days","15 days","20/21 days","28 days","Family package","Ramadan package","Custom days"],
    fields: [
      { key: "room_sharing", label: "Room sharing", placeholder: "e.g. Double / Triple / Quad", options: ["Double","Triple","Quad","Sharing","Private room"] },
      {
        key: "hotel_distance",
        label: "Hotel distance preference",
        placeholder: "e.g. Near Haram / shuttle service",
      options: ["Near Haram","Walking distance","Shuttle service","Any distance"],
      },
      { key: "departure_city", label: "Departure city", placeholder: "Select city", options: ["Lahore","Karachi","Islamabad","Multan","Faisalabad","Other city"] },
      { key: "meal_plan", label: "Meal plan", placeholder: "Select meal plan", options: ["Room Only","Breakfast Included","Half Board","Full Board"] },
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
      options: ["Tourist / Visit Visa","Work Visa","Student Visa","Business Visa","Family Reunion"],
      },
      {
        key: "travel_history",
        label: "Previous travel (optional)",
        placeholder: "e.g. Travelled to UAE in 2024",
      options: ["No previous travel","Travelled to UAE","Travelled to Saudi Arabia","Travelled to Europe / UK / USA","Other travel history"],
      },
      { key: "document_status", label: "Document readiness", placeholder: "Select status", options: ["All documents ready","Bank statement pending","Job letter pending","Just starting"] },
    ],
  },
  air_ticket: {
    destinationLabel: "Route",
    destinationPlaceholder: "e.g. Lahore to London",
    fields: [
      { key: "cabin_class", label: "Class", placeholder: "e.g. Economy / Business", options: ["Economy","Premium Economy","Business","First Class"] },
      { key: "trip_type", label: "Trip type", placeholder: "e.g. Return / One way", options: ["Return","One way","Multi-city"] },
      { key: "baggage", label: "Baggage allowance", placeholder: "Select baggage", options: ["Standard Allowance","Extra Baggage Needed"] },
    ],
  },
  gamca: {
    destinationLabel: "Country",
    destinationPlaceholder: "e.g. Saudi Arabia",
    fields: [
      { key: "appointment_city", label: "Appointment city", placeholder: "e.g. Lahore", options: ["Lahore","Karachi","Islamabad","Multan","Faisalabad","Peshawar","Other city"] },
      { key: "job_trade", label: "Job / trade (optional)", placeholder: "e.g. Driver", options: ["Driver","Electrician","Plumber","Welder","Technician","Labour","Other trade"] },
      { key: "medical_type", label: "Medical type", placeholder: "Select type", options: ["New Employment Visa Medical","Visa Renewal Medical","Family Residency Medical"] },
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
      options: ["Driver","Electrician","Plumber","Welder","Technician","Labour","Other trade"],
      },
      { key: "experience", label: "Experience", placeholder: "e.g. 5 years in Pakistan", options: ["No experience","1-2 years","3-5 years","5+ years"] },
      { key: "age_range", label: "Age range", placeholder: "Select age", options: ["18-25","26-35","36-45","46+"] },
      { key: "qualification", label: "Qualification", placeholder: "Select qualification", options: ["Matric","Intermediate","Diploma","Bachelor","Other"] },
    ],
  },
  study_germany: {
    destinationLabel: "Field of study",
    destinationPlaceholder: "Select field", destinationOptions: ["Computer Science","Engineering","Business","Medicine","Data Science","Other field"],
    fields: [
      { key: "education", label: "Your education", placeholder: "e.g. Intermediate / Bachelor", options: ["Matric","Intermediate","Bachelor","Master","Other"] },
      { key: "intake", label: "Intake", placeholder: "e.g. Winter 2027", options: ["Winter 2026","Summer 2027","Winter 2027","Summer 2028","Not sure yet"] },
      {
        key: "language_level",
        label: "German / English level",
        placeholder: "e.g. IELTS 6.5, German A1",
      options: ["IELTS 5.5","IELTS 6.0","IELTS 6.5","IELTS 7.0+","German A1","German A2","German B1+","Not taken yet"],
      },
    ],
  },
  tour: {
    destinationLabel: "Destination",
    destinationPlaceholder: "Select destination", destinationOptions: ["Turkey","Dubai","Malaysia","Thailand","Azerbaijan","Hunza / Northern Pakistan","Other destination"],
    fields: [
      { key: "tour_type", label: "Tour type", placeholder: "e.g. Family / Honeymoon / Group", options: ["Family","Honeymoon","Group","Corporate","Friends"] },
      { key: "rooms", label: "Number of rooms", placeholder: "Select rooms", options: ["1","2","3","4","5+"] },
      { key: "star_rating", label: "Hotel star rating", placeholder: "Select rating", options: ["Any","3 Star","4 Star","5 Star"] },
    ],
  },
  hotel_booking: {
    destinationLabel: "Destination city",
    destinationPlaceholder: "Select city",
    destinationOptions: ["Makkah","Madinah","Dubai","Istanbul","Kuala Lumpur","Bangkok","London","Other city"],
    fields: [
      { key: "rooms", label: "Number of rooms", placeholder: "Select rooms", options: ["1","2","3","4","5+"] },
      { key: "guests_per_room", label: "Guests per room", placeholder: "Select guests", options: ["1","2","3","4"] },
      { key: "star_rating", label: "Star rating", placeholder: "Select rating", options: ["Any","3 Star","4 Star","5 Star"] },
      { key: "meal_plan", label: "Meal plan", placeholder: "Select meal plan", options: ["Room Only","Breakfast Included","Half Board","Full Board"] },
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
  accepted: "Documents Needed",
  declined: "Declined",
  expired: "Expired",
  cancelled: "Cancelled",
  documents_pending: "Documents Needed",
  documents_submitted: "Documents Sent",
  advance_pending: "Advance Pending",
  advance_paid: "Advance Paid",
  visa_ready: "Visa Ready — Balance Due",
  documents_ready: "Documents Ready",
  completed: "Completed",
};
/** Timeline steps shown to the customer (Slice 2 scope). */
export const TIMELINE: { label: string; statuses: RequestStatus[] }[] = [
  { label: "Received", statuses: ["received"] },
  { label: "Under Review", statuses: ["under_review"] },
  { label: "Quoted", statuses: ["quoted", "declined", "expired"] },
  {
    label: "Documents",
    statuses: ["accepted", "documents_pending", "documents_submitted"],
  },
  { label: "Advance", statuses: ["advance_pending", "advance_paid"] },
  { label: "Visa & Balance", statuses: ["visa_ready"] },
  { label: "Documents Ready", statuses: ["documents_ready", "completed"] },
];
export function timelineIndex(status: RequestStatus): number {
  const i = TIMELINE.findIndex((s) => s.statuses.includes(status));
  return i < 0 ? 0 : i;
}
/** Statuses where documents + advance steps are open (quote accepted). */
export const ACCEPTED_STATUSES: RequestStatus[] = [
  "accepted",
  "documents_pending",
  "documents_submitted",
  "advance_pending",
  "advance_paid",
  "visa_ready",
  "documents_ready",
  "completed",
];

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

/** Saudi Riyal amount, mockup style: "90 SAR". */
export function formatSAR(amount: number | null | undefined): string {
  if (amount == null) return "—";
  return `${Math.round(Number(amount)).toLocaleString("en-PK")} SAR`;
}

/**
 * The customer's Ziyarat choice, stored in customer_requests.details
 * by the demand form (existing submit_customer_request RPC payload):
 *   details.ziyarat = "yes" | "no"
 *   details.ziyarat_sar_per_person = "45"
 *   details.ziyarat_total_sar = "90"   (per-person x travellers)
 * Older requests without the keys simply have no add-on.
 */
export interface ZiyaratChoice {
  selected: boolean;
  sarPerPerson: number;
  totalSar: number;
}
export function ziyaratChoice(
  request: {
    details?: Record<string, string> | null;
    travellers_count: number;
    ziyarat_included?: boolean | null;
    ziyarat_price_sar?: number | null;
  },
  quote?: {
    ziyarat_included?: boolean | null;
    ziyarat_price_sar?: number | null;
  } | null,
): ZiyaratChoice {
  const details = request.details ?? {};
  // Selected if the customer asked for it at demand time OR the quote
  // snapshots it as included. Price: quote snapshot first (the offer),
  // then the demand-time price, then the request snapshot column.
  const selected =
    details.ziyarat === "yes" ||
    request.ziyarat_included === true ||
    quote?.ziyarat_included === true;
  const candidates = [
    quote?.ziyarat_included === true ? Number(quote.ziyarat_price_sar) : NaN,
    Number(details.ziyarat_sar_per_person),
    Number(request.ziyarat_price_sar),
  ];
  const perPerson = candidates.find((n) => Number.isFinite(n) && n > 0) ?? 0;
  const sarPerPerson = perPerson;
  const storedTotal = Number(details.ziyarat_total_sar);
  const totalSar = !selected
    ? 0
    : Number.isFinite(storedTotal) && storedTotal > 0
      ? storedTotal
      : sarPerPerson * Math.max(1, request.travellers_count);
  return { selected, sarPerPerson, totalSar };
}

export function friendlyCustomerError(err: unknown, fallback: string): string {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  const known: Record<string, string> = {
    customer_only:
      "This account is not a customer account. Please sign in with your customer email.",
    partner_account:
      "This email belongs to a B2B partner account. Please go back and choose “I am a B2B Agent”, or use a different email here.",
    admin_only: "Admin access only.",
    consent_required: "Please tick all three boxes to accept the quote.",
    quote_expired: "This quote has expired. Please ask us for a fresh quote from My Requests.",
    quote_not_open: "This quote is no longer open.",
    quote_not_found: "Quote not found.",
    total_below_advance:
      "Quote total is below the required advance per traveller. Increase the quote lines.",
    bad_validity: "Quote validity must be a future date and time.",
    lines_required: "Add at least one quote line.",
    travellers_required: "Add at least one traveller.",
    rate_limited: "You have sent many requests today. Please try again tomorrow.",
    documents_not_open: "Documents open after you accept the quote.",
    doc_type_not_required: "This document is not needed for this traveller.",
    bad_storage_path: "Upload failed. Please try again.",
    bad_file_type: "Please upload a JPG, PNG, WebP photo or a PDF file.",
    file_too_large: "File is too large. Maximum size is 5 MB.",
    upload_not_found: "Upload did not finish. Please try again.",
    upload_size_mismatch: "Upload did not finish. Please try again.",
    traveller_not_found: "Traveller not found. Please refresh and try again.",
    request_not_found: "Request not found. Please refresh and try again.",
    document_not_found: "Document not found. Please refresh.",
    reason_required: "Please write a short reason for the customer.",
    bad_decision: "Please choose Verified or Fix Needed.",
    payment_not_open: "Payment opens after you accept the quote.",
    bad_amount: "Please enter the amount you paid.",
    amount_above_total: "Amount is more than your quote total. Please check it.",
    bad_method: "Please choose Bank Transfer or Raast.",
    sender_required: "Please write the sender account name.",
    transaction_ref_required: "Please write the transaction reference from your bank.",
    bad_transaction_date: "Please check the payment date.",
    duplicate_claim: "This transaction reference was already submitted for this request.",
    claim_not_found: "Payment claim not found. Please refresh.",
    claim_not_open: "This payment claim was already reviewed.",
    payment_mismatch:
      "Bank credit does not match: amount must equal the claim and the narration must carry the AB reference or transaction reference.",
    ledger_append_only: "Ledger entries cannot be edited or deleted.",
    balance_not_open: "Balance payment opens after your visa proof is shown in the app.",
    bad_purpose: "Please refresh and try again.",
    vault_not_open: "Documents can be delivered after the advance is verified.",
    bad_vault_kind: "Please choose a document type.",
    title_required: "Please write a reminder title.",
    bad_reminder_time: "Please choose a reminder date and time.",
    reminder_not_found: "Reminder not found. Please refresh.",
    refund_above_paid: "Refund is more than the verified paid amount.",
    refund_not_found: "Refund not found. Please refresh.",
    refund_not_open: "This refund was already decided.",
    refund_self_decide_forbidden:
      "Dual approval: the admin who proposed this refund cannot decide it. A different approved admin must approve or reject it.",
    request_not_ready: "This request is not ready to complete yet.",
    message_required: "Please write your message first.",
    bad_category: "Please choose a help topic.",
    review_not_open: "Review opens after your trip is complete.",
    bad_rating: "Please tap the stars to rate your journey.",
    review_not_found: "Review not found. Please refresh.",
    bad_review_status: "Please choose a review status.",
  };
  for (const [key, text] of Object.entries(known)) if (msg.includes(key)) return text;
  if (/invalid login credentials/i.test(msg))
    return "Email or password is incorrect. Please check and try again.";
  if (/email not confirmed/i.test(msg))
    return "Your email is not verified yet. Enter the 6-digit code we emailed you.";
  // Generic on purpose: never reveal whether an email is registered.
  if (/already registered|already exists|user already/i.test(msg))
    return "If this email can be registered, we have sent you an email. If you already have an account, please sign in.";
  if (/invalid email|unable to validate email|email address.*invalid/i.test(msg))
    return "Please enter a valid email address.";
  if (/same password|different from the old|should be different/i.test(msg))
    return "Please choose a new password that is different from your old password.";
  if (/weak password|password.*(too short|at least|characters|weak)|pwned|compromised/i.test(msg))
    return "This password is too weak. Please use at least 8 characters with letters and numbers.";
  if (/token has expired|otp.*expired|code.*expired|invalid.*token|token.*invalid/i.test(msg))
    return "That code is incorrect or has expired. Please request a new code.";
  if (/auth session missing|session.*(missing|expired|not found)|not authenticated|jwt expired/i.test(msg))
    return "Your reset session has expired. Please request a new code and try again.";
  if (/reauthentication|nonce/i.test(msg))
    return "For security, please request a fresh reset code and set your password again.";
  if (/signups? not allowed|signup.*disabled/i.test(msg))
    return "New registrations are closed right now. Please try again later.";
  if (/rate limit|too many|over_email_send_rate_limit/i.test(msg))
    return "Too many attempts. Please wait a few minutes and try again.";
  if (/failed to fetch|network|load failed/i.test(msg))
    return "No internet connection. Please check your connection and try again.";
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

/* ---------------- Slice 2: documents, payments, ledger ----------------- */

export type DocType = "passport" | "cnic" | "photo" | "b_form" | "other";
export type DocumentStatus = "pending" | "uploaded" | "verified" | "needs_fix";
export type ClaimStatus = "claimed" | "verified" | "rejected";
export type PaymentMethod = "bank" | "raast";

export interface CustomerDocument {
  id: string;
  request_id: string;
  traveller_id: string;
  doc_type: DocType;
  status: DocumentStatus;
  storage_path: string | null;
  file_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  review_reason: string | null;
  reviewed_at: string | null;
  uploaded_at: string | null;
}
export interface PaymentClaim {
  id: string;
  request_id: string;
  customer_id: string;
  amount_pkr: number;
  method: PaymentMethod;
  sender_name: string;
  transaction_ref: string;
  transaction_date: string;
  purpose: "advance" | "balance";
  status: ClaimStatus;
  hold_until: string | null;
  review_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
}
export interface LedgerEntry {
  id: string;
  request_id: string;
  entry_type: "advance_verified" | "balance_verified" | "refund" | "adjustment";
  amount_pkr: number;
  reference: string;
  receipt_no: string;
  claim_id: string | null;
  note: string | null;
  created_at: string;
}
export interface CustomerReceipt {
  ledger_id: string;
  receipt_no: string;
  request_id: string;
  reference: string;
  entry_type: LedgerEntry["entry_type"];
  amount_pkr: number;
  claim_id: string | null;
  method: PaymentMethod | null;
  sender_name: string | null;
  transaction_ref: string | null;
  transaction_date: string | null;
  note: string | null;
  issued_at: string;
}

export const DOC_LABEL: Record<DocType, string> = {
  passport: "Passport",
  cnic: "CNIC",
  photo: "Passport-size Photo",
  b_form: "B-Form",
  other: "Other Document",
};
export const DOC_HINT: Record<DocType, string> = {
  passport: "Clear photo of the passport first page",
  cnic: "Clear photo of the CNIC front side",
  photo: "Recent photo with white background",
  b_form: "Clear photo of the B-Form",
  other: "Any extra document our team asked for",
};
/** Required documents per service. Mirrors customer_required_doc_types()
 *  in supabase/customer-app-slice2.sql — keep both in step. */
export const DOC_TYPES: Record<ServiceType, DocType[]> = {
  umrah: ["passport", "cnic", "photo"],
  visit_visa: ["passport", "cnic", "photo", "other"],
  air_ticket: ["passport", "cnic"],
  gamca: ["passport", "cnic", "photo"],
  jobs_abroad: ["passport", "cnic", "photo"],
  study_germany: ["passport", "cnic", "photo", "other"],
  tour: ["passport", "cnic", "photo"],
  hotel_booking: ["passport", "cnic"],
  other: ["passport", "cnic", "photo", "other"],
};
/** A child traveller gives B-Form instead of CNIC. */
export function docTypesFor(service: ServiceType, relation: Relation): DocType[] {
  return DOC_TYPES[service].map((d) => (relation === "child" && d === "cnic" ? "b_form" : d));
}

/**
 * QA gate: the advance opens only after EVERY required document for
 * EVERY traveller is verified by the team — uploaded/checking is not
 * enough. Returns counts so screens can explain what is left.
 */
export function documentsVerifiedCount(
  service: ServiceType,
  travellers: { id: string; relation: Relation }[],
  docs: CustomerDocument[],
): { verified: number; required: number; allVerified: boolean } {
  const required = travellers.flatMap((t) =>
    docTypesFor(service, t.relation).map((d) => ({ t, d })),
  );
  const verified = required.filter(({ t, d }) =>
    docs.some((x) => x.traveller_id === t.id && x.doc_type === d && x.status === "verified"),
  ).length;
  return {
    verified,
    required: required.length,
    allVerified: required.length > 0 && verified === required.length,
  };
}

export const DOCUMENTS_BUCKET = "customer-documents";
export const DOCUMENT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB, all types
export const DOCUMENT_ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";
/** Signed document URLs live 2 minutes — enough to view, useless to share. */
export const SIGNED_URL_TTL_SECONDS = 120;

/**
 * Validate by magic bytes, never by file name or browser-claimed type:
 * JPEG FFD8, PNG 89504E47, WebP RIFF....WEBP, PDF %PDF.
 * Returns the detected MIME type, or throws a friendly message.
 */
export async function validateDocumentFile(file: File): Promise<string> {
  if (file.size < 1) throw new Error("This file is empty. Please choose another file.");
  if (file.size > DOCUMENT_MAX_BYTES)
    throw new Error("File is too large. Maximum size is 5 MB. Please take a smaller photo.");
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const hex = [...head].map((b) => b.toString(16).padStart(2, "0")).join("");
  const ascii = String.fromCharCode(...head);
  if (hex.startsWith("ffd8")) return "image/jpeg";
  if (hex.startsWith("89504e47")) return "image/png";
  if (ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP") return "image/webp";
  if (ascii.startsWith("%PDF")) return "application/pdf";
  throw new Error("Please upload a JPG, PNG, WebP photo or a PDF file.");
}

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/** Upload to own {uid}/{request}/ prefix, then register via RPC.
 *  If registration fails the orphaned object is removed best-effort. */
export async function uploadDocument(args: {
  userId: string;
  requestId: string;
  travellerId: string;
  docType: DocType;
  file: File;
  previousPath?: string | null;
}): Promise<CustomerDocument> {
  const mime = await validateDocumentFile(args.file);
  const path =
    `${args.userId}/${args.requestId}/` +
    `${args.travellerId}-${args.docType}-${crypto.randomUUID()}.${EXT_BY_MIME[mime]}`;
  const { error: upErr } = await customerDb.storage
    .from(DOCUMENTS_BUCKET)
    .upload(path, args.file, { contentType: mime, upsert: false });
  if (upErr) throw upErr;
  const { data, error } = await customerDb.rpc("register_document_upload", {
    p_request_id: args.requestId,
    p_traveller_id: args.travellerId,
    p_doc_type: args.docType,
    p_storage_path: path,
    p_file_name: args.file.name,
    p_mime_type: mime,
    p_size_bytes: args.file.size,
  });
  if (error) {
    void customerDb.storage.from(DOCUMENTS_BUCKET).remove([path]);
    throw error;
  }
  if (args.previousPath && args.previousPath !== path)
    void customerDb.storage.from(DOCUMENTS_BUCKET).remove([args.previousPath]);
  return data as CustomerDocument;
}

/** Short-lived (120s) signed URL for viewing one document. */
export async function signedDocumentUrl(path: string): Promise<string> {
  const { data, error } = await customerDb.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  if (error || !data?.signedUrl) throw error ?? new Error("signed_url_failed");
  return data.signedUrl;
}

export async function fetchDocuments(requestId: string) {
  const { data, error } = await customerDb
    .from("customer_documents")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as CustomerDocument[];
}
export async function fetchPaymentClaims(requestId: string) {
  const { data, error } = await customerDb
    .from("customer_payment_claims")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as PaymentClaim[];
}
export async function fetchLedger(requestId: string) {
  const { data, error } = await customerDb
    .from("customer_ledger")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as LedgerEntry[];
}
export async function fetchReceipts(requestId: string) {
  const { data, error } = await customerDb
    .from("customer_receipts")
    .select("*")
    .eq("request_id", requestId)
    .order("issued_at");
  if (error) throw error;
  return (data ?? []) as CustomerReceipt[];
}
/** Verified money so far (ledger is the only source of truth). */
export function verifiedTotal(ledger: LedgerEntry[]): number {
  // Ledger amounts are signed: payments positive, refunds negative.
  return ledger.reduce((sum, e) => sum + Number(e.amount_pkr), 0);
}

/**
 * Company payment account shown in the app. EMPTY until the owner fills
 * the real company bank/Raast details here (company account pending).
 * Never invent account numbers — UI shows an honest placeholder while
 * these are empty.
 */
export const PAYMENT_ACCOUNT = {
  bankName: "",
  accountTitle: "",
  accountNumber: "",
  iban: "",
  raastId: "",
} as const;
export const PAYMENT_DETAILS_CONFIGURED = Boolean(
  PAYMENT_ACCOUNT.accountNumber || PAYMENT_ACCOUNT.iban || PAYMENT_ACCOUNT.raastId,
);
/** Shown (with the claim form disabled) while no company account is set. */
export const PAYMENT_ACCOUNT_NOT_CONFIGURED_NOTE =
  "Payment submission is not open yet because the official company bank / Raast account " +
  "is not configured in the app. Please do not pay any personal account. Al-Bahr team will " +
  "share the official company account details here, and this form will open then.";

/* ------------- Slice 3: visa proof, balance, vault, trip, refunds ------- */

export type VaultKind =
  | "visa_masked"
  | "visa"
  | "ticket"
  | "hotel_voucher"
  | "transport_voucher"
  | "other";
export const VAULT_LABEL: Record<VaultKind, string> = {
  visa_masked: "Visa Proof (Masked)",
  visa: "Visa",
  ticket: "Air Ticket",
  hotel_voucher: "Hotel Voucher",
  transport_voucher: "Transport Voucher",
  other: "Other Document",
};
export interface VaultDocument {
  id: string;
  request_id: string;
  traveller_id: string | null;
  kind: VaultKind;
  storage_path: string;
  file_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  note: string | null;
  created_at: string;
}
export interface TripDetails {
  request_id: string;
  hotel_makkah: string | null;
  hotel_makkah_address: string | null;
  hotel_makkah_maps_url: string | null;
  hotel_madinah: string | null;
  hotel_madinah_address: string | null;
  hotel_madinah_maps_url: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  driver_vehicle: string | null;
  flight_info: string | null;
  daily_program: string | null;
  emergency_note: string | null;
  /* Slice 4 Flight Day fields (null until slice4 SQL + admin entry) */
  flight_departure_at?: string | null;
  flight_return_at?: string | null;
  leave_home_at?: string | null;
  return_leave_hotel_at?: string | null;
  flight_number?: string | null;
  route_from?: string | null;
  route_to?: string | null;
  airport_name?: string | null;
  terminal?: string | null;
  baggage_info?: string | null;
  flight_day_preview?: boolean | null;
  updated_at: string;
}
export interface CustomerReminder {
  id: string;
  request_id: string;
  title: string;
  body: string | null;
  remind_at: string;
  status: "scheduled" | "sent" | "cancelled";
  seen_at?: string | null;
  created_at: string;
}
export interface CustomerRefund {
  id: string;
  request_id: string;
  amount_pkr: number;
  reason: string;
  status: "proposed" | "approved" | "rejected";
  /** Dual control (unified-app-v8.sql): proposer can never be decider. */
  proposed_by?: string | null;
  decided_by?: string | null;
  decided_at: string | null;
  created_at: string;
}

export const VAULT_BUCKET = "customer-vault";
export const VAULT_MAX_BYTES = 10 * 1024 * 1024;

export async function fetchVaultDocuments(requestId: string) {
  const { data, error } = await customerDb
    .from("customer_vault_documents")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at");
  if (error) throw error;
  return (data ?? []) as VaultDocument[];
}
export async function fetchTripDetails(requestId: string) {
  const { data, error } = await customerDb
    .from("customer_trip_details")
    .select("*")
    .eq("request_id", requestId)
    .maybeSingle();
  if (error) throw error;
  return data as TripDetails | null;
}
export async function fetchReminders(requestId: string) {
  const { data, error } = await customerDb
    .from("customer_reminders")
    .select("*")
    .eq("request_id", requestId)
    .order("remind_at");
  if (error) throw error;
  return (data ?? []) as CustomerReminder[];
}
export async function fetchRefunds(requestId: string) {
  const { data, error } = await customerDb
    .from("customer_refunds")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as CustomerRefund[];
}
/** Short-lived signed URL for one vault document (RLS decides access). */
export async function signedVaultUrl(path: string): Promise<string> {
  const { data, error } = await customerDb.storage
    .from(VAULT_BUCKET)
    .createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
  if (error || !data?.signedUrl) throw error ?? new Error("signed_url_failed");
  return data.signedUrl;
}

/* ------------- Slice 4: support chat, reviews, reminders seen ---------- */

export type SupportCategory =
  | "general"
  | "hotel"
  | "transport"
  | "health"
  | "lost_document"
  | "flight";
export const SUPPORT_CATEGORY_LABEL: Record<SupportCategory, string> = {
  general: "General question",
  hotel: "Hotel problem",
  transport: "Transport / driver",
  health: "Health / emergency",
  lost_document: "Lost document",
  flight: "Flight problem",
};
export interface SupportMessage {
  id: string;
  request_id: string;
  customer_id: string;
  sender: "customer" | "admin";
  category: SupportCategory;
  body: string;
  read_at: string | null;
  created_at: string;
}
export interface CustomerReview {
  id: string;
  request_id: string;
  customer_id: string;
  rating: number;
  body: string | null;
  status: "submitted" | "published" | "hidden";
  created_at: string;
  updated_at: string;
}

export async function fetchSupportMessages(requestId: string) {
  const { data, error } = await customerDb
    .from("customer_support_messages")
    .select("*")
    .eq("request_id", requestId)
    .order("created_at")
    .limit(200);
  if (error) throw error;
  return (data ?? []) as SupportMessage[];
}
export async function fetchReview(requestId: string) {
  const { data, error } = await customerDb
    .from("customer_reviews")
    .select("*")
    .eq("request_id", requestId)
    .maybeSingle();
  if (error) throw error;
  return data as CustomerReview | null;
}
export async function fetchAllReviews() {
  const { data, error } = await customerDb
    .from("customer_reviews")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as CustomerReview[];
}
