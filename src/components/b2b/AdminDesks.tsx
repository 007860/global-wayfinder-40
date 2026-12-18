// Admin desks — Mockup V8 (Admin Home / Send Quote / Welcome Admin /
// Request detail) in the same navy/gold/white app UI as customer/B2B.
// Rendered only inside B2BAdmin after admin verification; RLS/RPCs
// re-check is_b2b_admin() in the database on every read/write.
// Dual control: the refund proposer can never decide their own refund
// (UI disables it here; unified-app-v8.sql enforces it in the RPC and
// with a table check constraint).
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Bell,
  ChevronRight,
  CircleUserRound,
  ClipboardList,
  FileCheck2,
  FolderLock,
  Home,
  Inbox,
  LogOut,
  MessageCircle,
  Radio,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Settings as SettingsIcon,
  ShieldCheck,
  Tags,
  Users,
  Wallet,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BrandLogo } from "@/components/BrandLogo";
import { EnableNotifications } from "@/components/b2b/EnableNotifications";
import {
  customerDb,
  formatPKR,
  friendlyCustomerError,
  STATUS_LABEL,
  type CustomerRefund,
  type PaymentClaim,
} from "@/lib/customer";
import { B2B_WHATSAPP_LINK, type B2BAgent } from "@/lib/b2b";

export type AdminDeskTab =
  | "home"
  | "agents"
  | "rates"
  | "requests"
  | "customers"
  | "payments"
  | "refunds"
  | "pulse"
  | "vouchers"
  | "settings"
  | "profile";

interface RequestLite {
  id: string;
  reference: string;
  customer_id: string;
  status: string;
  travellers_count: number;
  created_at: string;
}

async function loadRequestMap(ids: string[]): Promise<Record<string, RequestLite>> {
  const unique = [...new Set(ids)].filter(Boolean);
  if (!unique.length) return {};
  const { data } = await customerDb
    .from("customer_requests")
    .select("id, reference, customer_id, status, travellers_count, created_at")
    .in("id", unique);
  const map: Record<string, RequestLite> = {};
  for (const row of (data ?? []) as RequestLite[]) map[row.id] = row;
  return map;
}

