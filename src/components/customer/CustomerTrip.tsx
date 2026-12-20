// Slice 3: masked visa proof + balance, documents vault, trip guidance
// (hotel / driver / program / reminders) for the customer, and the
// admin Trip & Vault desk + refund approval. Design lock: mockup
// navy/gold/white, one gold primary button, English only, status
// colours green = done, gold = waiting, red = action needed.
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Bell,
  Car,
  Check,
  Copy,
  Download,
  FileText,
  Hotel,
  MapPin,
  Plane,
  ShieldCheck,
  TriangleAlert,
  Upload,
} from "lucide-react";
import {
  customerDb,
  PAYMENT_ACCOUNT,
  PAYMENT_ACCOUNT_NOT_CONFIGURED_NOTE,
  formatSAR,
  ziyaratChoice,
  VAULT_BUCKET,
  VAULT_LABEL,
  VAULT_MAX_BYTES,
  DOCUMENT_ACCEPT,
  fetchLedger,
  fetchPaymentClaims,
  fetchReceipts,
  fetchRefunds,
  fetchReminders,
  fetchTripDetails,
  fetchVaultDocuments,
  formatPKR,
  friendlyCustomerError,
  signedVaultUrl,
  validateDocumentFile,
  verifiedTotal,
  type CustomerQuote,
  type CustomerReceipt,
  type CustomerRefund,
  type CustomerReminder,
  type CustomerRequest,
  type LedgerEntry,
  type PaymentClaim,
  type RequestTraveller,
  type TripDetails,
  type VaultDocument,
  type VaultKind,
} from "@/lib/customer";
import { paymentAccountConfigured, useAppSettings } from "@/lib/app-settings";

