// App settings (unified app v8): advance per person, Ziyarat SAR price
// and refund-policy wording, editable without a code change.
//
// Source of truth at runtime is the public.app_settings table WHEN it
// exists and is readable; until that table is created (or if the fetch
// fails for any reason) the customer-spec defaults below are used, so
// the customer app never breaks waiting for the table.
//
// Accepted table shapes (either works, no migration assumed here):
//   1. key/value rows:  key text, value text|numeric|jsonb
//      keys: advance_per_person_pkr | ziyarat_sar_per_person |
//            refund_policy_text   (aliases below also accepted)
//   2. a single settings row with those names as columns.
// Rows with is_published = false are ignored (RLS already hides them
// from customers; this also keeps an admin session honest). The
// payment_* keys carry the official company account once the owner
// publishes it; blank/unpublished means "not configured" and the
// payment claim form stays disabled.
// Realtime: subscribes to postgres_changes on app_settings and
// refetches on any change; if Realtime is not enabled for the table
// the subscription simply never fires and the fetched values stand.
import { useEffect, useState } from "react";
import { customerDb } from "@/lib/customer";
import { ADVANCE_PER_PERSON_PKR, REFUND_POLICY, ZIYARAT_SAR_PER_PERSON } from "@/lib/customer-spec";

export interface AppPaymentAccount {
  bankName: string;
  accountTitle: string;
  accountNumber: string;
  iban: string;
  raastId: string;
}

export interface AppSettings {
  /** Advance charged per traveller, in PKR. */
  advancePerPersonPkr: number;
  /** Optional Umrah Ziyarat add-on price per person, in SAR. */
  ziyaratSarPerPerson: number;
  /** Refund terms shown on the quote and in the acceptance consent. */
  refundPolicyText: string;
  /** Official company account for payments; all blank = not configured. */
  paymentAccount: AppPaymentAccount;
  /** Where the current values came from (for honest UI/debugging). */
  source: "default" | "app_settings";
}

export const EMPTY_PAYMENT_ACCOUNT: AppPaymentAccount = {
  bankName: "",
  accountTitle: "",
  accountNumber: "",
  iban: "",
  raastId: "",
};

/** A payment account counts as configured only with a payable target. */
export function paymentAccountConfigured(account: AppPaymentAccount): boolean {
  return Boolean(account.accountNumber || account.iban || account.raastId);
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  advancePerPersonPkr: ADVANCE_PER_PERSON_PKR,
  ziyaratSarPerPerson: ZIYARAT_SAR_PER_PERSON,
  refundPolicyText: REFUND_POLICY.summary,
  paymentAccount: EMPTY_PAYMENT_ACCOUNT,
  source: "default",
};

const ADVANCE_KEYS = ["advance_per_person_pkr", "advance_pkr", "advance_per_person"];
const ZIYARAT_KEYS = ["ziyarat_sar_per_person", "ziyarat_sar", "ziyarat_price_sar"];
const REFUND_KEYS = ["refund_policy_text", "refund_text", "refund_policy"];
const PAYMENT_KEYS: Record<keyof AppPaymentAccount, string> = {
  bankName: "payment_bank_name",
  accountTitle: "payment_account_title",
  accountNumber: "payment_account_number",
  iban: "payment_iban",
  raastId: "payment_raast_id",
};

function positiveNumber(value: unknown): number | null {
  const n = typeof value === "string" ? Number(value.replace(/[,\s]/g, "")) : Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function cleanText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  return text.length >= 20 && text.length <= 4000 ? text : null;
}

/** Flatten key/value rows and/or a settings row into one lookup map. */
function flattenRows(rows: Record<string, unknown>[]): Record<string, unknown> {
  const map: Record<string, unknown> = {};
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    if (row.is_published === false) continue;
    const key = typeof row.key === "string" ? row.key.trim() : null;
    if (key && "value" in row) {
      map[key] = row.value;
      continue;
    }
    for (const [k, v] of Object.entries(row)) {
      if (v != null && !(k in map)) map[k] = v;
    }
  }
  return map;
}

export function parseAppSettings(rows: unknown): AppSettings {
  if (!Array.isArray(rows) || rows.length === 0) return DEFAULT_APP_SETTINGS;
  const map = flattenRows(rows as Record<string, unknown>[]);
  const pick = (keys: string[]) => keys.map((k) => map[k]).find((v) => v != null);
  const advance = positiveNumber(pick(ADVANCE_KEYS));
  const ziyarat = positiveNumber(pick(ZIYARAT_KEYS));
  const refund = cleanText(pick(REFUND_KEYS));
  const paymentAccount: AppPaymentAccount = { ...EMPTY_PAYMENT_ACCOUNT };
  for (const [field, key] of Object.entries(PAYMENT_KEYS) as [keyof AppPaymentAccount, string][]) {
    const value = map[key];
    if (typeof value === "string" && value.trim()) paymentAccount[field] = value.trim();
  }
  if (
    advance == null &&
    ziyarat == null &&
    refund == null &&
    !paymentAccountConfigured(paymentAccount)
  )
    return DEFAULT_APP_SETTINGS;
  return {
    advancePerPersonPkr: advance ?? DEFAULT_APP_SETTINGS.advancePerPersonPkr,
    ziyaratSarPerPerson: ziyarat ?? DEFAULT_APP_SETTINGS.ziyaratSarPerPerson,
    refundPolicyText: refund ?? DEFAULT_APP_SETTINGS.refundPolicyText,
    paymentAccount,
    source: "app_settings",
  };
}

/** Fetch settings; never throws — defaults when the table is absent. */
export async function fetchAppSettings(): Promise<AppSettings> {
  try {
    const { data, error } = await customerDb.from("app_settings").select("*").limit(100);
    if (error || !data) return DEFAULT_APP_SETTINGS;
    return parseAppSettings(data);
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

/* Shared cache: one fetch + one Realtime channel for the whole app,
   however many components call useAppSettings(). */
let current: AppSettings = DEFAULT_APP_SETTINGS;
let started = false;
const listeners = new Set<(s: AppSettings) => void>();

function publish(next: AppSettings) {
  current = next;
  for (const listener of listeners) listener(next);
}

function ensureStarted() {
  if (started || typeof window === "undefined") return;
  started = true;
  void fetchAppSettings().then(publish);
  try {
    customerDb
      .channel("app-settings-live")
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, () => {
        void fetchAppSettings().then(publish);
      })
      .subscribe();
  } catch {
    // Realtime unavailable (e.g. table not created yet): fetched/default
    // values stand; nothing in the customer flow depends on the channel.
  }
}

/**
 * Live app settings for customer screens. Starts from the spec
 * defaults (no loading flash, no broken quote), then swaps in
 * app_settings values when they load and whenever they change.
 */
export function useAppSettings(): AppSettings {
  const [settings, setSettings] = useState<AppSettings>(current);
  useEffect(() => {
    ensureStarted();
    setSettings(current);
    const listener = (s: AppSettings) => setSettings(s);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);
  return settings;
}
