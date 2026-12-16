// Customer app — reconciled spec constants (Slice 0, 17 Dec 2026).
// Single source of truth; mockup contradictions resolved here.
// English-only customer UI. No 50% advance anywhere.

export const ADVANCE_PER_PERSON_PKR = 70_000;

export function advanceForTravellers(travellers: number): number {
  if (!Number.isInteger(travellers) || travellers < 1) {
    throw new Error("Travellers must be a whole number of at least 1.");
  }
  return ADVANCE_PER_PERSON_PKR * travellers;
}

/** One short payment reference format for bank narration: AB-000123 */
export function formatPaymentReference(sequence: number): string {
  if (!Number.isInteger(sequence) || sequence < 1 || sequence > 999_999) {
    throw new Error("Payment reference sequence out of range.");
  }
  return `AB-${String(sequence).padStart(6, "0")}`;
}

export const PAYMENT_REFERENCE_PATTERN = /^AB-\d{6}$/;

// Flow order (owner-approved, never reorder):
export const CUSTOMER_FLOW = [
  "demand_without_documents",
  "quote",
  "documents_upload",
  "confirm",
  "advance_payment",
  "visa_shown_masked",
  "balance_payment",
  "all_documents",
  "flight_day_mode_until_return",
] as const;

// Refund policy Option C until supplier confirms $80 pass-through in writing.
export const REFUND_POLICY = {
  option: "C",
  summary:
    "If a visa is refused, deductions are capped and itemised. " +
    "If the refusal is caused by our mistake, our service fee is refunded. " +
    "Non-refundable ticket or hotel bookings are not confirmed before the visa.",
} as const;

export const LOGIN_METHOD = "email_password_plus_email_otp" as const;
export const CUSTOMER_UI_LANGUAGE = "en" as const;
export const PARTIAL_ADVANCE_HOLD_HOURS = 48;
export const DOCUMENT_RETENTION_DAYS_AFTER_RETURN = 30;
