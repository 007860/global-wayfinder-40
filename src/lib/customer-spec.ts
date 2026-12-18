// Customer app — reconciled spec constants (Slice 0, 17 Dec 2026).
// Single source of truth; mockup contradictions resolved here.
// English-only customer UI. No 50% advance anywhere.
// These are the DEFAULTS: lib/app-settings.ts may override the advance,
// Ziyarat price and refund text from the app_settings table at runtime.

export const ADVANCE_PER_PERSON_PKR = 70_000;

export function advanceForTravellers(
  travellers: number,
  perPersonPkr: number = ADVANCE_PER_PERSON_PKR,
): number {
  if (!Number.isInteger(travellers) || travellers < 1) {
    throw new Error("Travellers must be a whole number of at least 1.");
  }
  if (!Number.isFinite(perPersonPkr) || perPersonPkr <= 0) {
    throw new Error("Advance per person must be a positive amount.");
  }
  return perPersonPkr * travellers;
}

/** Optional Umrah Ziyarat add-on, charged per person in Saudi Riyal. */
export const ZIYARAT_SAR_PER_PERSON = 45;

export function ziyaratTotalSar(
  travellers: number,
  sarPerPerson: number = ZIYARAT_SAR_PER_PERSON,
): number {
  if (!Number.isInteger(travellers) || travellers < 1) {
    throw new Error("Travellers must be a whole number of at least 1.");
  }
  if (!Number.isFinite(sarPerPerson) || sarPerPerson < 0) {
    throw new Error("Ziyarat price per person cannot be negative.");
  }
  return sarPerPerson * travellers;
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

// Refund policy (unified app v8): refunds are payable ONLY where
// Al-Bahr is at fault. Stated before quote acceptance (consent) and
// shown again on the quote. app_settings may override the wording.
export const REFUND_POLICY = {
  option: "fault_only",
  summary:
    "Refunds are payable only where Al-Bahr is at fault. " +
    "If a service is not delivered, our booking is incorrect, or the service is not provided, " +
    "the full amount for that service will be refunded to the same bank account within seven " +
    "working days, with tracking. " +
    "For customer-side reasons — change of mind, delayed documents, no-show or missed flight, " +
    "or incorrect information — the advance is not refundable; only any amount actually " +
    "recovered from the supplier, if any, will be returned. " +
    "If a visa is refused, the remaining amount will be refunded after deducting supplier and " +
    "visa charges, with refusal proof and a complete breakdown shown in the app. " +
    "Non-refundable ticket or hotel bookings are not confirmed before the visa.",
} as const;

export const LOGIN_METHOD = "email_password_plus_email_otp" as const;
export const CUSTOMER_UI_LANGUAGE = "en" as const;
export const PARTIAL_ADVANCE_HOLD_HOURS = 48;
export const DOCUMENT_RETENTION_DAYS_AFTER_RETURN = 30;
