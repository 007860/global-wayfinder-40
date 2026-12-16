// Admin: customer requests inbox + itemised quote builder (Slice 1).
// Rendered only inside B2BAdmin after admin verification; RLS/RPCs
// re-check is_b2b_admin() in the database on every read/write.
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  customerDb,
  SERVICES,
  STATUS_LABEL,
  formatPKR,
  friendlyCustomerError,
  fetchRequestDetail,
  type CustomerRequest,
  type CustomerQuote,
  type QuoteLine,
  type RequestTraveller,
} from "@/lib/customer";
import { advanceForTravellers } from "@/lib/customer-spec";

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

  const visible = filter === "all" ? requests : requests.filter((r) => r.status === filter);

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
        {["all", "received", "under_review", "quoted", "accepted", "declined"].map((f) => (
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

            {selected.status !== "accepted" && selected.status !== "cancelled" ? (
              <section className="capp-card capp-form">
                <h3 className="capp-h2">Quote builder</h3>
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
                <button
                  className="capp-btn-primary"
                  disabled={busy || total < advance}
                  onClick={() => void sendQuote()}
                >
                  {busy ? "Sending…" : "Send Quote to Customer"}
                </button>
              </section>
            ) : null}
          </div>
        ) : (
          <p className="capp-muted">Select a request to view travellers and build a quote.</p>
        )}
      </div>
    </div>
  );
}
