// Customer app Slice 2 steps shown after quote acceptance:
// Documents (per-traveller checklist + upload) and Advance Payment
// (reference, manual bank/Raast claim, hold state, receipt).
// Design lock: one gold primary button per step, status chips
// green = done, gold = waiting/checking, red = fix needed.
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  Download,
  FileText,
  Printer,
  ShieldCheck,
  TriangleAlert,
  Upload,
} from "lucide-react";
import {
  customerDb,
  DOC_LABEL,
  DOC_HINT,
  DOCUMENT_ACCEPT,
  PAYMENT_ACCOUNT,
  PAYMENT_ACCOUNT_NOT_CONFIGURED_NOTE,
  docTypesFor,
  documentsVerifiedCount,
  formatPKR,
  friendlyCustomerError,
  fetchDocuments,
  fetchPaymentClaims,
  fetchLedger,
  fetchReceipts,
  signedDocumentUrl,
  uploadDocument,
  validateDocumentFile,
  verifiedTotal,
  type CustomerDocument,
  type CustomerQuote,
  type CustomerReceipt,
  type CustomerRequest,
  type DocType,
  type LedgerEntry,
  type PaymentClaim,
  type RequestTraveller,
} from "@/lib/customer";
import { paymentAccountConfigured, useAppSettings } from "@/lib/app-settings";