function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: string }) {
  return (
    <p className={`capp-alert capp-alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

async function openVault(doc: VaultDocument) {
  const url = await signedVaultUrl(doc.storage_path);
  window.open(url, "_blank", "noopener");
}

/* ---------------- Customer: visa proof + balance + vault ---------------- */
export function VisaBalanceVaultStep({
  request,
  quote,
  travellers,
  onChanged,
  screen = "all",
  onContinue,
}: {
  request: CustomerRequest;
  quote: CustomerQuote;
  travellers: RequestTraveller[];
  onChanged: () => void;
  /** Mockup V8: visa, balance and documents-ready are separate screens. */
  screen?: "visa" | "balance" | "ready" | "all";
  onContinue?: () => void;
}) {
  const settings = useAppSettings();
  // Official account: published app_settings payment_* rows when set,
  // otherwise the (currently empty) PAYMENT_ACCOUNT constant. While
  // neither is configured the balance claim form stays disabled.
  const account = paymentAccountConfigured(settings.paymentAccount)
    ? settings.paymentAccount
    : PAYMENT_ACCOUNT;
  const paymentConfigured = paymentAccountConfigured(account);
  const [vault, setVault] = useState<VaultDocument[]>([]);
  const [claims, setClaims] = useState<PaymentClaim[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [receipts, setReceipts] = useState<CustomerReceipt[]>([]);
  const [refunds, setRefunds] = useState<CustomerRefund[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [form, setForm] = useState({
    amount: "",
    method: "bank",
    sender: "",
    ref: "",
    date: new Date().toISOString().slice(0, 10),
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [v, c, l, r, f] = await Promise.all([
        fetchVaultDocuments(request.id),
        fetchPaymentClaims(request.id),
        fetchLedger(request.id),
        fetchReceipts(request.id),
        fetchRefunds(request.id),
      ]);
      setVault(v as VaultDocument[]);
      setClaims(c as PaymentClaim[]);
      setLedger(l as LedgerEntry[]);
      setReceipts(r as CustomerReceipt[]);
      setRefunds(f as CustomerRefund[]);
      setLoadError(false);
    } catch {
      // Never present empty data as "full balance due": keep amounts
      // and the claim form hidden until the ledger actually loads.
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [request.id]);
  useEffect(() => {
    void load();
  }, [load]);

  const paid = verifiedTotal(ledger);
  const balanceDue = Math.max(0, Number(quote.total_pkr) - paid);
  const masked = vault.filter((d) => d.kind === "visa_masked");
  const fullDocs = vault.filter((d) => d.kind !== "visa_masked");
  const unlocked = ["documents_ready", "completed"].includes(request.status);
  const balanceClaims = claims.filter((c) => c.purpose === "balance");
  // Payment cap: never claim more than the balance still due,
  // counting balance payments already submitted and being checked.
  const balanceCheckingTotal = balanceClaims
    .filter((c) => c.status === "claimed")
    .reduce((sum, c) => sum + Number(c.amount_pkr || 0), 0);
  const balanceClaimCap = Math.max(0, balanceDue - balanceCheckingTotal);

  async function submitBalance(e: FormEvent) {
    e.preventDefault();
    if (busy || !paymentConfigured) return;
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Please enter the amount you paid.");
      return;
    }
    if (amount > balanceClaimCap) {
      setError(
        balanceClaimCap > 0
          ? `This is more than the balance still due. You can submit at most ${formatPKR(balanceClaimCap)} now.`
          : "Your balance is already fully submitted and being checked. Please wait for verification.",
      );
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { error: err } = await customerDb.rpc("submit_payment_claim", {
        p_request_id: request.id,
        p_amount_pkr: amount,
        p_method: form.method,
        p_sender_name: form.sender,
        p_transaction_ref: form.ref,
        p_transaction_date: form.date,
        p_purpose: "balance",
      });
      if (err) throw err;
      setNotice(
        "Balance payment submitted. We will verify it against our bank credit and confirm here. A screenshot is never needed.",
      );
      setForm({ ...form, amount: "", ref: "" });
      await load();
      onChanged();
    } catch (err) {
      setError(friendlyCustomerError(err, "Balance payment could not be submitted."));
    } finally {
      setBusy(false);
    }
  }

  async function downloadAll() {
    // Offline pack: open each document one by one for saving on the phone.
    for (const doc of fullDocs) {
      try {
        await openVault(doc);
      } catch {
        setError("One document could not be opened. Please tap it individually.");
      }
    }
  }

  const visaOpen = ["advance_paid", "visa_ready", "documents_ready", "completed"].includes(
    request.status,
  );
  const balanceOpen = ["visa_ready", "documents_ready", "completed"].includes(request.status);
  if (!visaOpen) {
    return (
      <section className="capp-card capp-form" aria-label="Visa, balance and documents">
        <span className="capp-eyebrow">
          {screen === "balance"
            ? "Step 6 of 7 · Balance"
            : screen === "ready"
              ? "Step 7 of 7 · Documents Ready"
              : "Step 5 of 7 · Visa"}
        </span>
        <h2 className="capp-h2">
          {screen === "balance"
            ? "Pay remaining balance"
            : screen === "ready"
              ? "All documents ready"
              : "Your visa"}
        </h2>
        <p className="capp-muted">
          This step opens after your advance is verified. Please complete the earlier steps first —
          nothing is due here yet.
        </p>
      </section>
    );
  }

  if (loading || loadError) {
    return (
      <section className="capp-card capp-form" aria-label="Visa, balance and documents">
        <h2 className="capp-h2">{loading ? "Loading your documents…" : "Could not load"}</h2>
        <p className="capp-muted">
          {loading
            ? "Please wait a moment."
            : "Your payment and document details could not be loaded. Nothing is due until this loads — please try again."}
        </p>
        {loadError ? (
          <button type="button" className="capp-btn-primary" onClick={() => void load()}>
            Try Again
          </button>
        ) : null}
      </section>
    );
  }

  return (
    <section className="capp-card capp-form" aria-label="Visa, balance and documents">
      {screen === "visa" || screen === "all" ? (
        <>
          <span className="capp-eyebrow">Step 5 of 7 · Visa</span>
          <h2 className="capp-h2">
            {masked.length || balanceOpen ? "Your visa is issued" : "Visa processing"}
          </h2>
          {request.status === "advance_paid" ? (
            <p className="capp-hint">
              Your advance is verified. Our team is processing your visa. When it is issued, a
              masked proof will appear here first — then you pay the remaining balance and receive
              all documents.
            </p>
          ) : null}
          {balanceOpen && !masked.length ? (
            <p className="capp-hint">
              Your visa is issued. The masked proof will appear here; your full visa opens in All
              Documents after the balance is verified.
            </p>
          ) : null}
        </>
      ) : null}

      {(screen === "visa" || screen === "all") && masked.length ? (
        <div className="capp-doc-traveller">
          <div className="capp-row-between">
            <strong>
              <ShieldCheck size={16} /> Visa issued — masked proof
            </strong>
            <span className="capp-chip capp-chip-green">Issued</span>
          </div>
          <p className="capp-note">
            <strong>Preview only — not valid for travel.</strong> Personal numbers are hidden in
            this proof. The Saudi Umrah visa is an eVisa, not a passport sticker. The full visa
            PDF opens in your documents after the balance is verified — carry it with your
            passport when you travel.
          </p>
          {travellers.map((t) => {
            const proof = masked.find((d) => d.traveller_id === t.id);
            return (
              <div className="capp-doc-row" key={`masked-${t.id}`}>
                <span>
                  <ShieldCheck size={16} /> {t.full_name.replace(/\S+/g, (w) => w.slice(0, 2) + "•••")} — masked visa preview
                </span>
                <span className={`capp-chip ${proof ? "capp-chip-green" : "capp-chip-gold"}`}>
                  {proof ? "Issued" : "Waiting"}
                </span>
              </div>
            );
          })}
          {masked.map((d) => (
            <div className="capp-doc-row" key={d.id}>
              <span>
                <FileText size={16} /> {d.file_name ?? VAULT_LABEL[d.kind]}
                {d.traveller_id
                  ? ` · ${travellers.find((t) => t.id === d.traveller_id)?.full_name ?? ""}`
                  : ""}
              </span>
              <button
                className="capp-btn-outline capp-btn-small"
                onClick={() => void openVault(d).catch(() => setError("Could not open the proof."))}
              >
                View proof
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {(screen === "visa" || screen === "all") && balanceOpen && onContinue ? (
        <button type="button" className="capp-btn-primary" onClick={onContinue}>
          {request.status === "visa_ready" ? "Pay Remaining Balance" : "See Balance"}
        </button>
      ) : null}

      {screen === "balance" || screen === "all" ? (
        <>
          <span className="capp-eyebrow">Step 6 of 7 · Balance</span>
          <h2 className="capp-h2">
            {unlocked ? "Balance paid — documents unlocked" : "Pay remaining balance"}
          </h2>
          {unlocked ? (
            <Alert kind="success">
              Payment complete. Your full visa and all travel documents are now open.
            </Alert>
          ) : null}
        </>
      ) : null}

      {screen === "balance" || screen === "all" ? (
        <div className="capp-totals">
          <div className="capp-row-between">
            <span>Total package</span>
            <strong>{formatPKR(quote.total_pkr)}</strong>
          </div>
          <div className="capp-row-between">
            <span>Verified paid</span>
            <strong>{formatPKR(paid)}</strong>
          </div>
          <div className="capp-row-between">
            <span>Balance remaining</span>
            <strong>
              {formatPKR(balanceDue)}
              {ziyaratChoice(request).selected ? (
                <span className="capp-sar"> + {formatSAR(ziyaratChoice(request).totalSar)}</span>
              ) : null}
            </strong>
          </div>
          {ziyaratChoice(request).selected ? (
            <div className="capp-row-between">
              <span>
                Ziyarat add-on ({formatSAR(ziyaratChoice(request).sarPerPerson)} x{" "}
                {request.travellers_count})
              </span>
              <strong className="capp-sar">+{formatSAR(ziyaratChoice(request).totalSar)}</strong>
            </div>
          ) : null}
        </div>
      ) : null}

      {(screen === "balance" || screen === "all") && request.status === "visa_ready" ? (
        <>
          <div className="capp-reference">
            <span>Write this reference in your payment narration</span>
            <strong>{request.reference}</strong>
            <button
              className="capp-btn-outline capp-btn-small"
              onClick={() => void navigator.clipboard?.writeText(request.reference)}
            >
              <Copy size={14} /> Copy
            </button>
          </div>
          {paymentConfigured ? (
            <p className="capp-note">
              Pay only to the company account: {account.bankName} {account.accountTitle}{" "}
              {account.accountNumber} {account.iban}
              {account.raastId ? ` · Raast ${account.raastId}` : ""}
            </p>
          ) : (
            <Alert kind="info">{PAYMENT_ACCOUNT_NOT_CONFIGURED_NOTE}</Alert>
          )}
          <p className="capp-note">
            <TriangleAlert size={14} /> Al-Bahr will never ask for your card number, password or
            OTP.
          </p>
          <form className="capp-form" onSubmit={submitBalance}>
            <fieldset className="capp-claim-fieldset" disabled={!paymentConfigured}>
              {!paymentConfigured ? (
                <p className="capp-hint">
                  This form opens once the official company account is configured above. No payment
                  should be made before then.
                </p>
              ) : null}
              <label className="capp-field">
                <span>Balance amount paid (Rs)</span>
                <input
                  className="capp-input"
                  type="number"
                  min={1}
                  max={balanceClaimCap || undefined}
                  inputMode="numeric"
                  required
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder={String(Math.round(balanceDue))}
                />
              </label>
              <div className="capp-grid2">
                <label className="capp-field">
                  <span>Method</span>
                  <select
                    className="capp-input"
                    value={form.method}
                    onChange={(e) => setForm({ ...form, method: e.target.value })}
                  >
                    <option value="bank">Bank Transfer</option>
                    <option value="raast">Raast</option>
                  </select>
                </label>
                <label className="capp-field">
                  <span>Payment date</span>
                  <input
                    className="capp-input"
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                  />
                </label>
              </div>
              <label className="capp-field">
                <span>Sender account name</span>
                <input
                  className="capp-input"
                  required
                  value={form.sender}
                  onChange={(e) => setForm({ ...form, sender: e.target.value })}
                />
              </label>
              <label className="capp-field">
                <span>Transaction reference</span>
                <input
                  className="capp-input"
                  required
                  value={form.ref}
                  onChange={(e) => setForm({ ...form, ref: e.target.value })}
                />
              </label>
              <button className="capp-btn-primary" disabled={busy || !paymentConfigured}>
                {busy ? "Submitting…" : "Submit Balance Payment"}
              </button>
            </fieldset>
          </form>
          {balanceClaims.map((c) => (
            <div className="capp-doc-row" key={c.id}>
              <span>
                {formatPKR(c.amount_pkr)} · {c.transaction_ref}
              </span>
              <span
                className={`capp-chip ${
                  c.status === "verified"
                    ? "capp-chip-green"
                    : c.status === "rejected"
                      ? "capp-chip-red"
                      : "capp-chip-gold"
                }`}
              >
                {c.status === "verified"
                  ? "Verified"
                  : c.status === "rejected"
                    ? "Not Matched"
                    : "Checking"}
              </span>
              {c.review_reason ? <p className="capp-doc-fix">{c.review_reason}</p> : null}
            </div>
          ))}
        </>
      ) : null}

      {(screen === "balance" || screen === "all") && unlocked && onContinue ? (
        <button type="button" className="capp-btn-primary" onClick={onContinue}>
          See All Documents
        </button>
      ) : null}

      {screen === "ready" && !unlocked ? (
        <>
          <span className="capp-eyebrow">Step 7 of 7 · Documents Ready</span>
          <h2 className="capp-h2">All documents ready</h2>
          <p className="capp-muted">
            Your full visa, ticket and vouchers open here after the balance is verified. The masked
            visa proof is on the Visa step until then.
          </p>
        </>
      ) : null}

      {(screen === "ready" || screen === "all") && unlocked ? (
        <>
          <span className="capp-eyebrow">Step 7 of 7 · Documents Ready</span>
          <h2 className="capp-h2">All documents ready</h2>
          <p className="capp-hint">
            Payment complete. Download your visa, ticket and vouchers, and save them on your phone
            for offline use during travel.
          </p>
          {fullDocs.length === 0 ? (
            <p className="capp-note">Our team is adding your documents here.</p>
          ) : (
            fullDocs.map((d) => (
              <div className="capp-doc-row" key={d.id}>
                <span>
                  {d.kind === "ticket" ? <Plane size={16} /> : <FileText size={16} />}{" "}
                  {VAULT_LABEL[d.kind]}
                  {d.traveller_id
                    ? ` · ${travellers.find((t) => t.id === d.traveller_id)?.full_name ?? ""}`
                    : ""}
                  {d.note ? ` — ${d.note}` : ""}
                </span>
                <button
                  className="capp-btn-outline capp-btn-small"
                  onClick={() =>
                    void openVault(d).catch(() => setError("Could not open this document."))
                  }
                >
                  <Download size={14} /> Open
                </button>
              </div>
            ))
          )}
          {fullDocs.length > 1 ? (
            <button className="capp-btn-primary" onClick={() => void downloadAll()}>
              <Download size={16} /> Download All Documents
            </button>
          ) : null}
        </>
      ) : null}

      {(screen === "ready" || screen === "all") && receipts.length ? (
        <div className="capp-doc-traveller">
          <strong>Receipts</strong>
          {receipts.map((r) => (
            <div className="capp-doc-row" key={r.ledger_id}>
              <span>
                {r.receipt_no} · {r.entry_type.replace(/_/g, " ")}
              </span>
              <strong>{formatPKR(r.amount_pkr)}</strong>
            </div>
          ))}
        </div>
      ) : null}

      {(screen === "visa" ? [] : refunds)
        .filter((f) => f.status === "approved")
        .map((f) => (
          <Alert key={f.id} kind="success">
            {`Refund approved: ${formatPKR(f.amount_pkr)} — ${f.reason}`}
          </Alert>
        ))}

      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
    </section>
  );
}

/* ---------------- Customer: trip guidance + reminders ------------------- */
export function TripGuidanceStep({ request }: { request: CustomerRequest }) {
  const [trip, setTrip] = useState<TripDetails | null>(null);
  useEffect(() => {
    void fetchTripDetails(request.id)
      .then(setTrip)
      .catch(() => undefined);
  }, [request.id]);

  if (!trip) return null;
  const hotel = (
    name: string | null,
    address: string | null,
    maps: string | null,
    label: string,
  ) =>
    name ? (
      <div className="capp-doc-row" key={label}>
        <span>
          <Hotel size={16} /> <strong>{label}:</strong> {name}
          {address ? ` — ${address}` : ""}
        </span>
        {maps ? (
          <a
            className="capp-btn-outline capp-btn-small"
            href={maps}
            target="_blank"
            rel="noreferrer"
          >
            <MapPin size={14} /> Location
          </a>
        ) : null}
      </div>
    ) : null;

  return (
    <section className="capp-card" aria-label="Trip guidance">
      <span className="capp-eyebrow">Your Trip</span>
      <h3 className="capp-h3">Hotel, driver and program</h3>
      {trip ? (
        <>
          {hotel(
            trip.hotel_makkah,
            trip.hotel_makkah_address,
            trip.hotel_makkah_maps_url,
            "Makkah hotel",
          )}
          {hotel(
            trip.hotel_madinah,
            trip.hotel_madinah_address,
            trip.hotel_madinah_maps_url,
            "Madinah hotel",
          )}
          {trip.driver_name ? (
            <div className="capp-doc-row">
              <span>
                <Car size={16} /> <strong>Driver:</strong> {trip.driver_name}
                {trip.driver_vehicle ? ` · ${trip.driver_vehicle}` : ""}
              </span>
              {trip.driver_phone ? (
                <a className="capp-btn-outline capp-btn-small" href={`tel:${trip.driver_phone}`}>
                  Call {trip.driver_phone}
                </a>
              ) : null}
            </div>
          ) : null}
          {trip.flight_info ? (
            <p className="capp-note">
              <Plane size={14} /> {trip.flight_info}
            </p>
          ) : null}
          {trip.daily_program ? (
            <div className="capp-doc-traveller">
              <strong>Daily program</strong>
              {trip.daily_program.split("\n").map((line, i) => (
                <p className="capp-note" key={i}>
                  {line}
                </p>
              ))}
            </div>
          ) : null}
          {trip.emergency_note ? (
            <Alert kind="info">{`In case of any problem: ${trip.emergency_note}`}</Alert>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

/** ISO timestamp -> value for <input type="datetime-local"> (local time). */
function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/* ---------------- Admin: vault, trip, reminders, refunds ---------------- */
export function AdminTripDesk({
  request,
  travellers,
  onChanged,
}: {
  request: CustomerRequest;
  travellers: RequestTraveller[];
  onChanged: () => void;
}) {
  const [vault, setVault] = useState<VaultDocument[]>([]);
  const [trip, setTrip] = useState<Record<string, string>>({});
  const [reminders, setReminders] = useState<CustomerReminder[]>([]);
  const [refunds, setRefunds] = useState<CustomerRefund[]>([]);
  const [kind, setKind] = useState<VaultKind>("visa_masked");
  const [travellerId, setTravellerId] = useState("");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [reminder, setReminder] = useState({ title: "", body: "", at: "" });
  const [refund, setRefund] = useState({ amount: "", reason: "", fault: "Al-Bahr fault" });
  const [currentAdminId, setCurrentAdminId] = useState<string | null>(null);
  useEffect(() => {
    void customerDb.auth.getUser().then(({ data }) => setCurrentAdminId(data.user?.id ?? null));
  }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [v, t, r, f] = await Promise.all([
      fetchVaultDocuments(request.id),
      fetchTripDetails(request.id),
      fetchReminders(request.id),
      fetchRefunds(request.id),
    ]).catch(() => [[], null, [], []] as const);
    setVault(v as VaultDocument[]);
    if (t) {
      const row = t as TripDetails;
      setTrip({
        hotel_makkah: row.hotel_makkah ?? "",
        hotel_makkah_address: row.hotel_makkah_address ?? "",
        hotel_makkah_maps_url: row.hotel_makkah_maps_url ?? "",
        hotel_madinah: row.hotel_madinah ?? "",
        hotel_madinah_address: row.hotel_madinah_address ?? "",
        hotel_madinah_maps_url: row.hotel_madinah_maps_url ?? "",
        driver_name: row.driver_name ?? "",
        driver_phone: row.driver_phone ?? "",
        driver_vehicle: row.driver_vehicle ?? "",
        flight_info: row.flight_info ?? "",
        daily_program: row.daily_program ?? "",
        emergency_note: row.emergency_note ?? "",
        flight_departure_at: toLocalInput(row.flight_departure_at),
        flight_return_at: toLocalInput(row.flight_return_at),
        leave_home_at: toLocalInput(row.leave_home_at),
        return_leave_hotel_at: toLocalInput(row.return_leave_hotel_at),
        flight_number: row.flight_number ?? "",
        route_from: row.route_from ?? "",
        route_to: row.route_to ?? "",
        airport_name: row.airport_name ?? "",
        terminal: row.terminal ?? "",
        baggage_info: row.baggage_info ?? "",
        flight_day_preview: row.flight_day_preview ? "true" : "",
      });
    }
    setReminders(r as CustomerReminder[]);
    setRefunds(f as CustomerRefund[]);
  }, [request.id]);
  useEffect(() => {
    void load();
  }, [load]);

  async function run(fn: () => Promise<void>, ok: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
      setNotice(ok);
      await load();
      onChanged();
    } catch (e) {
      setError(friendlyCustomerError(e, "Action failed. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  async function uploadVault() {
    if (!file) {
      setError("Choose a file first.");
      return;
    }
    await run(
      async () => {
        if (file.size > VAULT_MAX_BYTES) throw new Error("File is too large. Maximum 10 MB.");
        const mime = await validateDocumentFile(file);
        const ext = mime === "application/pdf" ? "pdf" : mime.split("/")[1].replace("jpeg", "jpg");
        const path = `${request.customer_id}/${request.id}/${kind}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await customerDb.storage
          .from(VAULT_BUCKET)
          .upload(path, file, { contentType: mime, upsert: false });
        if (upErr) throw upErr;
        const { error: err } = await customerDb.rpc("admin_register_vault_document", {
          p_request_id: request.id,
          p_traveller_id: travellerId || null,
          p_kind: kind,
          p_storage_path: path,
          p_file_name: file.name,
          p_mime_type: mime,
          p_size_bytes: file.size,
          p_note: note || null,
        });
        if (err) {
          void customerDb.storage.from(VAULT_BUCKET).remove([path]);
          throw err;
        }
        setFile(null);
        setNote("");
        if (inputRef.current) inputRef.current.value = "";
      },
      kind === "visa_masked"
        ? "Masked visa proof shown to customer. Balance is now open."
        : "Document added to the customer vault.",
    );
  }

  const tripField = (key: string, label: string, area = false, type = "text") => (
    <label className="capp-field" key={key}>
      <span>{label}</span>
      {area ? (
        <textarea
          className="capp-input"
          rows={4}
          value={trip[key] ?? ""}
          onChange={(e) => setTrip({ ...trip, [key]: e.target.value })}
        />
      ) : (
        <input
          className="capp-input"
          type={type}
          value={trip[key] ?? ""}
          onChange={(e) => setTrip({ ...trip, [key]: e.target.value })}
        />
      )}
    </label>
  );

  return (
    <div className="capp-doc-traveller">
      <h3 className="capp-h2">Visa, documents vault &amp; trip desk</h3>
      <p className="capp-note">
        Order: advance verified → upload <strong>masked</strong> visa proof (balance opens) →
        balance verified in Payments desk → full documents unlock for the customer automatically.
      </p>

      <div className="capp-grid2">
        <label className="capp-field">
          <span>Document type</span>
          <select
            className="capp-input"
            value={kind}
            onChange={(e) => setKind(e.target.value as VaultKind)}
          >
            {(Object.keys(VAULT_LABEL) as VaultKind[]).map((k) => (
              <option key={k} value={k}>
                {VAULT_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="capp-field">
          <span>Traveller (optional)</span>
          <select
            className="capp-input"
            value={travellerId}
            onChange={(e) => setTravellerId(e.target.value)}
          >
            <option value="">Whole booking</option>
            {travellers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="capp-field">
        <span>Note for customer (optional)</span>
        <input className="capp-input" value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className="capp-doc-actions">
        <input
          ref={inputRef}
          type="file"
          accept={DOCUMENT_ACCEPT}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <button
          className="capp-btn-primary"
          disabled={busy || !file}
          onClick={() => void uploadVault()}
        >
          <Upload size={16} /> Upload to Vault
        </button>
      </div>
      {vault.map((d) => (
        <div className="capp-doc-row" key={d.id}>
          <span>
            {VAULT_LABEL[d.kind]} · {d.file_name ?? ""}
            {d.traveller_id
              ? ` · ${travellers.find((t) => t.id === d.traveller_id)?.full_name ?? ""}`
              : ""}
          </span>
          <button
            className="capp-btn-outline capp-btn-small"
            onClick={() => void openVault(d).catch(() => setError("Could not open document."))}
          >
            View
          </button>
        </div>
      ))}

      <h3 className="capp-h3">Hotel, driver &amp; program</h3>
      <div className="capp-grid2">
        {tripField("hotel_makkah", "Makkah hotel")}
        {tripField("hotel_makkah_address", "Makkah hotel address")}
        {tripField("hotel_makkah_maps_url", "Makkah maps link")}
        {tripField("hotel_madinah", "Madinah hotel")}
        {tripField("hotel_madinah_address", "Madinah hotel address")}
        {tripField("hotel_madinah_maps_url", "Madinah maps link")}
        {tripField("driver_name", "Driver name")}
        {tripField("driver_phone", "Driver phone")}
        {tripField("driver_vehicle", "Driver vehicle")}
      </div>
      {tripField("flight_info", "Flight information", true)}
      {tripField("daily_program", "Daily program (one day per line)", true)}
      {tripField("emergency_note", "If any problem (guidance for customer)", true)}
      <h3 className="capp-h3">Flight Day Mode</h3>
      <p className="capp-note">
        Opens for the customer on the flight day and stays open until return. Tick preview to open
        it early for this customer.
      </p>
      <div className="capp-grid2">
        {tripField("flight_number", "Flight number (e.g. PK-759)")}
        {tripField("route_from", "Route from (e.g. Lahore)")}
        {tripField("route_to", "Route to (e.g. Jeddah)")}
        {tripField("airport_name", "Airport")}
        {tripField("terminal", "Terminal / counter")}
        {tripField("baggage_info", "Baggage (e.g. 30KG + 7KG hand)")}
        {tripField("flight_departure_at", "Flight departure", false, "datetime-local")}
        {tripField("leave_home_at", "Leave home by", false, "datetime-local")}
        {tripField("flight_return_at", "Return flight departure", false, "datetime-local")}
        {tripField("return_leave_hotel_at", "Return: leave hotel by", false, "datetime-local")}
      </div>
      <label className="capp-check">
        <input
          type="checkbox"
          checked={trip.flight_day_preview === "true"}
          onChange={(e) => setTrip({ ...trip, flight_day_preview: e.target.checked ? "true" : "" })}
        />
        <span>Open Flight Day Mode early for this customer (preview)</span>
      </label>
      <button
        className="capp-btn-primary"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const iso = (v?: string) => (v ? new Date(v).toISOString() : "");
            const { error: err } = await customerDb.rpc("admin_set_trip_details", {
              p_request_id: request.id,
              p_details: {
                ...trip,
                flight_departure_at: iso(trip.flight_departure_at),
                flight_return_at: iso(trip.flight_return_at),
                leave_home_at: iso(trip.leave_home_at),
                return_leave_hotel_at: iso(trip.return_leave_hotel_at),
                flight_day_preview: trip.flight_day_preview === "true",
              },
            });
            if (err) throw err;
          }, "Trip details saved. Reminders were scheduled from the travel date.")
        }
      >
        <Check size={16} /> Save Trip Details
      </button>

      <h3 className="capp-h3">Reminders</h3>
      {reminders.map((r) => (
        <div className="capp-doc-row" key={r.id}>
          <span>
            {r.title} · {new Date(r.remind_at).toLocaleString("en-PK")}
          </span>
          <span
            className={`capp-chip ${r.status === "scheduled" ? "capp-chip-gold" : "capp-chip-red"}`}
          >
            {r.status}
          </span>
          {r.status === "scheduled" ? (
            <button
              className="capp-btn-outline capp-btn-small"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  const { error: err } = await customerDb.rpc("admin_cancel_reminder", {
                    p_reminder_id: r.id,
                  });
                  if (err) throw err;
                }, "Reminder cancelled.")
              }
            >
              Cancel
            </button>
          ) : null}
        </div>
      ))}
      <div className="capp-grid2">
        <label className="capp-field">
          <span>Reminder title</span>
          <input
            className="capp-input"
            value={reminder.title}
            onChange={(e) => setReminder({ ...reminder, title: e.target.value })}
          />
        </label>
        <label className="capp-field">
          <span>When</span>
          <input
            className="capp-input"
            type="datetime-local"
            value={reminder.at}
            onChange={(e) => setReminder({ ...reminder, at: e.target.value })}
          />
        </label>
      </div>
      <label className="capp-field">
        <span>Reminder message</span>
        <input
          className="capp-input"
          value={reminder.body}
          onChange={(e) => setReminder({ ...reminder, body: e.target.value })}
        />
      </label>
      <button
        className="capp-btn-outline"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const { error: err } = await customerDb.rpc("admin_create_reminder", {
              p_request_id: request.id,
              p_title: reminder.title,
              p_body: reminder.body || null,
              p_remind_at: new Date(reminder.at).toISOString(),
            });
            if (err) throw err;
            setReminder({ title: "", body: "", at: "" });
          }, "Reminder added.")
        }
      >
        <Bell size={16} /> Add Reminder
      </button>

      <h3 className="capp-h3">Refunds — fault side + dual approval</h3>
      <p className="capp-note">
        Refunds only where Al-Bahr is at fault. One admin proposes; a different approved admin must
        decide — no single person can approve a refund alone. Approval writes an append-only ledger
        entry and receipt — it cannot be edited or deleted.
      </p>
      {refunds.map((f) => (
        <div className="capp-doc-row" key={f.id}>
          <span>
            {formatPKR(f.amount_pkr)} — {f.reason}
          </span>
          <span
            className={`capp-chip ${
              f.status === "approved"
                ? "capp-chip-green"
                : f.status === "rejected"
                  ? "capp-chip-red"
                  : "capp-chip-gold"
            }`}
          >
            {f.status}
          </span>
          {f.status === "proposed" ? (
            <>
              {f.proposed_by && f.proposed_by === currentAdminId ? (
                <small className="capp-doc-hint">
                  You proposed this refund — dual approval means a different admin must decide it.
                </small>
              ) : null}
              <button
                className="capp-btn-primary capp-btn-small"
                disabled={busy || (!!f.proposed_by && f.proposed_by === currentAdminId)}
                onClick={() =>
                  void run(async () => {
                    const { error: err } = await customerDb.rpc("admin_decide_refund", {
                      p_refund_id: f.id,
                      p_approve: true,
                    });
                    if (err) throw err;
                  }, "Refund approved and recorded in the ledger.")
                }
              >
                Approve Refund
              </button>
              <button
                className="capp-btn-outline capp-btn-small"
                disabled={busy || (!!f.proposed_by && f.proposed_by === currentAdminId)}
                onClick={() =>
                  void run(async () => {
                    const { error: err } = await customerDb.rpc("admin_decide_refund", {
                      p_refund_id: f.id,
                      p_approve: false,
                    });
                    if (err) throw err;
                  }, "Refund rejected.")
                }
              >
                Reject
              </button>
            </>
          ) : null}
        </div>
      ))}
      <div className="capp-grid2">
        <label className="capp-field">
          <span>Fault side</span>
          <select
            className="capp-input"
            value={refund.fault}
            onChange={(e) => setRefund({ ...refund, fault: e.target.value })}
          >
            <option>Al-Bahr fault</option>
            <option>Customer side</option>
            <option>Supplier side</option>
            <option>Visa refusal</option>
          </select>
        </label>
        <label className="capp-field">
          <span>Refund amount (Rs)</span>
          <input
            className="capp-input"
            inputMode="numeric"
            value={refund.amount}
            onChange={(e) => setRefund({ ...refund, amount: e.target.value })}
          />
        </label>
        <label className="capp-field">
          <span>Reason</span>
          <input
            className="capp-input"
            value={refund.reason}
            onChange={(e) => setRefund({ ...refund, reason: e.target.value })}
          />
        </label>
      </div>
      <button
        className="capp-btn-outline"
        disabled={busy}
        onClick={() =>
          void run(async () => {
            const { error: err } = await customerDb.rpc("admin_propose_refund", {
              p_request_id: request.id,
              p_amount_pkr: Number(refund.amount),
              p_reason: `[Fault: ${refund.fault}] ${refund.reason.trim()}`,
            });
            if (err) throw err;
            setRefund({ amount: "", reason: "", fault: "Al-Bahr fault" });
          }, "Refund proposed. A different approved admin must decide it (dual approval).")
        }
      >
        Propose Refund
      </button>

      {request.status === "documents_ready" ? (
        <button
          className="capp-btn-primary"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              const { error: err } = await customerDb.rpc("admin_complete_request", {
                p_request_id: request.id,
              });
              if (err) throw err;
            }, "Request marked completed.")
          }
        >
          <Check size={16} /> Mark Trip Completed
        </button>
      ) : null}

      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
    </div>
  );
}
