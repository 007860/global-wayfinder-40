// Admin: customer requests inbox + itemised quote builder (Slice 1).
// Rendered only inside B2BAdmin after admin verification; RLS/RPCs
// re-check is_b2b_admin() in the database on every read/write.
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  customerDb,
  SERVICES,
  STATUS_LABEL,
  DOC_LABEL,
  docTypesFor,
  formatPKR,
  friendlyCustomerError,
  fetchRequestDetail,
  fetchDocuments,
  fetchPaymentClaims,
  fetchLedger,
  fetchReceipts,
  signedDocumentUrl,
  verifiedTotal,
  type CustomerDocument,
  type CustomerReceipt,
  type CustomerRequest,
  type CustomerQuote,
  type LedgerEntry,
  type PaymentClaim,
  type QuoteLine,
  type RequestTraveller,
} from "@/lib/customer";
import { advanceForTravellers } from "@/lib/customer-spec";
import { AdminTripDesk } from "@/components/customer/CustomerTrip";
import { AdminReviewsOverview, AdminSupportDesk } from "@/components/customer/CustomerSupport";

interface LineDraft {
  label: string;
  detail: string;
  amount: string;
}

export function CustomerAdminTab() {
  const [requests, setRequests] = useState<CustomerRequest[]>([]);
  const [customers, setCustomers] = useState<
    Record<string, { full_name: string; whatsapp: string | null; email: string | null }>
  >({});
  const [selected, setSelected] = useState<CustomerRequest | null>(null);
  const [travellers, setTravellers] = useState<RequestTraveller[]>([]);
  const [quotes, setQuotes] = useState<CustomerQuote[]>([]);
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [draftLines, setDraftLines] = useState<LineDraft[]>([
    { label: "Umrah package", detail: "", amount: "" },
  ]);
  const [validUntil, setValidUntil] = useState("");
  const [hotels, setHotels] = useState({
    hotel_makkah: "",
    distance_makkah: "",
    hotel_madinah: "",
    distance_madinah: "",
  });
  const [inclusions, setInclusions] = useState("");
  const [exclusions, setExclusions] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [documents, setDocuments] = useState<CustomerDocument[]>([]);
  const [claims, setClaims] = useState<PaymentClaim[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [receipts, setReceipts] = useState<CustomerReceipt[]>([]);
  const [docReasons, setDocReasons] = useState<Record<string, string>>({});
  const [bankMatch, setBankMatch] = useState<Record<string, { amount: string; reference: string }>>(
    {},
  );
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const { data, error: err } = await customerDb
      .from("customer_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (err) {
      setError(
        friendlyCustomerError(
          err,
          "Customer requests could not be loaded. Has the Slice 1 SQL been applied?",
        ),
      );
      return;
    }
    const rows = (data ?? []) as CustomerRequest[];
    setRequests(rows);
    if (rows.length) {
      const ids = [...new Set(rows.map((r) => r.customer_id))];
      const { data: profiles } = await customerDb
        .from("customer_profiles")
        .select("user_id, full_name, whatsapp, email")
        .in("user_id", ids);
      const map: typeof customers = {};
      for (const p of (profiles ?? []) as {
        user_id: string;
        full_name: string;
        whatsapp: string | null;
        email: string | null;
      }[])
        map[p.user_id] = p;
      setCustomers(map);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const open = useCallback(async (r: CustomerRequest) => {
    setSelected(r);
    setError(null);
    setNotice(null);
    try {
      const d = await fetchRequestDetail(r.id);
      setTravellers(d.travellers);
      setQuotes(d.quotes);
      setLines(d.lines);
      // Slice 2 desks; empty until slice2 SQL is applied (honest error below).
      const [docs, cls, led, rec] = await Promise.all([
        fetchDocuments(r.id),
        fetchPaymentClaims(r.id),
        fetchLedger(r.id),
        fetchReceipts(r.id),
      ]).catch(
        () =>
          [[], [], [], []] as [
            CustomerDocument[],
            PaymentClaim[],
            LedgerEntry[],
            CustomerReceipt[],
          ],
      );
      setDocuments(docs);
      setClaims(cls);
      setLedger(led);
      setReceipts(rec);
    } catch (e) {
      setError(friendlyCustomerError(e, "Request details could not be loaded."));
    }
  }, []);

  const total = useMemo(
    () => draftLines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0),
    [draftLines],
  );
  const advance = selected ? advanceForTravellers(selected.travellers_count) : 0;

  async function setStatus(status: "under_review" | "cancelled") {
    if (!selected) return;
    setBusy(true);
    setError(null);
    const { error: err } = await customerDb.rpc("admin_set_customer_request_status", {
      p_request_id: selected.id,
      p_status: status,
    });
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "Status could not be updated."));
      return;
    }
    setNotice(
      status === "under_review"
        ? "Marked Under Review — the customer can see this."
        : "Request cancelled.",
    );
    await load();
    setSelected((p) => (p ? { ...p, status } : p));
  }

  async function sendQuote() {
    if (!selected) return;
    const clean = draftLines
      .map((l) => ({
        label: l.label.trim(),
        detail: l.detail.trim() || null,
        amount_pkr: Number(l.amount) || 0,
      }))
      .filter((l) => l.label.length >= 2);
    if (!clean.length) {
      setError("Add at least one quote line with a label and amount.");
      return;
    }
    if (!validUntil) {
      setError("Please set quote validity (date and time).");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: err } = await customerDb.rpc("admin_send_customer_quote", {
      p_request_id: selected.id,
      p_lines: clean,
      p_valid_until: new Date(validUntil).toISOString(),
      p_hotel_makkah: hotels.hotel_makkah.trim() || null,
      p_distance_makkah: hotels.distance_makkah.trim() || null,
      p_hotel_madinah: hotels.hotel_madinah.trim() || null,
      p_distance_madinah: hotels.distance_madinah.trim() || null,
      p_inclusions: inclusions.trim() || null,
      p_exclusions: exclusions.trim() || null,
      p_notes: notes.trim() || null,
    });
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "Quote could not be sent."));
      return;
    }
    setNotice(
      `Quote sent to the customer for ${selected.reference}. Advance ${formatPKR(advance)} is computed automatically.`,
    );
    await load();
    await open({ ...selected, status: "quoted" });
  }

  async function reviewDocument(doc: CustomerDocument, decision: "verified" | "needs_fix") {
    if (!selected) return;
    setBusy(true);
    setError(null);
    const { error: err } = await customerDb.rpc("admin_review_document", {
      p_document_id: doc.id,
      p_decision: decision,
      p_reason: decision === "needs_fix" ? (docReasons[doc.id] ?? "").trim() : null,
    });
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "Document review could not be saved."));
      return;
    }
    setNotice(
      decision === "verified" ? "Document verified." : "Customer asked to fix the document.",
    );
    await load();
    await open(selected);
  }

  async function viewDocument(doc: CustomerDocument) {
    if (!doc.storage_path) return;
    try {
      window.open(await signedDocumentUrl(doc.storage_path), "_blank", "noopener");
    } catch {
      setError("Document could not be opened. Signed link expires in 2 minutes — try again.");
    }
  }

  async function verifyPayment(claim: PaymentClaim) {
    if (!selected) return;
    const match = bankMatch[claim.id] ?? { amount: String(claim.amount_pkr), reference: "" };
    setBusy(true);
    setError(null);
    const { error: err } = await customerDb.rpc("admin_verify_payment", {
      p_claim_id: claim.id,
      p_bank_amount_pkr: Number(match.amount),
      p_bank_reference: match.reference.trim(),
    });
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "Payment could not be verified."));
      return;
    }
    setNotice(`Payment verified for ${selected.reference}. Ledger entry and receipt created.`);
    await load();
    await open(selected);
  }

  async function rejectPayment(claim: PaymentClaim) {
    if (!selected) return;
    setBusy(true);
    setError(null);
    const { error: err } = await customerDb.rpc("admin_reject_payment", {
      p_claim_id: claim.id,
      p_reason: (rejectReasons[claim.id] ?? "").trim(),
    });
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "Payment claim could not be rejected."));
      return;
    }
    setNotice("Payment claim rejected — customer sees the reason in the app.");
    await load();
    await open(selected);
  }

  const visible = filter === "all" ? requests : requests.filter((r) => r.status === filter);
  const acceptedQuote = quotes.find((q) => q.status === "accepted");

  return (
    <div className="capp-admin">
      <div className="capp-row-between">
        <h2 className="capp-h2">Customer Requests</h2>
        <button className="capp-btn-outline capp-btn-small" onClick={() => void load()}>
          Refresh
        </button>
      </div>
      {error ? (
        <p className="capp-alert capp-alert-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="capp-alert capp-alert-success" role="status">
          {notice}
        </p>
      ) : null}
      <div className="capp-filter-row" role="tablist" aria-label="Filter by status">
        {[
          "all",
          "received",
          "under_review",
          "quoted",
          "documents_pending",
          "documents_submitted",
          "advance_pending",
          "advance_paid",
          "declined",
        ].map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            className={filter === f ? "capp-filter active" : "capp-filter"}
            onClick={() => setFilter(f)}
          >
            {f === "all" ? "All" : STATUS_LABEL[f as CustomerRequest["status"]]} (
            {f === "all" ? requests.length : requests.filter((r) => r.status === f).length})
          </button>
        ))}
      </div>

      <AdminReviewsOverview />
      <div className="capp-admin-grid">
        <div className="capp-form">
          {visible.length === 0 ? (
            <p className="capp-muted">No customer requests here yet.</p>
          ) : null}
          {visible.map((r) => (
            <button
              key={r.id}
              onClick={() => void open(r)}
              className={`capp-card capp-request-row${selected?.id === r.id ? " capp-selected" : ""}`}
            >
              <span>
                <strong>{r.reference}</strong>
                <small>
                  {customers[r.customer_id]?.full_name ?? "Customer"} ·{" "}
                  {SERVICES.find((s) => s.value === r.service_type)?.label}
                  {r.destination ? ` · ${r.destination}` : ""} · {r.travellers_count} traveller
                  {r.travellers_count > 1 ? "s" : ""}
                </small>
                <small>
                  {new Date(r.created_at).toLocaleString("en-GB", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </small>
              </span>
              <span className="capp-chip capp-chip-gold">{STATUS_LABEL[r.status]}</span>
            </button>
          ))}
        </div>

        {selected ? (
          <div className="capp-form">
            <section className="capp-card capp-form">
              <h3 className="capp-h2">
                {selected.reference} — {STATUS_LABEL[selected.status]}
              </h3>
              <p className="capp-note">
                {customers[selected.customer_id]?.full_name ?? "Customer"}
                {customers[selected.customer_id]?.whatsapp
                  ? ` · WhatsApp ${customers[selected.customer_id].whatsapp}`
                  : ""}
                {customers[selected.customer_id]?.email
                  ? ` · ${customers[selected.customer_id].email}`
                  : ""}
              </p>
              <p className="capp-note">
                {SERVICES.find((s) => s.value === selected.service_type)?.label}
                {selected.destination ? ` · ${selected.destination}` : ""}
                {selected.travel_date ? ` · Travel ${selected.travel_date}` : ""}
                {selected.return_date ? ` · Return ${selected.return_date}` : ""}
                {selected.budget_pkr ? ` · Budget ${formatPKR(selected.budget_pkr)}` : ""}
              </p>
              {Object.entries(selected.details ?? {}).map(([k, v]) => (
                <p className="capp-note" key={k}>
                  <strong>{k.replace(/_/g, " ")}:</strong> {v}
                </p>
              ))}
              {selected.notes ? <p className="capp-note">“{selected.notes}”</p> : null}
              <div className="capp-traveller-chips">
                {travellers.map((t) => (
                  <span key={t.id}>
                    {t.full_name} · {t.relation}
                  </span>
                ))}
              </div>
              <div className="capp-totals" aria-label="Request summary">
                <p>
                  <span>Customer</span>
                  <strong>
                    {customers[selected.customer_id]?.full_name ?? "Customer"} ·{" "}
                    {selected.travellers_count} person{selected.travellers_count > 1 ? "s" : ""}
                  </strong>
                </p>
                <p>
                  <span>Service</span>
                  <strong>
                    {SERVICES.find((x) => x.value === selected.service_type)?.label ??
                      selected.service_type}
                  </strong>
                </p>
                <p>
                  <span>Stage</span>
                  <strong>{STATUS_LABEL[selected.status]}</strong>
                </p>
                <p>
                  <span>Documents</span>
                  <strong>Download / Verify</strong>
                </p>
                <p>
                  <span>Advance</span>
                  <strong>
                    {formatPKR(acceptedQuote?.advance_pkr ?? advance)} ·{" "}
                    {verifiedTotal(ledger) >= Number(acceptedQuote?.advance_pkr ?? advance) &&
                    acceptedQuote
                      ? "Verified"
                      : "Pending"}
                  </strong>
                </p>
                <p>
                  <span>Visa</span>
                  <strong>
                    {selected.status === "visa_ready" ||
                    selected.status === "documents_ready" ||
                    selected.status === "completed"
                      ? "Masked proof shown"
                      : "After advance"}
                  </strong>
                </p>
                <p>
                  <span>Refund</span>
                  <strong>Fault check + dual approval</strong>
                </p>
              </div>
              <div className="capp-links">
                {selected.status === "received" ? (
                  <button
                    className="capp-btn-outline capp-btn-small"
                    disabled={busy}
                    onClick={() => void setStatus("under_review")}
                  >
                    Mark Under Review
                  </button>
                ) : null}
                {["received", "under_review", "quoted"].includes(selected.status) ? (
                  <button
                    className="capp-btn-ghost"
                    disabled={busy}
                    onClick={() => void setStatus("cancelled")}
                  >
                    Cancel request
                  </button>
                ) : null}
              </div>
              {quotes
                .filter((q) => q.status !== "superseded")
                .map((q) => (
                  <p className="capp-note" key={q.id}>
                    Quote v{q.version}: {formatPKR(q.total_pkr)} · advance{" "}
                    {formatPKR(q.advance_pkr)} · balance {formatPKR(q.balance_pkr)} · {q.status} ·
                    valid until{" "}
                    {new Date(q.valid_until).toLocaleString("en-GB", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}{" "}
                    ({lines.filter((l) => l.quote_id === q.id).length} lines)
                  </p>
                ))}
            </section>

            <section className="capp-card capp-form">
              <AdminSupportDesk request={selected} />
            </section>

            {["received", "under_review", "quoted", "declined", "expired"].includes(
              selected.status,
            ) ? (
              <section className="capp-card capp-form">
                <h3 className="capp-h2">Send Quote</h3>
                {draftLines.map((l, i) => (
                  <div className="capp-quote-line" key={i}>
                    <input
                      className="capp-input"
                      placeholder="Line label (e.g. Visa + insurance)"
                      maxLength={200}
                      value={l.label}
                      onChange={(e) =>
                        setDraftLines((p) =>
                          p.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)),
                        )
                      }
                    />
                    <input
                      className="capp-input"
                      placeholder="Detail (optional)"
                      maxLength={500}
                      value={l.detail}
                      onChange={(e) =>
                        setDraftLines((p) =>
                          p.map((x, j) => (j === i ? { ...x, detail: e.target.value } : x)),
                        )
                      }
                    />
                    <input
                      className="capp-input"
                      type="number"
                      min={0}
                      inputMode="numeric"
                      placeholder="Amount Rs"
                      value={l.amount}
                      onChange={(e) =>
                        setDraftLines((p) =>
                          p.map((x, j) => (j === i ? { ...x, amount: e.target.value } : x)),
                        )
                      }
                    />
                    {draftLines.length > 1 ? (
                      <button
                        type="button"
                        className="capp-remove"
                        onClick={() => setDraftLines((p) => p.filter((_, j) => j !== i))}
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                ))}
                <button
                  type="button"
                  className="capp-btn-outline capp-btn-small"
                  onClick={() =>
                    setDraftLines((p) => [...p, { label: "", detail: "", amount: "" }])
                  }
                >
                  + Add line
                </button>
                <div className="capp-totals">
                  <p>
                    <span>Total</span>
                    <strong>{formatPKR(total)}</strong>
                  </p>
                  <p>
                    <span>Advance (Rs 70,000 × {selected.travellers_count}, automatic)</span>
                    <strong>{formatPKR(advance)}</strong>
                  </p>
                  <p>
                    <span>Balance</span>
                    <strong>{formatPKR(total - advance)}</strong>
                  </p>
                  {total > 0 && total < advance ? (
                    <p className="capp-alert capp-alert-error">
                      Total is below the advance. Increase the quote lines.
                    </p>
                  ) : null}
                </div>
                <label className="capp-field">
                  <span>Quote valid until</span>
                  <input
                    className="capp-input"
                    type="datetime-local"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                  />
                </label>
                <div className="capp-grid2">
                  <label className="capp-field">
                    <span>Makkah hotel</span>
                    <input
                      className="capp-input"
                      maxLength={200}
                      value={hotels.hotel_makkah}
                      onChange={(e) => setHotels((p) => ({ ...p, hotel_makkah: e.target.value }))}
                    />
                  </label>
                  <label className="capp-field">
                    <span>Distance from Haram</span>
                    <input
                      className="capp-input"
                      maxLength={100}
                      value={hotels.distance_makkah}
                      onChange={(e) =>
                        setHotels((p) => ({ ...p, distance_makkah: e.target.value }))
                      }
                      placeholder="e.g. 500 metres"
                    />
                  </label>
                  <label className="capp-field">
                    <span>Madinah hotel</span>
                    <input
                      className="capp-input"
                      maxLength={200}
                      value={hotels.hotel_madinah}
                      onChange={(e) => setHotels((p) => ({ ...p, hotel_madinah: e.target.value }))}
                    />
                  </label>
                  <label className="capp-field">
                    <span>Distance from Masjid-e-Nabawi</span>
                    <input
                      className="capp-input"
                      maxLength={100}
                      value={hotels.distance_madinah}
                      onChange={(e) =>
                        setHotels((p) => ({ ...p, distance_madinah: e.target.value }))
                      }
                    />
                  </label>
                </div>
                <label className="capp-field">
                  <span>Included</span>
                  <textarea
                    className="capp-input"
                    rows={2}
                    maxLength={2000}
                    value={inclusions}
                    onChange={(e) => setInclusions(e.target.value)}
                    placeholder="Visa, hotels, transport, Ziyarat…"
                  />
                </label>
                <label className="capp-field">
                  <span>Not included</span>
                  <textarea
                    className="capp-input"
                    rows={2}
                    maxLength={2000}
                    value={exclusions}
                    onChange={(e) => setExclusions(e.target.value)}
                    placeholder="Meals, personal expenses…"
                  />
                </label>
                <label className="capp-field">
                  <span>Note to customer</span>
                  <textarea
                    className="capp-input"
                    rows={2}
                    maxLength={2000}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </label>
                <div className="capp-card">
                  <strong>Refund rule included in the quote</strong>
                  <p className="capp-note">
                    Refunds only where Al-Bahr is at fault — visible to the customer before
                    acceptance.
                  </p>
                </div>
                <button
                  className="capp-btn-primary"
                  disabled={busy || total < advance}
                  onClick={() => void sendQuote()}
                >
                  {busy ? "Sending…" : "Send Quote in App"}
                </button>
              </section>
            ) : null}

            {acceptedQuote ? (
              <>
                <section className="capp-card capp-form">
                  <h3 className="capp-h2">Documents desk</h3>
                  {travellers.map((t) => (
                    <div key={t.id} className="capp-doc-traveller">
                      <h3>
                        {t.full_name} <small>· {t.relation}</small>
                      </h3>
                      {docTypesFor(selected.service_type, t.relation).map((d) => {
                        const doc = documents.find(
                          (x) => x.traveller_id === t.id && x.doc_type === d,
                        );
                        return (
                          <div className="capp-doc-row" key={d}>
                            <div className="capp-row-between">
                              <strong>{DOC_LABEL[d]}</strong>
                              {!doc || doc.status === "pending" ? (
                                <span className="capp-chip capp-chip-gold">Not Uploaded</span>
                              ) : doc.status === "uploaded" ? (
                                <span className="capp-chip capp-chip-gold">Checking</span>
                              ) : doc.status === "verified" ? (
                                <span className="capp-chip capp-chip-green">Verified</span>
                              ) : (
                                <span className="capp-chip capp-chip-red">Fix Needed</span>
                              )}
                            </div>
                            {doc?.storage_path ? (
                              <>
                                <small className="capp-doc-hint">
                                  {doc.file_name ?? "Uploaded file"} · link opens for 2 minutes
                                </small>
                                <div className="capp-doc-actions">
                                  <button
                                    type="button"
                                    className="capp-btn-outline capp-btn-small"
                                    onClick={() => void viewDocument(doc)}
                                  >
                                    View / Download
                                  </button>
                                  {doc.status !== "verified" ? (
                                    <button
                                      type="button"
                                      className="capp-btn-primary capp-btn-small"
                                      disabled={busy}
                                      onClick={() => void reviewDocument(doc, "verified")}
                                    >
                                      Verify
                                    </button>
                                  ) : null}
                                </div>
                                <div className="capp-doc-actions">
                                  <input
                                    className="capp-input"
                                    placeholder="Fix reason (customer sees this)"
                                    maxLength={1000}
                                    value={docReasons[doc.id] ?? ""}
                                    onChange={(e) =>
                                      setDocReasons((prev) => ({
                                        ...prev,
                                        [doc.id]: e.target.value,
                                      }))
                                    }
                                  />
                                  <button
                                    type="button"
                                    className="capp-btn-outline capp-btn-small"
                                    disabled={busy}
                                    onClick={() => void reviewDocument(doc, "needs_fix")}
                                  >
                                    Fix Needed
                                  </button>
                                </div>
                                {doc.review_reason ? (
                                  <p className="capp-note">Reason sent: {doc.review_reason}</p>
                                ) : null}
                              </>
                            ) : (
                              <small className="capp-doc-hint">Waiting for customer upload.</small>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </section>

                <section className="capp-card capp-form">
                  <h3 className="capp-h2">Payments desk</h3>
                  <div className="capp-totals">
                    <p>
                      <span>Advance due ({selected.reference})</span>
                      <strong>{formatPKR(acceptedQuote.advance_pkr)}</strong>
                    </p>
                    <p>
                      <span>Verified in ledger</span>
                      <strong>{formatPKR(verifiedTotal(ledger))}</strong>
                    </p>
                    <p>
                      <span>Remaining</span>
                      <strong>
                        {formatPKR(
                          Math.max(0, Number(acceptedQuote.advance_pkr) - verifiedTotal(ledger)),
                        )}
                      </strong>
                    </p>
                    {selected.advance_hold_until ? (
                      <p>
                        <span>Partial hold until</span>
                        <strong>
                          {new Date(selected.advance_hold_until).toLocaleString("en-GB", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </strong>
                      </p>
                    ) : null}
                  </div>
                  {claims.length === 0 ? (
                    <p className="capp-muted">No payment claims yet.</p>
                  ) : null}
                  {claims.map((c) => (
                    <div className="capp-doc-row" key={c.id}>
                      <div className="capp-row-between">
                        <strong>{formatPKR(c.amount_pkr)}</strong>
                        {c.status === "verified" ? (
                          <span className="capp-chip capp-chip-green">Verified</span>
                        ) : c.status === "rejected" ? (
                          <span className="capp-chip capp-chip-red">Rejected</span>
                        ) : (
                          <span className="capp-chip capp-chip-gold">Claimed — check bank</span>
                        )}
                      </div>
                      <small className="capp-doc-hint">
                        {c.method === "bank" ? "Bank Transfer" : "Raast"} · Sender {c.sender_name} ·
                        Txn {c.transaction_ref} · {c.transaction_date}
                      </small>
                      {c.review_reason ? <p className="capp-note">{c.review_reason}</p> : null}
                      {c.status === "claimed" ? (
                        <>
                          <p className="capp-hint">
                            Verify only against the actual bank credit. Amount must match exactly
                            and narration must carry {selected.reference} or the transaction
                            reference.
                          </p>
                          <div className="capp-grid2">
                            <label className="capp-field">
                              <span>Bank credit amount (Rs)</span>
                              <input
                                className="capp-input"
                                type="number"
                                min={1}
                                inputMode="numeric"
                                value={bankMatch[c.id]?.amount ?? String(c.amount_pkr)}
                                onChange={(e) =>
                                  setBankMatch((prev) => ({
                                    ...prev,
                                    [c.id]: {
                                      amount: e.target.value,
                                      reference: prev[c.id]?.reference ?? "",
                                    },
                                  }))
                                }
                              />
                            </label>
                            <label className="capp-field">
                              <span>Bank narration / reference</span>
                              <input
                                className="capp-input"
                                placeholder={selected.reference}
                                maxLength={200}
                                value={bankMatch[c.id]?.reference ?? ""}
                                onChange={(e) =>
                                  setBankMatch((prev) => ({
                                    ...prev,
                                    [c.id]: {
                                      amount: prev[c.id]?.amount ?? String(c.amount_pkr),
                                      reference: e.target.value,
                                    },
                                  }))
                                }
                              />
                            </label>
                          </div>
                          <button
                            type="button"
                            className="capp-btn-primary capp-btn-small"
                            disabled={busy}
                            onClick={() => void verifyPayment(c)}
                          >
                            Verify Against Bank Credit
                          </button>
                          <div className="capp-doc-actions">
                            <input
                              className="capp-input"
                              placeholder="Reject reason (customer sees this)"
                              maxLength={1000}
                              value={rejectReasons[c.id] ?? ""}
                              onChange={(e) =>
                                setRejectReasons((prev) => ({ ...prev, [c.id]: e.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="capp-btn-outline capp-btn-small"
                              disabled={busy}
                              onClick={() => void rejectPayment(c)}
                            >
                              Reject
                            </button>
                          </div>
                        </>
                      ) : null}
                    </div>
                  ))}
                  <h3 className="capp-h3">Ledger (append-only)</h3>
                  {ledger.length === 0 ? (
                    <p className="capp-muted">No ledger entries yet.</p>
                  ) : null}
                  {ledger.map((e) => (
                    <p className="capp-note" key={e.id}>
                      {e.receipt_no} · {e.entry_type} · {formatPKR(e.amount_pkr)} · {e.reference} ·{" "}
                      {new Date(e.created_at).toLocaleString("en-GB", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  ))}
                  {receipts.length ? (
                    <>
                      <h3 className="capp-h3">Receipts issued</h3>
                      {receipts.map((r) => (
                        <p className="capp-note" key={r.ledger_id}>
                          {r.receipt_no} · {formatPKR(r.amount_pkr)} · {r.sender_name ?? "—"} ·{" "}
                          {r.transaction_ref ?? "—"}
                        </p>
                      ))}
                    </>
                  ) : null}
                </section>

                <section className="capp-card capp-form">
                  <AdminTripDesk
                    request={selected}
                    travellers={travellers}
                    onChanged={() => void open(selected)}
                  />
                </section>
              </>
            ) : null}
          </div>
        ) : (
          <p className="capp-muted">Select a request to view travellers and build a quote.</p>
        )}
      </div>
    </div>
  );
}