function DeskAlert({ kind, children }: { kind: "error" | "success"; children: string }) {
  return (
    <p className={`b2b-alert b2b-alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* V8 Admin Home: six desks, exact labels, live counts                 */
/* ------------------------------------------------------------------ */

export function AdminHomeDesk({
  pendingAgents,
  pendingB2BRequests,
  unseenCount,
  onOpen,
}: {
  pendingAgents: number;
  pendingB2BRequests: number;
  unseenCount: number;
  onOpen: (tab: AdminDeskTab) => void;
}) {
  const [counts, setCounts] = useState({ customer: 0, documents: 0, payments: 0, refunds: 0 });
  const [latest, setLatest] = useState<RequestLite | null>(null);

  const load = useCallback(async () => {
    const countOnly = { count: "exact" as const, head: true };
    const [customer, documents, payments, refunds, latestReq] = await Promise.all([
      customerDb
        .from("customer_requests")
        .select("id", countOnly)
        .in("status", ["received", "under_review"]),
      customerDb.from("customer_documents").select("id", countOnly).eq("status", "uploaded"),
      customerDb.from("customer_payment_claims").select("id", countOnly).eq("status", "claimed"),
      customerDb.from("customer_refunds").select("id", countOnly).eq("status", "proposed"),
      customerDb
        .from("customer_requests")
        .select("id, reference, customer_id, status, travellers_count, created_at")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    setCounts({
      customer: customer.count ?? 0,
      documents: documents.count ?? 0,
      payments: payments.count ?? 0,
      refunds: refunds.count ?? 0,
    });
    setLatest((latestReq.data as RequestLite | null) ?? null);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const desks: {
    tab: AdminDeskTab;
    icon: ReactNode;
    label: string;
    detail: string;
    count?: number;
  }[] = [
    {
      tab: "customers",
      icon: <Inbox size={20} aria-hidden="true" />,
      label: "Customer requests",
      detail: "Send quote",
      count: counts.customer,
    },
    {
      tab: "customers",
      icon: <FileCheck2 size={20} aria-hidden="true" />,
      label: "Documents",
      detail: "Verify or reject with a reason",
      count: counts.documents,
    },
    {
      tab: "payments",
      icon: <Wallet size={20} aria-hidden="true" />,
      label: "Payments",
      detail: "Bank credit + reference match",
      count: counts.payments,
    },
    {
      tab: "customers",
      icon: <FolderLock size={20} aria-hidden="true" />,
      label: "Visa / Vault",
      detail: "Masked first; full document after balance payment",
    },
    {
      tab: "agents",
      icon: <Users size={20} aria-hidden="true" />,
      label: "B2B agents",
      detail: "Approve / Advance only",
      count: pendingAgents,
    },
    {
      tab: "refunds",
      icon: <RotateCcw size={20} aria-hidden="true" />,
      label: "Refunds",
      detail: "Fault side + dual approval",
      count: counts.refunds,
    },
  ];

  return (
    <div className="admin-desk">
      <div className="admin-desk-top">
        <BrandLogo />
        <button
          type="button"
          className="admin-bell"
          aria-label={unseenCount > 0 ? `${unseenCount} new B2B requests` : "Notifications"}
          onClick={() => onOpen("requests")}
        >
          <Bell size={20} aria-hidden="true" />
          {unseenCount > 0 ? <span className="admin-bell-count">{unseenCount}</span> : null}
        </button>
      </div>
      <h2 className="admin-desk-title">Admin Home</h2>
      <div className="admin-desk-card">
        {desks.map((desk) => (
          <button
            key={desk.label}
            type="button"
            className="admin-desk-row"
            onClick={() => onOpen(desk.tab)}
          >
            <span className="admin-desk-icon">{desk.icon}</span>
            <span className="admin-desk-copy">
              <strong>{desk.label}</strong>
              <small>{desk.detail}</small>
            </span>
            {desk.count ? <span className="b2b-tab-count">{desk.count}</span> : null}
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        ))}
      </div>
      {pendingB2BRequests > 0 ? (
        <button
          type="button"
          className="b2b-btn b2b-btn-ghost b2b-btn-block"
          onClick={() => onOpen("requests")}
        >
          B2B requests waiting: {pendingB2BRequests} — Customer + B2B
        </button>
      ) : null}
      <button
        type="button"
        className="b2b-btn b2b-btn-gold b2b-btn-block admin-desk-primary"
        onClick={() => onOpen("customers")}
      >
        {latest ? `Open Request ${latest.reference}` : "Open Customer Requests"}
      </button>
      <p className="b2b-muted admin-desk-note">
        Clear admin workspace: each desk is separate, and no single person can approve a refund
        alone.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Payments desk: every claimed payment, bank-credit match (V8)        */
/* ------------------------------------------------------------------ */

export function AdminPaymentsDesk() {
  const [claims, setClaims] = useState<PaymentClaim[]>([]);
  const [requests, setRequests] = useState<Record<string, RequestLite>>({});
  const [filter, setFilter] = useState<"claimed" | "all">("claimed");
  const [bankMatch, setBankMatch] = useState<Record<string, { amount: string; reference: string }>>(
    {},
  );
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await customerDb
      .from("customer_payment_claims")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (err) {
      setError(friendlyCustomerError(err, "Payments could not be loaded."));
      return;
    }
    const rows = (data ?? []) as PaymentClaim[];
    setClaims(rows);
    setRequests(await loadRequestMap(rows.map((c) => c.request_id)));
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function act(fn: () => PromiseLike<{ error: unknown }>, ok: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: err } = await fn();
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "Payment action failed. Please try again."));
      return;
    }
    setNotice(ok);
    await load();
  }

  const visible = filter === "claimed" ? claims.filter((c) => c.status === "claimed") : claims;

  return (
    <div className="admin-desk">
      <div className="capp-row-between">
        <h2 className="admin-desk-title">Payments</h2>
        <button type="button" className="b2b-btn b2b-btn-ghost" onClick={() => void load()}>
          <RefreshCw size={15} aria-hidden="true" /> Refresh
        </button>
      </div>
      <p className="b2b-muted">
        Bank credit + reference match. Verify advance / balance only against the actual bank credit
        — amount must match exactly and the narration must carry the AB reference or the transaction
        reference.
      </p>
      {error ? <DeskAlert kind="error">{error}</DeskAlert> : null}
      {notice ? <DeskAlert kind="success">{notice}</DeskAlert> : null}
      <div className="capp-filter-row" role="tablist" aria-label="Filter payments">
        {(["claimed", "all"] as const).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            className={filter === f ? "capp-filter active" : "capp-filter"}
            onClick={() => setFilter(f)}
          >
            {f === "claimed" ? "Waiting to verify" : "All payments"} (
            {f === "claimed" ? claims.filter((c) => c.status === "claimed").length : claims.length})
          </button>
        ))}
      </div>
      {visible.length === 0 ? <p className="b2b-muted">No payments here yet.</p> : null}
      {visible.map((c) => {
        const req = requests[c.request_id];
        const match = bankMatch[c.id] ?? { amount: String(c.amount_pkr), reference: "" };
        return (
          <section key={c.id} className="admin-desk-card admin-desk-pad">
            <div className="capp-row-between">
              <strong>
                {req?.reference ?? "Request"} · {formatPKR(c.amount_pkr)}
              </strong>
              <span
                className={`capp-chip ${c.status === "verified" ? "capp-chip-green" : c.status === "rejected" ? "capp-chip-red" : "capp-chip-gold"}`}
              >
                {c.status === "claimed" ? "Claimed — check bank" : c.status}
              </span>
            </div>
            <p className="b2b-muted">
              {c.purpose === "advance" ? "Advance" : "Balance"} ·{" "}
              {c.method === "bank" ? "Bank Transfer" : "Raast"} · Sender {c.sender_name} · Txn{" "}
              {c.transaction_ref} · {c.transaction_date}
              {req
                ? ` · Stage: ${STATUS_LABEL[req.status as keyof typeof STATUS_LABEL] ?? req.status}`
                : ""}
            </p>
            {c.review_reason ? <p className="b2b-muted">{c.review_reason}</p> : null}
            {c.status === "claimed" ? (
              <>
                <div className="capp-grid2">
                  <label className="capp-field">
                    <span>Bank credit amount (Rs)</span>
                    <input
                      className="capp-input"
                      type="number"
                      min={1}
                      inputMode="numeric"
                      value={match.amount}
                      onChange={(e) =>
                        setBankMatch((p) => ({
                          ...p,
                          [c.id]: { ...match, amount: e.target.value },
                        }))
                      }
                    />
                  </label>
                  <label className="capp-field">
                    <span>Bank narration / reference</span>
                    <input
                      className="capp-input"
                      placeholder={req?.reference ?? "AB-000123"}
                      maxLength={200}
                      value={match.reference}
                      onChange={(e) =>
                        setBankMatch((p) => ({
                          ...p,
                          [c.id]: { ...match, reference: e.target.value },
                        }))
                      }
                    />
                  </label>
                </div>
                <button
                  type="button"
                  className="b2b-btn b2b-btn-gold b2b-btn-block"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      () =>
                        customerDb.rpc("admin_verify_payment", {
                          p_claim_id: c.id,
                          p_bank_amount_pkr: Number(match.amount),
                          p_bank_reference: match.reference.trim(),
                        }),
                      `Payment verified for ${req?.reference ?? "request"}. Ledger entry and receipt created.`,
                    )
                  }
                >
                  Verify Against Bank Credit
                </button>
                <div className="capp-doc-actions">
                  <input
                    className="capp-input"
                    placeholder="Reject reason (customer sees this)"
                    maxLength={1000}
                    value={rejectReasons[c.id] ?? ""}
                    onChange={(e) => setRejectReasons((p) => ({ ...p, [c.id]: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="b2b-btn b2b-btn-ghost"
                    disabled={busy}
                    onClick={() =>
                      void act(
                        () =>
                          customerDb.rpc("admin_reject_payment", {
                            p_claim_id: c.id,
                            p_reason: (rejectReasons[c.id] ?? "").trim(),
                          }),
                        "Payment claim rejected — customer sees the reason in the app.",
                      )
                    }
                  >
                    Reject
                  </button>
                </div>
              </>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Refunds desk: fault side + dual approval (V8)                       */
/* ------------------------------------------------------------------ */

const FAULT_SIDES = ["Al-Bahr fault", "Customer side", "Supplier side", "Visa refusal"] as const;

export function AdminRefundsDesk({ currentAdminId }: { currentAdminId: string }) {
  const [refunds, setRefunds] = useState<CustomerRefund[]>([]);
  const [requests, setRequests] = useState<Record<string, RequestLite>>({});
  const [allRequests, setAllRequests] = useState<RequestLite[]>([]);
  const [adminCount, setAdminCount] = useState<number | null>(null);
  const [form, setForm] = useState({
    requestId: "",
    amount: "",
    fault: FAULT_SIDES[0] as string,
    reason: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [refundRows, requestRows, admins] = await Promise.all([
      customerDb
        .from("customer_refunds")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200),
      customerDb
        .from("customer_requests")
        .select("id, reference, customer_id, status, travellers_count, created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      customerDb
        .from("b2b_agents")
        .select("id", { count: "exact", head: true })
        .eq("role", "admin")
        .eq("status", "approved"),
    ]);
    if (refundRows.error) {
      setError(friendlyCustomerError(refundRows.error, "Refunds could not be loaded."));
      return;
    }
    const rows = (refundRows.data ?? []) as CustomerRefund[];
    const reqs = (requestRows.data ?? []) as RequestLite[];
    setRefunds(rows);
    setAllRequests(reqs);
    setRequests(Object.fromEntries(reqs.map((r) => [r.id, r])));
    setAdminCount(admins.count ?? null);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function act(fn: () => PromiseLike<{ error: unknown }>, ok: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: err } = await fn();
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "Refund action failed. Please try again."));
      return;
    }
    setNotice(ok);
    await load();
  }

  const proposed = refunds.filter((f) => f.status === "proposed");
  const decided = refunds.filter((f) => f.status !== "proposed");

  const refundCard = (f: CustomerRefund) => {
    const mine = !!f.proposed_by && f.proposed_by === currentAdminId;
    return (
      <section key={f.id} className="admin-desk-card admin-desk-pad">
        <div className="capp-row-between">
          <strong>
            {requests[f.request_id]?.reference ?? "Request"} · {formatPKR(f.amount_pkr)}
          </strong>
          <span
            className={`capp-chip ${f.status === "approved" ? "capp-chip-green" : f.status === "rejected" ? "capp-chip-red" : "capp-chip-gold"}`}
          >
            {f.status === "proposed" ? "Waiting — dual approval" : f.status}
          </span>
        </div>
        <p className="b2b-muted">{f.reason}</p>
        <p className="b2b-muted">
          Proposed{" "}
          {new Date(f.created_at).toLocaleString("en-GB", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
          {mine ? " by you" : " by another admin"}
          {f.decided_at
            ? ` · Decided ${new Date(f.decided_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}`
            : ""}
        </p>
        {f.status === "proposed" ? (
          mine ? (
            <p className="b2b-alert b2b-alert-info" role="status">
              You proposed this refund — dual approval means a different approved admin must approve
              or reject it. No single person can approve a refund alone.
            </p>
          ) : (
            <div className="capp-doc-actions">
              <button
                type="button"
                className="b2b-btn b2b-btn-gold"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      customerDb.rpc("admin_decide_refund", { p_refund_id: f.id, p_approve: true }),
                    "Refund approved and recorded in the ledger.",
                  )
                }
              >
                Approve Refund
              </button>
              <button
                type="button"
                className="b2b-btn b2b-btn-ghost"
                disabled={busy}
                onClick={() =>
                  void act(
                    () =>
                      customerDb.rpc("admin_decide_refund", {
                        p_refund_id: f.id,
                        p_approve: false,
                      }),
                    "Refund rejected.",
                  )
                }
              >
                Reject
              </button>
            </div>
          )
        ) : null}
      </section>
    );
  };

  return (
    <div className="admin-desk">
      <div className="capp-row-between">
        <h2 className="admin-desk-title">Refunds</h2>
        <button type="button" className="b2b-btn b2b-btn-ghost" onClick={() => void load()}>
          <RefreshCw size={15} aria-hidden="true" /> Refresh
        </button>
      </div>
      <p className="b2b-muted">
        Fault side + dual approval. Refunds only where Al-Bahr is at fault. One admin proposes; a
        different approved admin decides — approval writes an append-only ledger entry and receipt.
      </p>
      {adminCount !== null && adminCount < 2 ? (
        <p className="b2b-alert b2b-alert-info" role="status">
          Only one approved admin account exists right now, so a refund you propose cannot be
          decided until a second approved admin account is added.
        </p>
      ) : null}
      {error ? <DeskAlert kind="error">{error}</DeskAlert> : null}
      {notice ? <DeskAlert kind="success">{notice}</DeskAlert> : null}

      <section className="admin-desk-card admin-desk-pad">
        <h3 className="admin-desk-subtitle">Propose a refund</h3>
        <label className="capp-field">
          <span>Request</span>
          <select
            className="capp-input"
            value={form.requestId}
            onChange={(e) => setForm({ ...form, requestId: e.target.value })}
          >
            <option value="">Choose request…</option>
            {allRequests.map((r) => (
              <option key={r.id} value={r.id}>
                {r.reference} · {STATUS_LABEL[r.status as keyof typeof STATUS_LABEL] ?? r.status} ·{" "}
                {r.travellers_count} person{r.travellers_count > 1 ? "s" : ""}
              </option>
            ))}
          </select>
        </label>
        <div className="capp-grid2">
          <label className="capp-field">
            <span>Fault side</span>
            <select
              className="capp-input"
              value={form.fault}
              onChange={(e) => setForm({ ...form, fault: e.target.value })}
            >
              {FAULT_SIDES.map((side) => (
                <option key={side}>{side}</option>
              ))}
            </select>
          </label>
          <label className="capp-field">
            <span>Refund amount (Rs)</span>
            <input
              className="capp-input"
              type="number"
              min={1}
              inputMode="numeric"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </label>
        </div>
        <label className="capp-field">
          <span>Reason</span>
          <input
            className="capp-input"
            maxLength={1000}
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            placeholder="What went wrong, and what is being refunded"
          />
        </label>
        <button
          type="button"
          className="b2b-btn b2b-btn-gold b2b-btn-block"
          disabled={
            busy || !form.requestId || !(Number(form.amount) > 0) || form.reason.trim().length < 3
          }
          onClick={() =>
            void act(async () => {
              const result = await customerDb.rpc("admin_propose_refund", {
                p_request_id: form.requestId,
                p_amount_pkr: Number(form.amount),
                p_reason: `[Fault: ${form.fault}] ${form.reason.trim()}`,
              });
              if (!result.error)
                setForm({ requestId: "", amount: "", fault: FAULT_SIDES[0], reason: "" });
              return result;
            }, "Refund proposed. A different approved admin must decide it (dual approval).")
          }
        >
          Propose Refund
        </button>
      </section>

      <h3 className="admin-desk-subtitle">Waiting for the second admin ({proposed.length})</h3>
      {proposed.length === 0 ? (
        <p className="b2b-muted">No refund is waiting.</p>
      ) : (
        proposed.map(refundCard)
      )}
      <h3 className="admin-desk-subtitle">Decided ({decided.length})</h3>
      {decided.length === 0 ? (
        <p className="b2b-muted">No decided refunds yet.</p>
      ) : (
        decided.map(refundCard)
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Profile desk: identity, Settings, every remaining desk, sign out    */
/* ------------------------------------------------------------------ */

export function AdminProfileDesk({
  agent,
  email,
  appMode,
  onOpen,
  onSignOut,
}: {
  agent: B2BAgent;
  email: string | null;
  appMode: boolean;
  onOpen: (tab: AdminDeskTab) => void;
  onSignOut: () => void;
}) {
  const rows: { tab: AdminDeskTab; icon: ReactNode; label: string; detail: string }[] = [
    {
      tab: "settings",
      icon: <SettingsIcon size={20} aria-hidden="true" />,
      label: "Settings",
      detail: "Advance, Ziyarat, refund policy, payment account, announcement",
    },
    {
      tab: "requests",
      icon: <ClipboardList size={20} aria-hidden="true" />,
      label: "B2B Requests",
      detail: "Customer + B2B — send agent quotes",
    },
    {
      tab: "rates",
      icon: <Tags size={20} aria-hidden="true" />,
      label: "Daily Rates",
      detail: "B2B net rates agents can see",
    },
    {
      tab: "pulse",
      icon: <Radio size={20} aria-hidden="true" />,
      label: "Pulse",
      detail: "Updates for approved agents",
    },
    {
      tab: "vouchers",
      icon: <ReceiptText size={20} aria-hidden="true" />,
      label: "Voucher Studio",
      detail: "Vouchers and quotations",
    },
    {
      tab: "agents",
      icon: <Users size={20} aria-hidden="true" />,
      label: "B2B Agents",
      detail: "Approve / Advance only",
    },
  ];
  return (
    <div className="admin-desk">
      <h2 className="admin-desk-title">Profile</h2>
      <section className="admin-desk-card admin-desk-pad">
        <p className="b2b-eyebrow">ADMIN ACCOUNT RECOGNIZED</p>
        <div className="admin-desk-kv">
          <span>Role</span>
          <strong>Admin</strong>
        </div>
        <div className="admin-desk-kv">
          <span>Account</span>
          <strong>{agent.agency_name || email || "Al-Bahr admin"}</strong>
        </div>
        <div className="admin-desk-kv">
          <span>Email</span>
          <strong>{email ?? agent.email ?? "—"}</strong>
        </div>
        <div className="admin-desk-kv">
          <span>Security</span>
          <strong>2FA required</strong>
        </div>
        <EnableNotifications agentId={agent.id} />
      </section>
      <div className="admin-desk-card">
        {rows.map((row) => (
          <button
            key={row.label}
            type="button"
            className="admin-desk-row"
            onClick={() => onOpen(row.tab)}
          >
            <span className="admin-desk-icon">{row.icon}</span>
            <span className="admin-desk-copy">
              <strong>{row.label}</strong>
              <small>{row.detail}</small>
            </span>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        ))}
      </div>
      <a className="b2b-btn b2b-btn-ghost b2b-btn-block" href={appMode ? "/b2b?app=1" : "/b2b"}>
        Partner Portal
      </a>
      <a
        className="b2b-btn b2b-btn-ghost b2b-btn-block"
        href={B2B_WHATSAPP_LINK}
        target="_blank"
        rel="noopener noreferrer"
      >
        <MessageCircle size={15} aria-hidden="true" /> WhatsApp
      </a>
      <button type="button" className="b2b-btn b2b-btn-ghost b2b-btn-block" onClick={onSignOut}>
        <LogOut size={15} aria-hidden="true" /> Sign out
      </button>
      <p className="b2b-muted admin-desk-note">One app — no separate website for admin.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* V8 bottom bar: Home · Requests · Payments · Refunds · Profile       */
/* ------------------------------------------------------------------ */

export function AdminBottomBar({
  tab,
  paymentsWaiting,
  refundsWaiting,
  onOpen,
}: {
  tab: AdminDeskTab;
  paymentsWaiting?: number;
  refundsWaiting?: number;
  onOpen: (tab: AdminDeskTab) => void;
}) {
  const items: { tab: AdminDeskTab; label: string; icon: ReactNode; count?: number }[] = [
    { tab: "home", label: "Home", icon: <Home size={20} aria-hidden="true" /> },
    { tab: "customers", label: "Requests", icon: <ClipboardList size={20} aria-hidden="true" /> },
    {
      tab: "payments",
      label: "Payments",
      icon: <Wallet size={20} aria-hidden="true" />,
      count: paymentsWaiting,
    },
    {
      tab: "refunds",
      label: "Refunds",
      icon: <RotateCcw size={20} aria-hidden="true" />,
      count: refundsWaiting,
    },
    { tab: "profile", label: "Profile", icon: <CircleUserRound size={20} aria-hidden="true" /> },
  ];
  // Desks reached from Home/Profile keep their parent bar item lit.
  const active: AdminDeskTab =
    tab === "agents" ||
    tab === "settings" ||
    tab === "rates" ||
    tab === "pulse" ||
    tab === "vouchers"
      ? "profile"
      : tab === "requests"
        ? "customers"
        : tab;
  return (
    <nav className="admin-bottombar" aria-label="Admin app">
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          className={active === item.tab ? "active" : undefined}
          aria-current={active === item.tab ? "page" : undefined}
          onClick={() => onOpen(item.tab)}
        >
          {item.icon}
          <span>{item.label}</span>
          {item.count ? <span className="admin-bottombar-count">{item.count}</span> : null}
        </button>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* V8 Welcome, Admin — authenticator 2FA before Admin Home             */
/* ------------------------------------------------------------------ */

type MfaState =
  | { kind: "checking" }
  | { kind: "ready" }
  | { kind: "challenge"; factorId: string }
  | { kind: "enroll"; factorId: string; qrCode: string; secret: string }
  | { kind: "setup" }
  | { kind: "error"; message: string };

/**
 * Gate shown after the admin account is recognised. If a verified TOTP
 * factor exists, Admin Home opens only at AAL2 (authenticator code).
 * If none exists yet, the admin enrols one here (QR + code) — the
 * mockup requires 2FA, so there is no skip. NOTE: this is a UI gate;
 * database RLS does not yet require AAL2 (reported to parent).
 */
export function AdminWelcomeGate({
  onReady,
  onSignOut,
}: {
  onReady: () => void;
  onSignOut: () => void;
}) {
  const [state, setState] = useState<MfaState>({ kind: "checking" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Parent re-renders (stats/notifications) must never reset an in-progress
  // enrolment: switching to the authenticator app and back used to wipe the
  // QR/code screen and strand an unverified factor, which then blocked
  // every new setup attempt. Keep callbacks in refs and check only once.
  const onReadyRef = useRef(onReady);
  onReadyRef.current = onReady;
  const checkedRef = useRef(false);
  const stateRef = useRef<MfaState>(state);
  stateRef.current = state;

  const check = useCallback(async (force = false) => {
    if (!force && checkedRef.current) return;
    if (!force && (stateRef.current.kind === "enroll" || stateRef.current.kind === "challenge"))
      return;
    checkedRef.current = true;
    setState({ kind: "checking" });
    const [{ data: aal, error: aalError }, { data: factors, error: factorsError }] =
      await Promise.all([
        supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
        supabase.auth.mfa.listFactors(),
      ]);
    if (aalError || factorsError) {
      setState({
        kind: "error",
        message: "Two-factor security could not be checked. Please try again.",
      });
      return;
    }
    if (aal?.currentLevel === "aal2") {
      setState({ kind: "ready" });
      onReadyRef.current();
      return;
    }
    const verified = (factors?.all ?? factors?.totp ?? []).find(
      (f) => f.factor_type === "totp" && f.status === "verified",
    );
    if (verified) setState({ kind: "challenge", factorId: verified.id });
    else setState({ kind: "setup" });
  }, []);

  useEffect(() => {
    void check();
  }, [check]);

  async function startEnroll() {
    setBusy(true);
    setError(null);
    try {
      // A previous attempt that was interrupted (app switch, reload) leaves
      // an unverified factor behind; enrolling again then fails. Remove
      // unverified TOTP factors first. A verified factor is never removed:
      // if one exists, go straight to the code challenge instead.
      const { data: factors } = await supabase.auth.mfa.listFactors();
      const all = factors?.all ?? [];
      const verified = all.find((f) => f.factor_type === "totp" && f.status === "verified");
      if (verified) {
        setState({ kind: "challenge", factorId: verified.id });
        return;
      }
      for (const stale of all.filter(
        (f) => f.factor_type === "totp" && f.status !== "verified",
      )) {
        await supabase.auth.mfa.unenroll({ factorId: stale.id });
      }
      let { data, error: err } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Al-Bahr Admin",
      });
      if (err || !data) {
        // One retry with a unique name in case a stale factor could not be
        // removed above (duplicate friendly-name is the usual blocker).
        const retry = await supabase.auth.mfa.enroll({
          factorType: "totp",
          friendlyName: `Al-Bahr Admin ${Date.now()}`,
        });
        data = retry.data;
        err = retry.error;
      }
      if (err || !data) {
        setError(
          "Authenticator setup could not start. Sign out, sign in again, then tap Set Up Authenticator.",
        );
        return;
      }
      setState({
        kind: "enroll",
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
    } finally {
      setBusy(false);
    }
  }

  async function verify(factorId: string) {
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit authenticator code.");
      return;
    }
    setBusy(true);
    setError(null);
    const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({
      factorId,
    });
    if (challengeError || !challenge) {
      setBusy(false);
      setError("Authenticator challenge could not start. Please try again.");
      return;
    }
    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: code.trim(),
    });
    setBusy(false);
    if (verifyError) {
      setError("That code did not match. Check your authenticator app and try again.");
      return;
    }
    setCode("");
    setState({ kind: "ready" });
    onReadyRef.current();
  }

  const factorId = state.kind === "challenge" || state.kind === "enroll" ? state.factorId : null;

  return (
    <section className="b2b-status-screen admin-welcome">
      <div className="b2b-logo-plate b2b-logo-plate-sm">
        <BrandLogo />
      </div>
      <span className="admin-role-badge">ADMIN ACCOUNT RECOGNIZED</span>
      <h1>Welcome, Admin</h1>
      <p className="b2b-muted">
        You signed in from the same app. No separate admin app or website is needed.
      </p>
      <div className="admin-desk-card admin-desk-pad admin-welcome-card">
        <div className="admin-desk-kv">
          <span>Role</span>
          <strong>Admin</strong>
        </div>
        <div className="admin-desk-kv">
          <span>Security</span>
          <strong>2FA required</strong>
        </div>
      </div>
      {error ? <DeskAlert kind="error">{error}</DeskAlert> : null}
      {state.kind === "checking" || state.kind === "ready" ? (
        <p className="b2b-muted" role="status">
          Checking two-factor security…
        </p>
      ) : state.kind === "error" ? (
        <>
          <DeskAlert kind="error">{state.message}</DeskAlert>
          <button
            type="button"
            className="b2b-btn b2b-btn-gold b2b-btn-block"
            onClick={() => void check(true)}
          >
            Try again
          </button>
        </>
      ) : state.kind === "setup" ? (
        <>
          <p className="b2b-muted">
            Set up your authenticator app once. Admin Home opens after two-factor authentication —
            for security.
          </p>
          <button
            type="button"
            className="b2b-btn b2b-btn-gold b2b-btn-block"
            disabled={busy}
            onClick={() => void startEnroll()}
          >
            <ShieldCheck size={16} aria-hidden="true" /> Set Up Authenticator
          </button>
        </>
      ) : (
        <>
          {state.kind === "enroll" ? (
            <div className="admin-enroll">
              {/* Supabase returns the QR as an SVG data URI for this enrolment only. */}
              <img
                src={state.qrCode}
                alt="Scan this QR code with your authenticator app"
                width={180}
                height={180}
              />
              <p className="b2b-muted">
                Scan with your authenticator app, or enter this key manually:{" "}
                <strong>{state.secret}</strong>
              </p>
            </div>
          ) : null}
          <label className="capp-field">
            <span>Authenticator code</span>
            <input
              className="capp-input admin-code-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="• • • • • •"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            />
          </label>
          <button
            type="button"
            className="b2b-btn b2b-btn-gold b2b-btn-block"
            disabled={busy || !factorId}
            onClick={() => factorId && void verify(factorId)}
          >
            Open Admin Home
          </button>
        </>
      )}
      <div className="admin-desk-card admin-desk-pad admin-welcome-card">
        <div className="admin-desk-kv">
          <span>Requests</span>
          <strong>Customer + B2B</strong>
        </div>
        <div className="admin-desk-kv">
          <span>Payments</span>
          <strong>Verify advance / balance</strong>
        </div>
        <div className="admin-desk-kv">
          <span>Refunds</span>
          <strong>Dual approval</strong>
        </div>
      </div>
      <button type="button" className="b2b-btn b2b-btn-ghost" onClick={onSignOut}>
        <LogOut size={15} aria-hidden="true" /> Sign out
      </button>
      <p className="b2b-muted">One app — no separate website for admin.</p>
    </section>
  );
}

export const ADMIN_DESK_TABS: AdminDeskTab[] = [
  "home",
  "agents",
  "rates",
  "requests",
  "customers",
  "payments",
  "refunds",
  "pulse",
  "vouchers",
  "settings",
  "profile",
];

export function useAdminWaitingCounts(enabled: boolean) {
  const [counts, setCounts] = useState({ payments: 0, refunds: 0 });
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const countOnly = { count: "exact" as const, head: true };
    void Promise.all([
      customerDb.from("customer_payment_claims").select("id", countOnly).eq("status", "claimed"),
      customerDb.from("customer_refunds").select("id", countOnly).eq("status", "proposed"),
    ]).then(([payments, refunds]) => {
      if (!cancelled) setCounts({ payments: payments.count ?? 0, refunds: refunds.count ?? 0 });
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return useMemo(() => counts, [counts]);
}