function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: string }) {
  return (
    <p className={`capp-alert capp-alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

function docChip(doc: CustomerDocument | undefined) {
  if (!doc || doc.status === "pending")
    return <span className="capp-chip capp-chip-gold">Not Uploaded</span>;
  if (doc.status === "uploaded") return <span className="capp-chip capp-chip-gold">Checking</span>;
  if (doc.status === "verified") return <span className="capp-chip capp-chip-green">Verified</span>;
  return <span className="capp-chip capp-chip-red">Fix Needed</span>;
}

/* ---------------- Documents step --------------------------------------- */
function DocumentRow({
  request,
  traveller,
  docType,
  doc,
  userId,
  onUploaded,
}: {
  request: CustomerRequest;
  traveller: RequestTraveller;
  docType: DocType;
  doc: CustomerDocument | undefined;
  userId: string;
  onUploaded: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  async function pick(picked: File | undefined) {
    setError(null);
    setFile(null);
    setPreview(null);
    if (!picked) return;
    try {
      const mime = await validateDocumentFile(picked);
      setFile(picked);
      if (mime.startsWith("image/")) setPreview(URL.createObjectURL(picked));
    } catch (e) {
      setError(e instanceof Error ? e.message : "This file cannot be uploaded.");
    }
  }

  async function upload() {
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    try {
      await uploadDocument({
        userId,
        requestId: request.id,
        travellerId: traveller.id,
        docType,
        file,
        previousPath: doc?.storage_path ?? null,
      });
      setFile(null);
      setPreview(null);
      onUploaded();
    } catch (e) {
      setError(friendlyCustomerError(e, "Upload failed. Please check your internet and retry."));
    }
    setBusy(false);
  }

  async function view() {
    if (!doc?.storage_path) return;
    try {
      window.open(await signedDocumentUrl(doc.storage_path), "_blank", "noopener");
    } catch {
      setError("Document could not be opened. Please try again.");
    }
  }

  const needsFix = doc?.status === "needs_fix";
  return (
    <div className={`capp-doc-row${needsFix ? " capp-doc-fix" : ""}`}>
      <div className="capp-row-between">
        <div>
          <strong>{DOC_LABEL[docType]}</strong>
          <small className="capp-doc-hint">{DOC_HINT[docType]}</small>
        </div>
        {docChip(doc)}
      </div>
      {needsFix && doc.review_reason ? (
        <p className="capp-alert capp-alert-error">
          Please fix this one thing: {doc.review_reason}
        </p>
      ) : null}
      {doc?.storage_path && !file ? (
        <p className="capp-note">
          {doc.file_name ?? "Uploaded file"}{" "}
          <button type="button" className="capp-text-btn" onClick={() => void view()}>
            View
          </button>
        </p>
      ) : null}
      {preview ? <img className="capp-doc-preview" src={preview} alt="Document preview" /> : null}
      {file && !preview ? (
        <p className="capp-note">
          <FileText size={16} /> {file.name} — ready to upload
        </p>
      ) : null}
      {error ? <Alert kind="error">{error}</Alert> : null}
      <input
        ref={inputRef}
        type="file"
        accept={DOCUMENT_ACCEPT}
        hidden
        aria-label={`Choose ${DOC_LABEL[docType]} for ${traveller.full_name}`}
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      {file ? (
        <div className="capp-doc-actions">
          <button
            type="button"
            className="capp-btn-primary capp-btn-small"
            disabled={busy}
            onClick={() => void upload()}
          >
            {busy ? "Uploading…" : `Upload ${DOC_LABEL[docType]}`}
          </button>
          <button
            type="button"
            className="capp-btn-ghost"
            disabled={busy}
            onClick={() => {
              setFile(null);
              setPreview(null);
            }}
          >
            Choose another
          </button>
        </div>
      ) : doc?.status !== "verified" ? (
        <button
          type="button"
          className="capp-btn-outline capp-btn-small"
          onClick={() => inputRef.current?.click()}
        >
          <Upload size={16} /> {needsFix ? "Upload Again" : doc ? "Replace" : "Choose Photo / PDF"}
        </button>
      ) : (
        <p className="capp-hint">
          <Check size={14} /> Verified by Al-Bahr team.
        </p>
      )}
    </div>
  );
}

export function DocumentsStep({
  request,
  travellers,
  userId,
  onChanged,
  onContinue,
}: {
  request: CustomerRequest;
  travellers: RequestTraveller[];
  userId: string;
  onChanged: () => void;
  onContinue?: () => void;
}) {
  const [docs, setDocs] = useState<CustomerDocument[]>([]);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      setDocs(await fetchDocuments(request.id));
    } catch (e) {
      setError(friendlyCustomerError(e, "Documents could not be loaded."));
    }
  }, [request.id]);
  useEffect(() => {
    void load();
  }, [load]);

  const required = travellers.flatMap((t) =>
    docTypesFor(request.service_type, t.relation).map((d) => ({ t, d })),
  );
  const done = required.filter(({ t, d }) =>
    docs.some(
      (x) =>
        x.traveller_id === t.id &&
        x.doc_type === d &&
        x.status !== "needs_fix" &&
        x.status !== "pending",
    ),
  ).length;
  const fixCount = docs.filter((d) => d.status === "needs_fix").length;

  return (
    <section className="capp-card capp-form" aria-label="Documents">
      <div className="capp-row-between">
        <div>
          <span className="capp-eyebrow">Step 3 of 7 · Documents</span>
          <h2 className="capp-h2">Upload your documents</h2>
        </div>
        <span className="capp-chip capp-chip-gold">
          {done} of {required.length} sent
        </span>
      </div>
      <p className="capp-muted">
        Upload a clear photo or PDF for every traveller. Maximum file size is 5 MB.
      </p>
      {fixCount > 0 ? (
        <Alert kind="error">
          {fixCount === 1
            ? "Only 1 document needs a fix. Please upload it again below."
            : `${fixCount} documents need a fix. Please upload them again below.`}
        </Alert>
      ) : done === required.length && required.length > 0 ? (
        <Alert kind="success">
          All documents sent. Our team is checking them — verified documents turn green here.
        </Alert>
      ) : null}
      {error ? <Alert kind="error">{error}</Alert> : null}
      {travellers.map((t) => (
        <div key={t.id} className="capp-doc-traveller">
          <h3>
            {t.full_name} <small>· {t.relation}</small>
          </h3>
          {docTypesFor(request.service_type, t.relation).map((d) => (
            <DocumentRow
              key={d}
              request={request}
              traveller={t}
              docType={d}
              doc={docs.find((x) => x.traveller_id === t.id && x.doc_type === d)}
              userId={userId}
              onUploaded={() => {
                void load();
                onChanged();
              }}
            />
          ))}
        </div>
      ))}
      <p className="capp-hint">
        <ShieldCheck size={14} /> Your documents are private. Only you and the Al-Bahr team can open
        them, and scans are deleted 30 days after your return or case closure.
      </p>
      {onContinue ? (
        documentsVerifiedCount(request.service_type, travellers, docs).allVerified ? (
          <button type="button" className="capp-btn-primary" onClick={onContinue}>
            Documents Verified — Continue to Advance
          </button>
        ) : (
          <p className="capp-hint">
            <ShieldCheck size={14} /> Advance payment opens only after our team verifies every
            document above. No payment is due yet.
          </p>
        )
      ) : null}
    </section>
  );
}

/* ---------------- Advance payment step --------------------------------- */
function holdText(holdUntil: string): string {
  const ms = new Date(holdUntil).getTime() - Date.now();
  if (ms <= 0) return "Your 48-hour hold time has ended. Please contact Al-Bahr team in the app.";
  const hours = Math.floor(ms / 3_600_000);
  const days = Math.floor(hours / 24);
  const when = new Date(holdUntil).toLocaleString("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return `Your booking is held until ${when} (${days > 0 ? `${days} day${days > 1 ? "s" : ""} ` : ""}${hours % 24} hours left). Please pay the remaining advance before this time.`;
}

function receiptText(r: CustomerReceipt, customerName?: string): string {
  return [
    "AL-BAHR HORIZON TRAVELS & CONSULTANTS",
    "Payment Receipt",
    "--------------------------------",
    `Receipt No: ${r.receipt_no}`,
    `Request Reference: ${r.reference}`,
    customerName ? `Customer: ${customerName}` : null,
    `Type: ${r.entry_type === "advance_verified" ? "Advance" : r.entry_type}`,
    `Amount Received: ${formatPKR(r.amount_pkr)}`,
    r.method ? `Method: ${r.method === "bank" ? "Bank Transfer" : "Raast"}` : null,
    r.sender_name ? `Sender: ${r.sender_name}` : null,
    r.transaction_ref ? `Transaction Ref: ${r.transaction_ref}` : null,
    `Issued: ${new Date(r.issued_at).toLocaleString("en-GB")}`,
    "--------------------------------",
    "Thank you for choosing Al-Bahr Horizon Travels.",
  ]
    .filter(Boolean)
    .join("\n");
}

export function AdvanceStep({
  request,
  quote,
  travellers = [],
  onChanged,
  onContinue,
}: {
  request: CustomerRequest;
  quote: CustomerQuote;
  travellers?: RequestTraveller[];
  onChanged: () => void;
  onContinue?: () => void;
}) {
  const settings = useAppSettings();
  // Official account: published app_settings payment_* rows when set,
  // otherwise the (currently empty) PAYMENT_ACCOUNT constant. While
  // neither is configured the claim form below stays disabled.
  const account = paymentAccountConfigured(settings.paymentAccount)
    ? settings.paymentAccount
    : PAYMENT_ACCOUNT;
  const paymentConfigured = paymentAccountConfigured(account);
  const [claims, setClaims] = useState<PaymentClaim[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [receipts, setReceipts] = useState<CustomerReceipt[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    amount: "",
    method: "bank" as "bank" | "raast",
    sender: "",
    txnRef: "",
    txnDate: new Date().toISOString().slice(0, 10),
  });

  const load = useCallback(async () => {
    try {
      const [c, l, r] = await Promise.all([
        fetchPaymentClaims(request.id),
        fetchLedger(request.id),
        fetchReceipts(request.id),
      ]);
      setClaims(c);
      setLedger(l);
      setReceipts(r);
    } catch (e) {
      setError(friendlyCustomerError(e, "Payment details could not be loaded."));
    }
  }, [request.id]);
  useEffect(() => {
    void load();
  }, [load]);

  const advance = Number(quote.advance_pkr);
  const verified = verifiedTotal(ledger);
  const remaining = Math.max(0, advance - verified);
  const paid = verified >= advance;
  const checking = claims.filter((c) => c.status === "claimed");
  // Payment cap: never claim more than the advance still due,
  // counting payments already submitted and being checked.
  const checkingTotal = checking
    .filter((c) => c.purpose !== "balance")
    .reduce((sum, c) => sum + Number(c.amount_pkr || 0), 0);
  const claimCap = Math.max(0, remaining - checkingTotal);
  // QA gate: advance opens only after all documents are verified
  // (customers who already paid keep their paid screen).
  const [docs, setDocs] = useState<CustomerDocument[] | null>(null);
  useEffect(() => {
    let mounted = true;
    fetchDocuments(request.id)
      .then((d) => {
        if (mounted) setDocs(d);
      })
      .catch(() => {
        if (mounted) setDocs([]);
      });
    return () => {
      mounted = false;
    };
  }, [request.id]);
  const docGate =
    travellers.length > 0 && docs
      ? documentsVerifiedCount(request.service_type, travellers, docs)
      : null;
  const advanceLocked = !paid && !(docGate?.allVerified ?? false);

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(request.reference);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(`Please write this reference in your payment: ${request.reference}`);
    }
  }

  async function submitClaim(e: FormEvent) {
    e.preventDefault();
    if (!paymentConfigured) return;
    const amount = Number(form.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError("Please enter the amount you paid.");
      return;
    }
    if (amount > claimCap) {
      setError(
        claimCap > 0
          ? `This is more than the advance still due. You can submit at most ${formatPKR(claimCap)} now.`
          : "Your advance is already fully submitted and being checked. Please wait for verification.",
      );
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: err } = await customerDb.rpc("submit_payment_claim", {
      p_request_id: request.id,
      p_amount_pkr: amount,
      p_method: form.method,
      p_sender_name: form.sender.trim(),
      p_transaction_ref: form.txnRef.trim(),
      p_transaction_date: form.txnDate,
    });
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "Payment details could not be sent. Please try again."));
      return;
    }
    setNotice(
      "Payment details received. We will verify the amount in our bank account and update this page. A screenshot is not needed.",
    );
    setForm((p) => ({ ...p, amount: "", txnRef: "" }));
    void load();
    onChanged();
  }

  function downloadReceipt(r: CustomerReceipt) {
    const blob = new Blob([receiptText(r)], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${r.receipt_no}-receipt.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (advanceLocked) {
    return (
      <section className="capp-card capp-form" aria-label="Advance payment">
        <span className="capp-eyebrow">Step 4 of 7 · Advance</span>
        <h2 className="capp-h2">Advance opens after document verification</h2>
        <p className="capp-muted">
          For your safety, we do not take the advance until our team verifies every document.
          {docGate ? `Verified so far: ${docGate.verified} of ${docGate.required}.` : "Checking your documents…"} Please complete the
          Documents step — the payment form opens here automatically after verification.
        </p>
        <p className="capp-hint">
          <ShieldCheck size={14} /> No payment is due yet. Never pay any personal number.
        </p>
      </section>
    );
  }

  return (
    <section className="capp-card capp-form" aria-label="Advance payment">
      <div className="capp-row-between">
        <div>
          <span className="capp-eyebrow">Step 4 of 7 · Advance</span>
          <h2 className="capp-h2">Pay advance to confirm</h2>
        </div>
        {paid ? (
          <span className="capp-chip capp-chip-green">Advance Paid</span>
        ) : verified > 0 ? (
          <span className="capp-chip capp-chip-gold">Partially Paid</span>
        ) : checking.length ? (
          <span className="capp-chip capp-chip-gold">Checking Payment</span>
        ) : (
          <span className="capp-chip capp-chip-gold">Advance Due</span>
        )}
      </div>

      <div className="capp-totals">
        <p>
          <span>
            Advance (
            {formatPKR(
              request.travellers_count > 0
                ? Math.round(advance / request.travellers_count)
                : advance,
            )}{" "}
            x {request.travellers_count} traveller
            {request.travellers_count > 1 ? "s" : ""})
          </span>
          <strong>{formatPKR(advance)}</strong>
        </p>
        <p>
          <span>Verified received</span>
          <strong>{formatPKR(verified)}</strong>
        </p>
        {!paid ? (
          <p>
            <span>Remaining advance</span>
            <strong>{formatPKR(remaining)}</strong>
          </p>
        ) : null}
        <p>
          <span>Balance after visa is shown</span>
          <strong>{formatPKR(quote.balance_pkr)}</strong>
        </p>
      </div>

      {paid ? (
        <Alert kind="success">
          Advance received and verified. Your booking is confirmed from our side. Next, we process
          your visa and show it here before the balance is due.
        </Alert>
      ) : null}
      {!paid && verified > 0 && request.advance_hold_until ? (
        <Alert kind="info">{holdText(request.advance_hold_until)}</Alert>
      ) : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
      {error ? <Alert kind="error">{error}</Alert> : null}

      {!paid ? (
        <>
          <div className="capp-reference">
            <span>Write this reference in your payment narration</span>
            <strong>{request.reference}</strong>
            <button
              type="button"
              className="capp-btn-outline capp-btn-small"
              onClick={() => void copyReference()}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? "Copied" : "Copy Reference"}
            </button>
          </div>

          {paymentConfigured ? (
            <div className="capp-totals">
              {account.bankName ? (
                <p>
                  <span>Bank</span>
                  <strong>{account.bankName}</strong>
                </p>
              ) : null}
              {account.accountTitle ? (
                <p>
                  <span>Account title</span>
                  <strong>{account.accountTitle}</strong>
                </p>
              ) : null}
              {account.accountNumber ? (
                <p>
                  <span>Account number</span>
                  <strong>{account.accountNumber}</strong>
                </p>
              ) : null}
              {account.iban ? (
                <p>
                  <span>IBAN</span>
                  <strong>{account.iban}</strong>
                </p>
              ) : null}
              {account.raastId ? (
                <p>
                  <span>Raast ID</span>
                  <strong>{account.raastId}</strong>
                </p>
              ) : null}
            </div>
          ) : (
            <Alert kind="info">{PAYMENT_ACCOUNT_NOT_CONFIGURED_NOTE}</Alert>
          )}
          <p className="capp-alert capp-alert-error">
            <TriangleAlert size={16} /> Fraud warning: pay only into the Al-Bahr company account
            shown by our team. We never ask for payment to a personal account, and we never ask for
            your bank password or OTP.
          </p>

          <form className="capp-form" onSubmit={submitClaim}>
            <fieldset className="capp-claim-fieldset" disabled={!paymentConfigured}>
              <h3 className="capp-h3">I have paid — submit details</h3>
              {!paymentConfigured ? (
                <p className="capp-hint">
                  This form opens once the official company account is configured above. No payment
                  should be made before then.
                </p>
              ) : null}
              <div className="capp-grid2">
                <label className="capp-field">
                  <span>Amount paid (Rs)</span>
                  <input
                    className="capp-input"
                    type="number"
                    min={1}
                    max={claimCap || undefined}
                    required
                    inputMode="numeric"
                    value={form.amount}
                    onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                    placeholder={String(remaining || advance)}
                  />
                </label>
                <label className="capp-field">
                  <span>Payment method</span>
                  <select
                    className="capp-input"
                    value={form.method}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, method: e.target.value as "bank" | "raast" }))
                    }
                  >
                    <option value="bank">Bank Transfer</option>
                    <option value="raast">Raast</option>
                  </select>
                </label>
              </div>
              <label className="capp-field">
                <span>Sender account name</span>
                <input
                  className="capp-input"
                  required
                  maxLength={200}
                  value={form.sender}
                  onChange={(e) => setForm((p) => ({ ...p, sender: e.target.value }))}
                  placeholder="Name on the sending account"
                />
              </label>
              <div className="capp-grid2">
                <label className="capp-field">
                  <span>Transaction reference</span>
                  <input
                    className="capp-input"
                    required
                    maxLength={100}
                    value={form.txnRef}
                    onChange={(e) => setForm((p) => ({ ...p, txnRef: e.target.value }))}
                    placeholder="From your bank app"
                  />
                </label>
                <label className="capp-field">
                  <span>Payment date</span>
                  <input
                    className="capp-input"
                    type="date"
                    required
                    max={new Date().toISOString().slice(0, 10)}
                    value={form.txnDate}
                    onChange={(e) => setForm((p) => ({ ...p, txnDate: e.target.value }))}
                  />
                </label>
              </div>
              <button className="capp-btn-primary" disabled={busy || !paymentConfigured}>
                {busy ? "Sending…" : "Submit Payment Details"}
              </button>
              <p className="capp-hint">
                We verify every payment in our bank account. Your advance turns green here only
                after the bank credit matches.
              </p>
            </fieldset>
          </form>
        </>
      ) : null}

      {claims.length ? (
        <div className="capp-form">
          <h3 className="capp-h3">Your payments</h3>
          {claims.map((c) => (
            <div className="capp-doc-row" key={c.id}>
              <div className="capp-row-between">
                <strong>{formatPKR(c.amount_pkr)}</strong>
                {c.status === "verified" ? (
                  <span className="capp-chip capp-chip-green">Verified</span>
                ) : c.status === "rejected" ? (
                  <span className="capp-chip capp-chip-red">Not Matched</span>
                ) : (
                  <span className="capp-chip capp-chip-gold">Checking</span>
                )}
              </div>
              <small className="capp-doc-hint">
                {c.method === "bank" ? "Bank Transfer" : "Raast"} · {c.sender_name} · Ref{" "}
                {c.transaction_ref} · {c.transaction_date}
              </small>
              {c.status === "rejected" && c.review_reason ? (
                <p className="capp-alert capp-alert-error">{c.review_reason}</p>
              ) : null}
              {c.status === "claimed" ? (
                <p className="capp-hint">We are checking this payment in our bank account.</p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {receipts.length ? (
        <div className="capp-form">
          <h3 className="capp-h3">Receipts</h3>
          {receipts.map((r) => (
            <div className="capp-receipt" key={r.ledger_id}>
              <div className="capp-row-between">
                <strong>{r.receipt_no}</strong>
                <span className="capp-chip capp-chip-green">{formatPKR(r.amount_pkr)}</span>
              </div>
              <small className="capp-doc-hint">
                {r.reference} ·{" "}
                {new Date(r.issued_at).toLocaleString("en-GB", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </small>
              <div className="capp-doc-actions">
                <button
                  type="button"
                  className="capp-btn-outline capp-btn-small"
                  onClick={() => downloadReceipt(r)}
                >
                  <Download size={16} /> Download Receipt
                </button>
                <button
                  type="button"
                  className="capp-btn-outline capp-btn-small"
                  onClick={() => window.print()}
                >
                  <Printer size={16} /> Print
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : null}
      {paid && onContinue ? (
        <button type="button" className="capp-btn-primary" onClick={onContinue}>
          Continue to Visa
        </button>
      ) : null}
    </section>
  );
}
