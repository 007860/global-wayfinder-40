import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CircleUserRound,
  ClipboardList,
  Home,
  Inbox,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  Radio,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Tags,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  isRecoveryPending,
  markRecoveryPending,
} from "@/lib/recovery-pending";
import { requestAuthEmail } from "@/lib/auth-email";
import { BrandLogo } from "@/components/BrandLogo";
import { EnableNotifications } from "@/components/b2b/EnableNotifications";
import {
  TurnstileWidget,
  turnstileEnabled,
  verifyTurnstileTokenClient,
  TURNSTILE_REQUIRED_MESSAGE,
  TURNSTILE_FAILED_MESSAGE,
} from "@/components/Turnstile";
import { PulseAdminTab } from "@/components/b2b/Pulse";
import {
  ADMIN_DESK_TABS,
  AdminBottomBar,
  AdminHomeDesk,
  AdminPaymentsDesk,
  AdminProfileDesk,
  AdminRefundsDesk,
  AdminWelcomeGate,
  useAdminWaitingCounts,
  type AdminDeskTab,
} from "@/components/b2b/AdminDesks";
import { CustomerAdminTab } from "@/components/customer/CustomerAdminTab";
import {
  notifyB2B,
  onB2BNotificationClick,
  playNotificationBeep,
  signOutB2B,
} from "@/lib/push";
import {
  B2B_AGENT_STATUS_LABELS,
  B2B_RATE_CATEGORIES,
  B2B_RATE_CATEGORY_LABELS,
  B2B_REQUEST_STATUS_LABELS,
  B2B_SERVICE_LABELS,
  B2B_WHATSAPP_DISPLAY,
  B2B_AGENT_SELECT,
  B2B_LIST_LIMIT,
  B2B_RATE_SELECT,
  B2B_WHATSAPP_LINK,
  b2bDb,
  ensureAgentProfile,
  fetchCurrentAgent,
  friendlyB2BError,
  readTabParam,
  scrollActiveTabIntoView,
  writeTabParam,
  formatDate,
  formatPrice,
  isB2BAdmin,
  requestSummaryLines,
} from "@/lib/b2b";
import type {
  B2BAgent,
  B2BAgentStatus,
  B2BRate,
  B2BRateCategory,
  B2BRequest,
  B2BRequestStatus,
  B2BRequestWithAgent,
} from "@/lib/b2b";

/* ------------------------------------------------------------------ */
/* Layout fix: see B2BPortal.tsx — styles.css defines `.b2b-section`   */
/* for the homepage promo band as a 2-column grid and the portal rule  */
/* never resets `display`, so admin sections inherited that grid and   */
/* squeezed content into one column. Force stacked block layout.       */
/* ------------------------------------------------------------------ */
const B2B_SECTION_STYLE = { display: "block" } as const;

/** Local today as yyyy-mm-dd (rate validity is a local calendar date). */
function todayLocalISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/* ------------------------------------------------------------------ */
/* Small shared pieces                                                 */
/* ------------------------------------------------------------------ */

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div className="b2b-field">
      <label className="b2b-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  );
}

function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
  return (
    <div className={`b2b-alert b2b-alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}

function Spinner({ label }: { label: string }) {
  return (
    <div className="b2b-loading" role="status" aria-live="polite">
      <span className="b2b-spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

/** Admin screens: fixed app shell in the installed app (re-audit B3),
 *  normal website wrap otherwise. */
function AdminScreen({
  appMode = false,
  children,
}: {
  appMode?: boolean;
  children: ReactNode;
}) {
  if (appMode) {
    return (
      <div className="b2b-app-shell">
        <header className="b2b-app-topbar">
          <a className="b2b-app-back" href="/b2b?app=1" aria-label="Back to Partner Portal">
            <ArrowLeft size={18} aria-hidden="true" /> Portal
          </a>
          <div className="b2b-app-topbar-text">
            <p className="b2b-eyebrow">AL BAHR HORIZON</p>
            <h1 className="b2b-app-topbar-title">B2B Admin</h1>
          </div>
        </header>
        <main className="b2b-app-scroll b2b-app-scroll-admin b2b-app-scroll-center">
          <div className="b2b-app-pane-in">{children}</div>
        </main>
      </div>
    );
  }
  return <div className="b2b-wrap">{children}</div>;
}

/* ------------------------------------------------------------------ */
/* Admin login / access screens                                        */
/* ------------------------------------------------------------------ */

function AdminLogin({ appMode = false }: { appMode?: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);

  // Turnstile gate (no-op until the env keys are set), verified
  // server-side before the direct browser -> Supabase auth call.
  async function passCaptcha(): Promise<boolean> {
    if (!turnstileEnabled) return true;
    if (!turnstileToken) {
      setError(TURNSTILE_REQUIRED_MESSAGE);
      return false;
    }
    const verified = await verifyTurnstileTokenClient(
      turnstileToken,
      "b2b-admin-login",
    );
    setTurnstileReset((n) => n + 1);
    if (!verified) setError(TURNSTILE_FAILED_MESSAGE);
    return verified;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    if (!(await passCaptcha())) {
      setBusy(false);
      return;
    }
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);
    if (signInError) {
      setError(friendlyB2BError(signInError, "Sign-in failed. Please check your email and password and try again."));
    }
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setError("Enter your admin email above first, then tap “Forgot password”.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    if (!(await passCaptcha())) {
      setBusy(false);
      return;
    }
    // Recovery links land on /b2b, which now has the set-new-password
    // form (M5); after saving, sign in here again.
    const via = await requestAuthEmail({ action: "recovery", email: email.trim() });
    if (via === "rate_limited") {
      setBusy(false);
      setError("Too many codes requested. Please wait a minute and try again.");
      return;
    }
    const { error: resetError } =
      via === "fallback"
        ? await supabase.auth.resetPasswordForEmail(email.trim(), {
            redirectTo: `${window.location.origin}/b2b`,
          })
        : { error: null };
    setBusy(false);
    if (resetError) {
      setError(friendlyB2BError(resetError, "Password reset email could not be sent. Please try again."));
    } else {
      setNotice(
        "If this email has an account, a reset code/link has been sent. Enter the code on the partner portal page (Forgot password), set a new password, then sign in here.",
      );
    }
  }

  return (
    <AdminScreen appMode={appMode}>
      <section className="b2b-status-screen b2b-admin-login">
        <div className="b2b-logo-plate b2b-logo-plate-sm">
          <BrandLogo />
        </div>
        <h1>
          <ShieldCheck size={24} aria-hidden="true" /> B2B Admin Panel
        </h1>
        <p className="b2b-muted">
          Sign in with the Al-Bahr admin account. Only approved admin
          accounts can open this panel.
        </p>
        <form className="b2b-form b2b-admin-login-form" onSubmit={handleSubmit}>
          <Field label="Admin email" htmlFor="b2b-admin-email">
            <input
              id="b2b-admin-email"
              className="b2b-input"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Admin email"
            />
          </Field>
          <Field label="Password" htmlFor="b2b-admin-password">
            <input
              id="b2b-admin-password"
              className="b2b-input"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
            />
          </Field>
          <TurnstileWidget
            action="b2b-admin-login"
            onToken={setTurnstileToken}
            resetSignal={turnstileReset}
          />
          {error ? <Alert kind="error">{error}</Alert> : null}
          {notice ? <Alert kind="success">{notice}</Alert> : null}
          <button type="submit" className="b2b-btn b2b-btn-gold b2b-btn-block" disabled={busy}>
            {busy ? "Signing in…" : "Sign in to Admin Panel"}
          </button>
          <div className="b2b-form-links">
            <button type="button" className="b2b-text-link" onClick={handleForgotPassword} disabled={busy}>
              Forgot password?
            </button>
          </div>
        </form>
        <p className="b2b-small b2b-muted">
          Admin access is granted in the database only (role = admin,
          status = approved). Registering on the partner portal never
          creates an admin account.
        </p>
      </section>
    </AdminScreen>
  );
}

function AccessDenied({
  agent,
  onSignOut,
  appMode = false,
}: {
  agent: B2BAgent;
  onSignOut: () => void;
  appMode?: boolean;
}) {
  return (
    <AdminScreen appMode={appMode}>
      <section className="b2b-status-screen">
        <span className="b2b-pill b2b-pill-rejected">
          <ShieldCheck size={14} aria-hidden="true" /> Admin access required
        </span>
        <h1>This account is not an admin</h1>
        <p>
          You are signed in as {agent.agency_name || agent.email || "a partner account"} (
          {B2B_AGENT_STATUS_LABELS[agent.status]}). The admin panel is only for
          approved Al-Bahr admin accounts.
        </p>
        <div className="b2b-status-actions">
          <a className="b2b-btn b2b-btn-gold" href={appMode ? "/b2b?app=1" : "/b2b"}>
            Go to Partner Portal
          </a>
          <button type="button" className="b2b-btn b2b-btn-ghost" onClick={onSignOut}>
            <LogOut size={15} aria-hidden="true" /> Sign out
          </button>
        </div>
      </section>
    </AdminScreen>
  );
}

/* ------------------------------------------------------------------ */
/* Agents tab                                                          */
/* ------------------------------------------------------------------ */

function AgentsTab({
  agents,
  currentAdminId,
  onChanged,
  setError,
  setNotice,
}: {
  agents: B2BAgent[];
  currentAdminId: string;
  onChanged: () => Promise<void>;
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<B2BAgentStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return agents.filter((agent) => {
      if (statusFilter !== "all" && agent.status !== statusFilter) return false;
      if (!q) return true;
      return [agent.agency_name, agent.owner_name, agent.city, agent.whatsapp, agent.email]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [agents, statusFilter, search]);

  async function setStatus(agent: B2BAgent, status: B2BAgentStatus) {
    // Never let an admin suspend/reject their own account (M10) — one
    // mobile mis-tap would lock them out with SQL-only recovery.
    if (agent.id === currentAdminId) {
      setError("You cannot change the status of your own admin account.");
      return;
    }
    const verb =
      status === "approved"
        ? agent.status === "suspended"
          ? "Reactivate"
          : "Approve"
        : status === "suspended"
          ? "Suspend"
          : "Reject";
    if (
      !window.confirm(
        `${verb} ${agent.agency_name || agent.email || "this agent"}?` +
          (status === "suspended"
            ? " They will immediately lose access to rates and the requirement desk."
            : status === "approved"
              ? " They will immediately get access to daily rates and the requirement desk."
              : ""),
      )
    ) {
      return;
    }
    setBusyId(agent.id);
    setError(null);
    setNotice(null);
    const patch: Record<string, unknown> = { status };
    if (status === "approved") {
      patch.approved_at = new Date().toISOString();
      patch.approved_by = currentAdminId;
    }
    const { data: updated, error } = await b2bDb
      .from("b2b_agents")
      .update(patch)
      .eq("id", agent.id)
      .select("id");
    setBusyId(null);
    if (error) {
      setError(friendlyB2BError(error, "Agent status could not be changed. Please try again."));
      return;
    }
    if (!updated || updated.length === 0) {
      setError("Agent status was not saved — the database did not accept the change. Please refresh and try again.");
      return;
    }
    setNotice(
      `${agent.agency_name} is now ${B2B_AGENT_STATUS_LABELS[status].toLowerCase()}.`,
    );
    await onChanged();
  }

  return (
    <div>
      <div className="b2b-toolbar">
        <div className="b2b-chip-row" role="group" aria-label="Agent status filter">
          {(["all", "pending", "approved", "rejected", "suspended"] as const).map((status) => (
            <button
              key={status}
              type="button"
              className={statusFilter === status ? "b2b-chip b2b-chip-active" : "b2b-chip"}
              onClick={() => setStatusFilter(status)}
            >
              {status === "all" ? "All Agents" : B2B_AGENT_STATUS_LABELS[status]}
            </button>
          ))}
        </div>
        <div className="b2b-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search agents"
            placeholder="Search agency, owner, city, WhatsApp…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="b2b-empty">
          <Users size={30} aria-hidden="true" />
          <h3>No agents found</h3>
          <p>No partner accounts match this filter yet.</p>
        </div>
      ) : (
        <>
          <p className="b2b-hint">
            Tip: swipe the table sideways on mobile to see Status and Actions.
          </p>
          <div className="b2b-table-wrap">
          <table className="b2b-table">
            <thead>
              <tr>
                <th>Agency</th>
                <th>Contact</th>
                <th>Documents</th>
                <th>Status</th>
                <th>Registered</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((agent) => (
                <tr key={agent.id}>
                  <td>
                    <strong>{agent.agency_name || "—"}</strong>
                    <span className="b2b-table-sub">
                      {agent.owner_name}
                      {agent.city ? ` · ${agent.city}` : ""}
                      {agent.role === "admin" ? " · ADMIN" : ""}
                    </span>
                  </td>
                  <td>
                    {agent.whatsapp ? (
                      <a
                        href={`https://wa.me/${agent.whatsapp.replace(/[^0-9]/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {agent.whatsapp}
                      </a>
                    ) : (
                      "—"
                    )}
                    <span className="b2b-table-sub">{agent.email ?? ""}</span>
                  </td>
                  <td>
                    <span className="b2b-table-sub">CNIC: {agent.cnic ?? "—"}</span>
                    <span className="b2b-table-sub">NTN: {agent.ntn ?? "—"}</span>
                    <span className="b2b-table-sub">DTS: {agent.dts_licence_no ?? "—"}</span>
                  </td>
                  <td>
                    <span className={`b2b-pill b2b-pill-${agent.status}`}>
                      {B2B_AGENT_STATUS_LABELS[agent.status]}
                    </span>
                  </td>
                  <td>{formatDate(agent.created_at)}</td>
                  <td>
                    {agent.id === currentAdminId ? (
                      <span className="b2b-pill b2b-pill-approved">You (admin)</span>
                    ) : (
                    <div className="b2b-row-actions">
                      {agent.status !== "approved" ? (
                        <button
                          type="button"
                          className="b2b-btn b2b-btn-gold b2b-btn-sm"
                          disabled={busyId === agent.id}
                          onClick={() => void setStatus(agent, "approved")}
                        >
                          {agent.status === "suspended" ? "Reactivate" : "Approve"}
                        </button>
                      ) : null}
                      {agent.status === "pending" ? (
                        <button
                          type="button"
                          className="b2b-btn b2b-btn-danger b2b-btn-sm"
                          disabled={busyId === agent.id}
                          onClick={() => void setStatus(agent, "rejected")}
                        >
                          Reject
                        </button>
                      ) : null}
                      {agent.status === "approved" ? (
                        <button
                          type="button"
                          className="b2b-btn b2b-btn-danger b2b-btn-sm"
                          disabled={busyId === agent.id}
                          onClick={() => void setStatus(agent, "suspended")}
                        >
                          Suspend
                        </button>
                      ) : null}
                    </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Daily rates manager                                                 */
/* ------------------------------------------------------------------ */

interface RateDraft {
  id: string;
  category: B2BRateCategory;
  title: string;
  subtitle: string;
  price: string;
  currency: string;
  unit_label: string;
  notes: string;
  sort_order: string;
  valid_from: string;
  valid_until: string;
  is_published: boolean;
  dirty: boolean;
}

function rateToDraft(rate: B2BRate): RateDraft {
  return {
    id: rate.id,
    category: rate.category,
    title: rate.title,
    subtitle: rate.subtitle ?? "",
    price: rate.price === null ? "" : String(rate.price),
    currency: rate.currency || "PKR",
    unit_label: rate.unit_label ?? "",
    notes: rate.notes ?? "",
    sort_order: String(rate.sort_order ?? 0),
    valid_from: rate.valid_from ?? "",
    valid_until: rate.valid_until ?? "",
    is_published: rate.is_published,
    dirty: false,
  };
}

function draftToPatch(draft: RateDraft): Record<string, unknown> {
  const price = draft.price.trim() === "" ? null : Number(draft.price);
  const sortOrder = Number.parseInt(draft.sort_order, 10);
  return {
    category: draft.category,
    title: draft.title.trim(),
    subtitle: draft.subtitle.trim() || null,
    price: price === null || Number.isNaN(price) || price <= 0 ? null : price,
    currency: draft.currency.trim().toUpperCase() || "PKR",
    unit_label: draft.unit_label.trim() || null,
    notes: draft.notes.trim() || null,
    sort_order: Number.isNaN(sortOrder) ? 0 : sortOrder,
    valid_from: draft.valid_from || null,
    valid_until: draft.valid_until || null,
  };
}

function RatesTab({
  rates,
  adminId,
  onChanged,
  setError,
  setNotice,
}: {
  rates: B2BRate[];
  adminId: string;
  onChanged: () => Promise<void>;
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}) {
  const [drafts, setDrafts] = useState<RateDraft[]>(() => rates.map(rateToDraft));
  const [categoryFilter, setCategoryFilter] = useState<B2BRateCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [newRate, setNewRate] = useState({
    category: "visit_visa" as B2BRateCategory,
    title: "",
    subtitle: "",
    price: "",
    currency: "PKR",
    unit_label: "",
    notes: "",
    valid_from: "",
    valid_until: "",
    sort_order: "0",
    is_published: true,
  });

  // Merge fresh rates into drafts without destroying unsaved edits (M9):
  // dirty rows keep the admin's typing, clean rows take server values,
  // new rates appear, deleted clean rows disappear.
  useEffect(() => {
    setDrafts((prev) => {
      const prevById = new Map(prev.map((d) => [d.id, d]));
      const merged = rates.map((rate) => {
        const existing = prevById.get(rate.id);
        return existing?.dirty ? existing : rateToDraft(rate);
      });
      const serverIds = new Set(rates.map((r) => r.id));
      for (const draft of prev) {
        if (draft.dirty && !serverIds.has(draft.id)) merged.push(draft);
      }
      return merged;
    });
  }, [rates]);

  const dirtyCount = drafts.filter((d) => d.dirty).length;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return drafts.filter((draft) => {
      if (categoryFilter !== "all" && draft.category !== categoryFilter) return false;
      if (!q) return true;
      return [draft.title, draft.subtitle, draft.notes]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [drafts, categoryFilter, search]);

  function updateDraft(id: string, patch: Partial<RateDraft>) {
    setDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, ...patch, dirty: true } : d)),
    );
  }

  function validateRateFields(fields: {
    title: string;
    price: string;
    currency?: string;
    valid_from: string;
    valid_until: string;
    is_published?: boolean;
  }): string | null {
    if (!fields.title.trim()) return "Rate title is required.";
    if (fields.price.trim() !== "") {
      const price = Number(fields.price);
      // 0 is not a price (minor 6): agents would see "PKR 0".
      if (Number.isNaN(price) || price <= 0) {
        return `Price for “${fields.title.trim()}” must be more than 0, or left blank for “Price on request”.`;
      }
    }
    if (fields.currency !== undefined && !/^[A-Za-z]{3}$/.test(fields.currency.trim())) {
      return `Currency for “${fields.title.trim()}” must be a 3-letter code, e.g. PKR.`;
    }
    if (fields.valid_from && fields.valid_until && fields.valid_until < fields.valid_from) {
      return `“${fields.title.trim()}”: valid-until date cannot be before valid-from date.`;
    }
    if (fields.is_published && fields.valid_until) {
      const today = todayLocalISO();
      if (fields.valid_until < today) {
        return `“${fields.title.trim()}” is published but its valid-until date has passed, so agents cannot see it. Extend the date or unpublish it first.`;
      }
    }
    return null;
  }

  async function saveDraft(draft: RateDraft): Promise<boolean> {
    const validationError = validateRateFields(draft);
    if (validationError) {
      setError(validationError);
      return false;
    }
    const { data: updated, error } = await b2bDb
      .from("b2b_rates")
      .update(draftToPatch(draft))
      .eq("id", draft.id)
      .select("id");
    if (error) {
      setError(friendlyB2BError(error, `Rate “${draft.title}” could not be saved. Please try again.`));
      return false;
    }
    if (!updated || updated.length === 0) {
      setError(`Rate “${draft.title}” was not saved — the database did not accept the change. Please refresh and try again.`);
      return false;
    }
    return true;
  }

  async function handleSaveRow(draft: RateDraft) {
    setBusy(true);
    setError(null);
    setNotice(null);
    const ok = await saveDraft(draft);
    setBusy(false);
    if (ok) {
      setDrafts((prev) => prev.map((d) => (d.id === draft.id ? { ...d, dirty: false } : d)));
      setNotice(`Saved “${draft.title}”.`);
      await onChanged();
    }
  }

  async function handleSaveAll() {
    setBusy(true);
    setError(null);
    setNotice(null);
    const dirty = drafts.filter((d) => d.dirty);
    const savedIds: string[] = [];
    const failedTitles: string[] = [];
    for (const draft of dirty) {
      // Attempt every row; only rows that actually saved lose their
      // dirty flag, failures stay editable and are reported (M9).
      const ok = await saveDraft(draft);
      if (ok) savedIds.push(draft.id);
      else failedTitles.push(draft.title.trim() || "(untitled)");
    }
    setBusy(false);
    if (savedIds.length > 0) {
      setDrafts((prev) =>
        prev.map((d) => (savedIds.includes(d.id) ? { ...d, dirty: false } : d)),
      );
    }
    if (failedTitles.length > 0) {
      setError(
        `Could not save: ${failedTitles.join(", ")}. Those edits are still here — fix and save again.` +
          (savedIds.length > 0 ? ` (${savedIds.length} other rate(s) saved.)` : ""),
      );
    } else if (savedIds.length > 0) {
      setNotice(`Saved ${savedIds.length} rate${savedIds.length === 1 ? "" : "s"}.`);
    }
    if (savedIds.length > 0) await onChanged();
  }

  async function handleTogglePublish(draft: RateDraft) {
    // Never flip publish state over unsaved edits (minor 6): the agent
    // would see the old saved values while the screen shows new ones.
    if (draft.dirty) {
      setError(`Save your changes to “${draft.title}” first, then publish/unpublish it.`);
      return;
    }
    if (!draft.is_published) {
      const validationError = validateRateFields({ ...draft, is_published: true });
      if (validationError) {
        setError(validationError);
        return;
      }
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const { data: updated, error } = await b2bDb
      .from("b2b_rates")
      .update({ is_published: !draft.is_published })
      .eq("id", draft.id)
      .select("id");
    setBusy(false);
    if (error) {
      setError(friendlyB2BError(error, "Publish state could not be changed. Please try again."));
      return;
    }
    if (!updated || updated.length === 0) {
      setError("Publish state was not saved — the database did not accept the change. Please refresh and try again.");
      return;
    }
    setDrafts((prev) =>
      prev.map((d) =>
        d.id === draft.id ? { ...d, is_published: !d.is_published } : d,
      ),
    );
    setNotice(
      draft.is_published
        ? `“${draft.title}” unpublished — agents no longer see it.`
        : `“${draft.title}” published — approved agents can see it now.`,
    );
    await onChanged();
  }

  async function handleDelete(draft: RateDraft) {
    if (!window.confirm(`Delete rate “${draft.title}”? This cannot be undone.`)) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const { data: deleted, error } = await b2bDb
      .from("b2b_rates")
      .delete()
      .eq("id", draft.id)
      .select("id");
    setBusy(false);
    if (error) {
      setError(friendlyB2BError(error, "Rate could not be deleted. Please try again."));
      return;
    }
    if (!deleted || deleted.length === 0) {
      setError("Rate was not deleted — the database did not accept the change. Please refresh and try again.");
      return;
    }
    setDrafts((prev) => prev.filter((d) => d.id !== draft.id));
    setNotice(`Deleted “${draft.title}”.`);
    await onChanged();
  }

  async function handleAddRate(event: FormEvent) {
    event.preventDefault();
    const validationError = validateRateFields(newRate);
    if (validationError) {
      setError(validationError);
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const price = newRate.price.trim() === "" ? null : Number(newRate.price);
    const sortOrder = Number.parseInt(newRate.sort_order, 10);
    const { data: inserted, error } = await b2bDb.from("b2b_rates").insert({
      category: newRate.category,
      title: newRate.title.trim(),
      subtitle: newRate.subtitle.trim() || null,
      price: price === null || Number.isNaN(price) || price <= 0 ? null : price,
      currency: newRate.currency.trim().toUpperCase() || "PKR",
      unit_label: newRate.unit_label.trim() || null,
      notes: newRate.notes.trim() || null,
      valid_from: newRate.valid_from || null,
      valid_until: newRate.valid_until || null,
      sort_order: Number.isNaN(sortOrder) ? 0 : sortOrder,
      is_published: newRate.is_published,
      created_by: adminId,
    }).select("id");
    setBusy(false);
    if (error) {
      setError(friendlyB2BError(error, "Rate could not be added. Please check the details and try again."));
      return;
    }
    if (!inserted || inserted.length === 0) {
      setError("Rate was not added — the database did not accept it. Please refresh and try again.");
      return;
    }
    setNotice(
      newRate.is_published
        ? `Rate “${newRate.title.trim()}” added and published.`
        : `Rate “${newRate.title.trim()}” added as draft.`,
    );
    setNewRate((prev) => ({ ...prev, title: "", subtitle: "", price: "", notes: "" }));
    await onChanged();
  }

  return (
    <div>
      <Alert kind="info">
        Visit Visa rates are published from the official Al-Bahr rate poster.
        Edit any rate here to set B2B net pricing; changes show to approved
        agents immediately after saving.
      </Alert>

      <form className="b2b-card b2b-form" onSubmit={handleAddRate}>
        <h3 className="b2b-card-title">
          <Plus size={17} aria-hidden="true" /> Add a daily rate
        </h3>
        <div className="b2b-form-grid b2b-form-grid-3">
          <Field label="Category *" htmlFor="b2b-rate-new-category">
            <select
              id="b2b-rate-new-category"
              className="b2b-select"
              required
              value={newRate.category}
              onChange={(e) =>
                setNewRate((p) => ({ ...p, category: e.target.value as B2BRateCategory }))
              }
            >
              {B2B_RATE_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Title *" htmlFor="b2b-rate-new-title">
            <input
              id="b2b-rate-new-title"
              className="b2b-input"
              required
              value={newRate.title}
              onChange={(e) => setNewRate((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Malaysia Visit Visa"
            />
          </Field>
          <Field label="Subtitle" htmlFor="b2b-rate-new-subtitle">
            <input
              id="b2b-rate-new-subtitle"
              className="b2b-input"
              value={newRate.subtitle}
              onChange={(e) => setNewRate((p) => ({ ...p, subtitle: e.target.value }))}
              placeholder="e.g. eVisa · 30 days"
            />
          </Field>
          <Field label="Price (blank = on request)" htmlFor="b2b-rate-new-price">
            <input
              id="b2b-rate-new-price"
              className="b2b-input"
              type="number"
              min={1}
              step="any"
              value={newRate.price}
              onChange={(e) => setNewRate((p) => ({ ...p, price: e.target.value }))}
              placeholder="Blank = on request"
            />
          </Field>
          <Field label="Currency" htmlFor="b2b-rate-new-currency">
            <input
              id="b2b-rate-new-currency"
              className="b2b-input"
              maxLength={3}
              value={newRate.currency}
              onChange={(e) =>
                setNewRate((p) => ({ ...p, currency: e.target.value.toUpperCase() }))
              }
            />
          </Field>
          <Field label="Unit label" htmlFor="b2b-rate-new-unit">
            <input
              id="b2b-rate-new-unit"
              className="b2b-input"
              value={newRate.unit_label}
              onChange={(e) => setNewRate((p) => ({ ...p, unit_label: e.target.value }))}
              placeholder="per person / per passport…"
            />
          </Field>
          <Field label="Valid from" htmlFor="b2b-rate-new-from">
            <input
              id="b2b-rate-new-from"
              className="b2b-input"
              type="date"
              value={newRate.valid_from}
              onChange={(e) => setNewRate((p) => ({ ...p, valid_from: e.target.value }))}
            />
          </Field>
          <Field label="Valid until" htmlFor="b2b-rate-new-until">
            <input
              id="b2b-rate-new-until"
              className="b2b-input"
              type="date"
              value={newRate.valid_until}
              onChange={(e) => setNewRate((p) => ({ ...p, valid_until: e.target.value }))}
            />
          </Field>
          <Field label="Sort order" htmlFor="b2b-rate-new-sort">
            <input
              id="b2b-rate-new-sort"
              className="b2b-input"
              type="number"
              value={newRate.sort_order}
              onChange={(e) => setNewRate((p) => ({ ...p, sort_order: e.target.value }))}
            />
          </Field>
        </div>
        <Field label="Notes" htmlFor="b2b-rate-new-notes">
          <textarea
            id="b2b-rate-new-notes"
            className="b2b-textarea"
            rows={2}
            value={newRate.notes}
            onChange={(e) => setNewRate((p) => ({ ...p, notes: e.target.value }))}
            placeholder="Conditions, inclusions, processing time…"
          />
        </Field>
        <label className="b2b-checkbox">
          <input
            type="checkbox"
            checked={newRate.is_published}
            onChange={(e) => setNewRate((p) => ({ ...p, is_published: e.target.checked }))}
          />
          Publish immediately (approved agents will see this rate)
        </label>
        <button type="submit" className="b2b-btn b2b-btn-gold" disabled={busy}>
          <Plus size={15} aria-hidden="true" /> {busy ? "Adding…" : "Add Rate"}
        </button>
      </form>

      <div className="b2b-toolbar">
        <div className="b2b-chip-row" role="group" aria-label="Rate category filter">
          <button
            type="button"
            className={categoryFilter === "all" ? "b2b-chip b2b-chip-active" : "b2b-chip"}
            onClick={() => setCategoryFilter("all")}
          >
            All Rates
          </button>
          {B2B_RATE_CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              className={categoryFilter === cat.value ? "b2b-chip b2b-chip-active" : "b2b-chip"}
              onClick={() => setCategoryFilter(cat.value)}
            >
              {cat.label}
            </button>
          ))}
        </div>
        <div className="b2b-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search rates"
            placeholder="Search rates…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="b2b-btn b2b-btn-navy"
          disabled={busy || dirtyCount === 0}
          onClick={() => void handleSaveAll()}
        >
          <Save size={15} aria-hidden="true" /> Save all changes
          {dirtyCount > 0 ? ` (${dirtyCount})` : ""}
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="b2b-empty">
          <Tags size={30} aria-hidden="true" />
          <h3>No rates found</h3>
          <p>Add the first daily rate using the form above.</p>
        </div>
      ) : (
        <div className="b2b-rate-admin-list">
          {visible.map((draft) => (
            <article key={draft.id} className="b2b-card b2b-rate-admin-card">
              <div className="b2b-rate-admin-top">
                <span className="b2b-pill b2b-pill-category">
                  {B2B_RATE_CATEGORY_LABELS[draft.category]}
                </span>
                <span
                  className={`b2b-pill ${draft.is_published ? "b2b-pill-approved" : "b2b-pill-pending"}`}
                >
                  {draft.is_published ? "Published" : "Draft"}
                </span>
                {draft.dirty ? <span className="b2b-pill b2b-pill-quoted">Unsaved changes</span> : null}
                {draft.is_published &&
                draft.valid_until &&
                draft.valid_until < todayLocalISO() ? (
                  <span className="b2b-pill b2b-pill-rejected">
                    Expired — agents cannot see this rate
                  </span>
                ) : null}
                {draft.is_published &&
                draft.valid_from &&
                draft.valid_from > todayLocalISO() ? (
                  <span className="b2b-pill b2b-pill-pending">
                    Starts {formatDate(draft.valid_from)} — not visible yet
                  </span>
                ) : null}
                <span className="b2b-small b2b-muted">
                  {formatPrice(
                    draft.price.trim() === "" ? null : Number(draft.price),
                    draft.currency,
                  )}
                  {draft.unit_label ? ` / ${draft.unit_label}` : ""}
                </span>
              </div>

              <div className="b2b-form-grid b2b-form-grid-3">
                <Field label="Category" htmlFor={`b2b-rate-cat-${draft.id}`}>
                  <select
                    id={`b2b-rate-cat-${draft.id}`}
                    className="b2b-select"
                    value={draft.category}
                    onChange={(e) =>
                      updateDraft(draft.id, { category: e.target.value as B2BRateCategory })
                    }
                  >
                    {B2B_RATE_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Title" htmlFor={`b2b-rate-title-${draft.id}`}>
                  <input
                    id={`b2b-rate-title-${draft.id}`}
                    className="b2b-input"
                    value={draft.title}
                    onChange={(e) => updateDraft(draft.id, { title: e.target.value })}
                  />
                </Field>
                <Field label="Subtitle" htmlFor={`b2b-rate-sub-${draft.id}`}>
                  <input
                    id={`b2b-rate-sub-${draft.id}`}
                    className="b2b-input"
                    value={draft.subtitle}
                    onChange={(e) => updateDraft(draft.id, { subtitle: e.target.value })}
                  />
                </Field>
                <Field label="Price (blank = on request)" htmlFor={`b2b-rate-price-${draft.id}`}>
                  <input
                    id={`b2b-rate-price-${draft.id}`}
                    className="b2b-input"
                    type="number"
                    min={1}
                    step="any"
                    value={draft.price}
                    onChange={(e) => updateDraft(draft.id, { price: e.target.value })}
                  />
                </Field>
                <Field label="Currency" htmlFor={`b2b-rate-cur-${draft.id}`}>
                  <input
                    id={`b2b-rate-cur-${draft.id}`}
                    className="b2b-input"
                    maxLength={3}
                    value={draft.currency}
                    onChange={(e) =>
                      updateDraft(draft.id, { currency: e.target.value.toUpperCase() })
                    }
                  />
                </Field>
                <Field label="Unit label" htmlFor={`b2b-rate-unit-${draft.id}`}>
                  <input
                    id={`b2b-rate-unit-${draft.id}`}
                    className="b2b-input"
                    value={draft.unit_label}
                    onChange={(e) => updateDraft(draft.id, { unit_label: e.target.value })}
                  />
                </Field>
                <Field label="Valid from" htmlFor={`b2b-rate-from-${draft.id}`}>
                  <input
                    id={`b2b-rate-from-${draft.id}`}
                    className="b2b-input"
                    type="date"
                    value={draft.valid_from}
                    onChange={(e) => updateDraft(draft.id, { valid_from: e.target.value })}
                  />
                </Field>
                <Field label="Valid until" htmlFor={`b2b-rate-until-${draft.id}`}>
                  <input
                    id={`b2b-rate-until-${draft.id}`}
                    className="b2b-input"
                    type="date"
                    value={draft.valid_until}
                    onChange={(e) => updateDraft(draft.id, { valid_until: e.target.value })}
                  />
                </Field>
                <Field label="Sort order" htmlFor={`b2b-rate-sort-${draft.id}`}>
                  <input
                    id={`b2b-rate-sort-${draft.id}`}
                    className="b2b-input"
                    type="number"
                    value={draft.sort_order}
                    onChange={(e) => updateDraft(draft.id, { sort_order: e.target.value })}
                  />
                </Field>
              </div>
              <Field label="Notes" htmlFor={`b2b-rate-notes-${draft.id}`}>
                <textarea
                  id={`b2b-rate-notes-${draft.id}`}
                  className="b2b-textarea"
                  rows={2}
                  value={draft.notes}
                  onChange={(e) => updateDraft(draft.id, { notes: e.target.value })}
                />
              </Field>

              <div className="b2b-row-actions">
                <button
                  type="button"
                  className="b2b-btn b2b-btn-gold b2b-btn-sm"
                  disabled={busy || !draft.dirty}
                  onClick={() => void handleSaveRow(draft)}
                >
                  <Save size={14} aria-hidden="true" /> Save
                </button>
                <button
                  type="button"
                  className="b2b-btn b2b-btn-ghost b2b-btn-sm"
                  disabled={busy}
                  onClick={() => void handleTogglePublish(draft)}
                >
                  {draft.is_published ? "Unpublish" : "Publish"}
                </button>
                <button
                  type="button"
                  className="b2b-btn b2b-btn-danger b2b-btn-sm"
                  disabled={busy}
                  onClick={() => void handleDelete(draft)}
                >
                  <Trash2 size={14} aria-hidden="true" /> Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Requests inbox                                                      */
/* ------------------------------------------------------------------ */

interface QuoteDraft {
  status: B2BRequestStatus;
  quote_amount: string;
  quote_currency: string;
  quote_text: string;
  dirty?: boolean;
}

function RequestsTab({
  requests,
  onChanged,
  setError,
  setNotice,
}: {
  requests: B2BRequestWithAgent[];
  onChanged: () => Promise<void>;
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}) {
  const [statusFilter, setStatusFilter] = useState<B2BRequestStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, QuoteDraft>>({});

  function draftFor(request: B2BRequestWithAgent): QuoteDraft {
    const draft = drafts[request.id];
    // Only an actually-edited draft overrides server values; otherwise the
    // form always shows the latest saved quote (no stale drafts).
    if (draft?.dirty) return draft;
    return {
      status: request.status,
      quote_amount: request.quote_amount === null ? "" : String(request.quote_amount),
      quote_currency: request.quote_currency ?? "PKR",
      quote_text: request.quote_text ?? "",
    };
  }

  function updateDraft(request: B2BRequestWithAgent, patch: Partial<QuoteDraft>) {
    setDrafts((prev) => ({
      ...prev,
      [request.id]: { ...draftFor(request), ...patch, dirty: true },
    }));
  }

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((request) => {
      if (statusFilter !== "all" && request.status !== statusFilter) return false;
      if (!q) return true;
      return [
        request.title,
        request.agent?.agency_name,
        request.agent?.city,
        B2B_SERVICE_LABELS[request.service_type],
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [requests, statusFilter, search]);

  async function handleSave(request: B2BRequestWithAgent) {
    const draft = draftFor(request);
    const amount =
      draft.quote_amount.trim() === "" ? null : Number(draft.quote_amount);
    const currency = draft.quote_currency.trim().toUpperCase() || "PKR";
    const quoteText = draft.quote_text.trim() || null;
    const hasQuote = Boolean(quoteText) || (amount !== null && amount > 0);
    // Quote validation (M11 + re-audit minor 5).
    if (amount !== null && (Number.isNaN(amount) || amount <= 0)) {
      setError("Quote amount must be more than 0, or left blank if you are only sending a message.");
      return;
    }
    if (!/^[A-Z]{3}$/.test(currency)) {
      setError("Quote currency must be a 3-letter code, e.g. PKR, USD or AED.");
      return;
    }
    if (quoteText && quoteText.length > 4000) {
      setError("Quote message is too long. Please shorten it and try again.");
      return;
    }
    if (
      (draft.status === "quoted" ||
        draft.status === "confirmed" ||
        draft.status === "completed") &&
      !hasQuote
    ) {
      setError(
        `Enter a quote amount or a quote message before marking this request ${B2B_REQUEST_STATUS_LABELS[draft.status]}.`,
      );
      return;
    }
    if (draft.status === "pending" && hasQuote) {
      // A quote left on a pending request would show to the agent with
      // no quoted status/reminders. Make the admin choose explicitly.
      setError(
        "This request still has a quote. Choose Quoted to send it, or clear the quote amount and message to keep it Pending.",
      );
      return;
    }
    if (
      (draft.status === "cancelled" || draft.status === "completed") &&
      draft.status !== request.status &&
      !window.confirm(
        `Mark “${request.title}” as ${B2B_REQUEST_STATUS_LABELS[draft.status]}? The agent will see this status in their portal.`,
      )
    ) {
      return;
    }
    setBusyId(request.id);
    setError(null);
    setNotice(null);
    const patch: Record<string, unknown> = {
      status: draft.status,
      quote_amount: amount === null || Number.isNaN(amount) ? null : amount,
      quote_currency: currency,
      quote_text: quoteText,
      // Saving a quote/status means the admin has seen this request —
      // never send the admin reminders for their own quoted request.
      admin_seen_at: request.admin_seen_at ?? new Date().toISOString(),
    };
    // Currency-only changes are quote changes too (minor 5).
    const quoteChanged =
      quoteText !== request.quote_text ||
      patch.quote_amount !== request.quote_amount ||
      currency !== (request.quote_currency ?? "PKR").trim().toUpperCase();
    const actionableStatus =
      draft.status === "quoted" || draft.status === "confirmed";
    const freshQuote =
      hasQuote &&
      (quoteChanged ||
        !request.quoted_at ||
        (actionableStatus &&
          request.status !== "quoted" &&
          request.status !== "confirmed"));
    if (freshQuote && actionableStatus) {
      patch.quoted_at = new Date().toISOString();
      // A fresh/updated quote is unseen again — badge + reminders restart.
      // (Immediate notify sends never reset the count; only a genuinely
      // new quote does, here.)
      patch.agent_seen_at = null;
      patch.agent_reminder_count = 0;
      patch.agent_last_notified_at = null;
    } else if (freshQuote && quoteChanged) {
      patch.quoted_at = new Date().toISOString();
    }
    const { data: updated, error } = await b2bDb
      .from("b2b_requests")
      .update(patch)
      .eq("id", request.id)
      .select("id");
    setBusyId(null);
    if (error) {
      setError(friendlyB2BError(error, "Quote could not be saved. Please try again."));
      return;
    }
    if (!updated || updated.length === 0) {
      setError("Quote was not saved — the database did not accept the change. Please refresh and try again.");
      return;
    }
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[request.id];
      return next;
    });
    // Push-notify the agent right away (fire-and-forget). The dedupe key
    // identifies this exact quote, so a changed quote re-notifies while
    // a replayed save of the same quote does not (B7 client throttle).
    if (actionableStatus && freshQuote) {
      notifyB2B(
        "quote",
        request.id,
        `${patch.quote_amount ?? ""}|${currency}|${quoteText ?? ""}`,
      );
    }
    setNotice(
      `Request “${request.title}” updated to ${B2B_REQUEST_STATUS_LABELS[draft.status]}. The agent sees this in their portal.`,
    );
    await onChanged();
  }

  return (
    <div>
      <div className="b2b-toolbar">
        <div className="b2b-chip-row" role="group" aria-label="Request status filter">
          {(["all", "pending", "quoted", "confirmed", "completed", "cancelled"] as const).map(
            (status) => (
              <button
                key={status}
                type="button"
                className={statusFilter === status ? "b2b-chip b2b-chip-active" : "b2b-chip"}
                onClick={() => setStatusFilter(status)}
              >
                {status === "all" ? "All Requests" : B2B_REQUEST_STATUS_LABELS[status]}
              </button>
            ),
          )}
        </div>
        <div className="b2b-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search requests"
            placeholder="Search agency, service, title…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="b2b-empty">
          <Inbox size={30} aria-hidden="true" />
          <h3>No requests found</h3>
          <p>Agent requirements will appear here as soon as partners send them.</p>
        </div>
      ) : (
        <div className="b2b-request-list">
          {visible.map((request) => {
            const draft = draftFor(request);
            return (
              <article key={request.id} className="b2b-request-card">
                <div className="b2b-request-top">
                  <div>
                    <span className="b2b-pill b2b-pill-category">
                      {B2B_SERVICE_LABELS[request.service_type]}
                    </span>
                    <h3>{request.title}</h3>
                    <p className="b2b-small b2b-muted">
                      <Building2 size={13} aria-hidden="true" />{" "}
                      {request.agent?.agency_name ?? "Unknown agency"}
                      {request.agent?.city ? ` · ${request.agent.city}` : ""}
                      {request.agent?.whatsapp ? (
                        <>
                          {" · "}
                          <a
                            href={`https://wa.me/${request.agent.whatsapp.replace(/[^0-9]/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {request.agent.whatsapp}
                          </a>
                        </>
                      ) : null}
                      {" · Sent "}
                      {formatDate(request.created_at)}
                    </p>
                  </div>
                  <span className={`b2b-pill b2b-pill-${request.status}`}>
                    {B2B_REQUEST_STATUS_LABELS[request.status]}
                  </span>
                </div>

                {requestSummaryLines(request).length > 0 ? (
                  <ul className="b2b-summary-list">
                    {requestSummaryLines(request).map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                ) : null}
                {request.notes ? (
                  <p className="b2b-request-notes">Agent notes: {request.notes}</p>
                ) : null}
                {request.quote_amount !== null && request.quote_amount > 0 ? (
                  <p className="b2b-small b2b-muted">
                    Current quote:{" "}
                    {formatPrice(request.quote_amount, request.quote_currency ?? "PKR")}
                    {request.quoted_at ? ` · quoted ${formatDate(request.quoted_at)}` : ""}
                  </p>
                ) : null}

                <div className="b2b-form-grid b2b-form-grid-3">
                  <Field label="Status" htmlFor={`b2b-req-status-${request.id}`}>
                    <select
                      id={`b2b-req-status-${request.id}`}
                      className="b2b-select"
                      value={draft.status}
                      onChange={(e) =>
                        updateDraft(request, { status: e.target.value as B2BRequestStatus })
                      }
                    >
                      {(Object.keys(B2B_REQUEST_STATUS_LABELS) as B2BRequestStatus[]).map(
                        (status) => (
                          <option key={status} value={status}>
                            {B2B_REQUEST_STATUS_LABELS[status]}
                          </option>
                        ),
                      )}
                    </select>
                  </Field>
                  <Field label="Quote amount" htmlFor={`b2b-req-amount-${request.id}`}>
                    <input
                      id={`b2b-req-amount-${request.id}`}
                      className="b2b-input"
                      type="number"
                      min={1}
                      step="any"
                      value={draft.quote_amount}
                      onChange={(e) => updateDraft(request, { quote_amount: e.target.value })}
                      placeholder="e.g. 125000"
                    />
                  </Field>
                  <Field label="Quote currency" htmlFor={`b2b-req-currency-${request.id}`}>
                    <input
                      id={`b2b-req-currency-${request.id}`}
                      className="b2b-input"
                      maxLength={3}
                      value={draft.quote_currency}
                      onChange={(e) =>
                        updateDraft(request, {
                          quote_currency: e.target.value.toUpperCase(),
                        })
                      }
                    />
                  </Field>
                </div>
                <Field label="Quote message to agent" htmlFor={`b2b-req-quote-${request.id}`}>
                  <textarea
                    id={`b2b-req-quote-${request.id}`}
                    className="b2b-textarea"
                    rows={3}
                    maxLength={4000}
                    value={draft.quote_text}
                    onChange={(e) => updateDraft(request, { quote_text: e.target.value })}
                    placeholder="Fare / package details, validity, payment instructions…"
                  />
                </Field>
                <button
                  type="button"
                  className="b2b-btn b2b-btn-gold b2b-btn-sm"
                  disabled={busyId === request.id}
                  onClick={() => void handleSave(request)}
                >
                  <Save size={14} aria-hidden="true" />{" "}
                  {busyId === request.id ? "Saving…" : "Save quote / status"}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Settings desk (app_settings, unified-app-v8.sql)                    */
/* Published rows are publicly readable by the customer app;          */
/* unpublished rows are admin-only. Payment fields start blank and    */
/* unpublished — the company account does not exist yet, so nothing   */
/* here is ever pre-filled or invented.                               */
/* ------------------------------------------------------------------ */

interface AppSettingRow {
  key: string;
  value: unknown;
  is_published: boolean;
  description: string | null;
  updated_at: string | null;
}

const CORE_SETTING_KEYS = [
  "advance_per_person_pkr",
  "ziyarat_price_sar",
  "refund_policy_text",
  "payment_bank_name",
  "payment_account_title",
  "payment_account_number",
  "payment_iban",
  "payment_raast_id",
  "announcement_text",
] as const;
type CoreSettingKey = (typeof CORE_SETTING_KEYS)[number];

const PAYMENT_SETTING_KEYS: CoreSettingKey[] = [
  "payment_bank_name",
  "payment_account_title",
  "payment_account_number",
  "payment_iban",
  "payment_raast_id",
];

type SettingDraft = { value: string; published: boolean };
type CoreDrafts = Record<CoreSettingKey, SettingDraft>;

function emptyCoreDrafts(): CoreDrafts {
  return Object.fromEntries(
    CORE_SETTING_KEYS.map((key) => [key, { value: "", published: false }]),
  ) as CoreDrafts;
}

function settingValueToText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  return JSON.stringify(value);
}

/** Custom values: JSON when it clearly is JSON, plain text otherwise. */
function parseCustomSettingValue(text: string): unknown {
  const trimmed = text.trim();
  if (/^[{["]/.test(trimmed) || /^-?\d/.test(trimmed) || /^(true|false|null)$/.test(trimmed)) {
    try {
      return JSON.parse(trimmed) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

function SettingsTab({
  adminUserId,
  onOpenRates,
  setError,
  setNotice,
}: {
  adminUserId: string;
  onOpenRates: () => void;
  setError: (msg: string | null) => void;
  setNotice: (msg: string | null) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [core, setCore] = useState<CoreDrafts>(emptyCoreDrafts);
  const [coreSnapshot, setCoreSnapshot] = useState("");
  const [customRows, setCustomRows] = useState<AppSettingRow[]>([]);
  const [customDrafts, setCustomDrafts] = useState<Record<string, SettingDraft>>({});
  const [newSetting, setNewSetting] = useState({ key: "", value: "", published: false });

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await b2bDb
      .from("app_settings")
      .select("key, value, is_published, description, updated_at")
      .order("key", { ascending: true });
    setLoading(false);
    if (error) {
      const code = (error as { code?: string }).code ?? "";
      if (
        code === "42P01" ||
        code === "PGRST205" ||
        /app_settings/.test(error.message ?? "")
      ) {
        // Migration not applied yet — honest state, no fake defaults.
        setUnavailable(true);
        return;
      }
      setError(friendlyB2BError(error, "Settings could not be loaded. Please tap Reload."));
      return;
    }
    setUnavailable(false);
    const rows = (data ?? []) as AppSettingRow[];
    const nextCore = emptyCoreDrafts();
    const nextCustom: AppSettingRow[] = [];
    const nextCustomDrafts: Record<string, SettingDraft> = {};
    for (const row of rows) {
      if ((CORE_SETTING_KEYS as readonly string[]).includes(row.key)) {
        nextCore[row.key as CoreSettingKey] = {
          value: settingValueToText(row.value),
          published: row.is_published,
        };
      } else {
        nextCustom.push(row);
        nextCustomDrafts[row.key] = {
          value: settingValueToText(row.value),
          published: row.is_published,
        };
      }
    }
    setCore(nextCore);
    setCoreSnapshot(JSON.stringify(nextCore));
    setCustomRows(nextCustom);
    setCustomDrafts(nextCustomDrafts);
  }, [setError]);

  useEffect(() => {
    void load();
  }, [load]);

  const coreDirty = JSON.stringify(core) !== coreSnapshot;

  function updateCore(key: CoreSettingKey, patch: Partial<SettingDraft>) {
    setCore((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  }

  function validateCore(): string | null {
    const advance = core.advance_per_person_pkr.value.trim();
    if (advance === "" || Number.isNaN(Number(advance)) || Number(advance) <= 0) {
      return "Advance per person must be a PKR amount more than 0.";
    }
    const ziyarat = core.ziyarat_price_sar.value.trim();
    if (ziyarat !== "" && (Number.isNaN(Number(ziyarat)) || Number(ziyarat) < 0)) {
      return "Ziyarat price must be a SAR amount of 0 or more, or left blank until it is set.";
    }
    const iban = core.payment_iban.value.replace(/\s+/g, "").toUpperCase();
    if (iban !== "" && !/^PK\d{2}[A-Z0-9]{4}\d{16}$/.test(iban)) {
      return "IBAN does not look like a valid Pakistani IBAN (PK + 22 characters). Check it before saving — customers will pay to this account.";
    }
    if (core.refund_policy_text.value.length > 4000) {
      return "Refund policy text is too long (max 4000 characters).";
    }
    if (core.announcement_text.value.length > 500) {
      return "Announcement text is too long (max 500 characters).";
    }
    for (const key of PAYMENT_SETTING_KEYS) {
      if (core[key].value.trim().length > 200) {
        return "Payment account fields must be 200 characters or less.";
      }
    }
    return null;
  }

  async function handleSaveCore() {
    const validationError = validateCore();
    if (validationError) {
      setError(validationError);
      return;
    }
    // Publishing filled payment details is the moment customers start
    // paying into that account — force a deliberate double-check.
    const publishingPayment = PAYMENT_SETTING_KEYS.some(
      (key) => core[key].published && core[key].value.trim() !== "",
    );
    if (
      publishingPayment &&
      !window.confirm(
        "You are publishing payment account details. Customers will see and pay to this account. Have you checked every digit against the bank document?",
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const rows = CORE_SETTING_KEYS.map((key) => {
      const draft = core[key];
      const text = draft.value.trim();
      const value: unknown =
        key === "advance_per_person_pkr"
          ? Number(text)
          : key === "ziyarat_price_sar"
            ? text === ""
              ? null
              : Number(text)
            : key === "payment_iban"
              ? text.replace(/\s+/g, "").toUpperCase()
              : draft.value;
      return {
        key,
        value,
        is_published: draft.published,
        updated_by: adminUserId,
      };
    });
    const { data: saved, error } = await b2bDb
      .from("app_settings")
      .upsert(rows, { onConflict: "key" })
      .select("key");
    setBusy(false);
    if (error) {
      setError(friendlyB2BError(error, "Settings could not be saved. Please try again."));
      return;
    }
    if (!saved || saved.length !== rows.length) {
      setError("Settings were not fully saved — the database did not accept every row. Please reload and check.");
      return;
    }
    setNotice("Settings saved. Published values are now live in the app.");
    await load();
  }

  async function handleAddCustom(event: FormEvent) {
    event.preventDefault();
    const key = newSetting.key.trim().toLowerCase();
    if (!/^[a-z][a-z0-9_]{1,63}$/.test(key)) {
      setError("Setting key must start with a letter and use only lowercase letters, numbers and underscores (max 64).");
      return;
    }
    if ((CORE_SETTING_KEYS as readonly string[]).includes(key)) {
      setError(`“${key}” is a built-in setting — edit it in the form above.`);
      return;
    }
    if (customRows.some((row) => row.key === key)) {
      setError(`Setting “${key}” already exists — edit it in the list below.`);
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const { data: inserted, error } = await b2bDb
      .from("app_settings")
      .insert({
        key,
        value: parseCustomSettingValue(newSetting.value),
        is_published: newSetting.published,
        updated_by: adminUserId,
      })
      .select("key");
    setBusy(false);
    if (error) {
      setError(friendlyB2BError(error, "Setting could not be added. Please try again."));
      return;
    }
    if (!inserted || inserted.length === 0) {
      setError("Setting was not added — the database did not accept it. Please reload and try again.");
      return;
    }
    setNewSetting({ key: "", value: "", published: false });
    setNotice(`Setting “${key}” added.`);
    await load();
  }

  async function handleSaveCustom(row: AppSettingRow) {
    const draft = customDrafts[row.key];
    if (!draft) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const { data: updated, error } = await b2bDb
      .from("app_settings")
      .update({
        value: parseCustomSettingValue(draft.value),
        is_published: draft.published,
        updated_by: adminUserId,
      })
      .eq("key", row.key)
      .select("key");
    setBusy(false);
    if (error) {
      setError(friendlyB2BError(error, `Setting “${row.key}” could not be saved.`));
      return;
    }
    if (!updated || updated.length === 0) {
      setError(`Setting “${row.key}” was not saved — please reload and try again.`);
      return;
    }
    setNotice(`Setting “${row.key}” saved.`);
    await load();
  }

  async function handleDeleteCustom(row: AppSettingRow) {
    if (!window.confirm(`Delete setting “${row.key}”? The app will stop receiving this value.`)) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const { data: deleted, error } = await b2bDb
      .from("app_settings")
      .delete()
      .eq("key", row.key)
      .select("key");
    setBusy(false);
    if (error) {
      setError(friendlyB2BError(error, `Setting “${row.key}” could not be deleted.`));
      return;
    }
    if (!deleted || deleted.length === 0) {
      setError(`Setting “${row.key}” was not deleted — please reload and try again.`);
      return;
    }
    setNotice(`Setting “${row.key}” deleted.`);
    await load();
  }

  function publishToggle(key: CoreSettingKey, label: string) {
    return (
      <label className="b2b-checkbox">
        <input
          type="checkbox"
          checked={core[key].published}
          onChange={(e) => updateCore(key, { published: e.target.checked })}
        />
        Published — {label}
      </label>
    );
  }

  if (loading) return <Spinner label="Loading settings…" />;

  if (unavailable) {
    return (
      <div>
        <Alert kind="info">
          The Settings desk table (<code>app_settings</code>) is not in the
          database yet. Apply <code>supabase/unified-app-v8.sql</code> once
          in the Supabase SQL editor after merging, then reload this tab.
          Nothing is shown here until then, so no setting can be mistaken
          for live.
        </Alert>
        <button type="button" className="b2b-btn b2b-btn-navy" onClick={() => void load()}>
          <RefreshCw size={15} aria-hidden="true" /> Reload
        </button>
      </div>
    );
  }

  return (
    <div>
      <Alert kind="info">
        <Package size={15} aria-hidden="true" /> Umrah packages themselves
        are website listings — they power the public{" "}
        <a href="/umrah-packages" target="_blank" rel="noopener noreferrer">
          Umrah Packages page
        </a>{" "}
        and are not edited here. B2B net rates live in the{" "}
        <button type="button" className="b2b-text-link" onClick={onOpenRates}>
          Daily Rates tab
        </button>
        . This desk only controls app-wide settings below.
      </Alert>

      <form
        className="b2b-card b2b-form"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSaveCore();
        }}
      >
        <h3 className="b2b-card-title">
          <SettingsIcon size={17} aria-hidden="true" /> App settings
        </h3>
        <p className="b2b-small b2b-muted">
          Published values are readable by the customer app (and the public
          website). Unpublished values stay admin-only. Payment fields are
          blank until the company account opens — leave them blank and
          unpublished until then; the app shows its placeholder meanwhile.
        </p>

        <div className="b2b-form-grid b2b-form-grid-3">
          <Field label="Advance per person (PKR) *" htmlFor="b2b-setting-advance">
            <input
              id="b2b-setting-advance"
              className="b2b-input"
              type="number"
              min={1}
              step="any"
              required
              value={core.advance_per_person_pkr.value}
              onChange={(e) => updateCore("advance_per_person_pkr", { value: e.target.value })}
            />
            {publishToggle("advance_per_person_pkr", "shown in the app")}
          </Field>
          <Field label="Ziyarat price per person (SAR, blank = not set)" htmlFor="b2b-setting-ziyarat">
            <input
              id="b2b-setting-ziyarat"
              className="b2b-input"
              type="number"
              min={0}
              step="any"
              value={core.ziyarat_price_sar.value}
              onChange={(e) => updateCore("ziyarat_price_sar", { value: e.target.value })}
              placeholder="Blank until set"
            />
            {publishToggle("ziyarat_price_sar", "offered in the app")}
          </Field>
          <Field label="Announcement (banner text)" htmlFor="b2b-setting-announcement">
            <input
              id="b2b-setting-announcement"
              className="b2b-input"
              maxLength={500}
              value={core.announcement_text.value}
              onChange={(e) => updateCore("announcement_text", { value: e.target.value })}
              placeholder="e.g. Ramadan groups now booking"
            />
            {publishToggle("announcement_text", "banner visible")}
          </Field>
        </div>

        <Field label="Refund policy text" htmlFor="b2b-setting-refund-policy">
          <textarea
            id="b2b-setting-refund-policy"
            className="b2b-textarea"
            rows={5}
            maxLength={4000}
            value={core.refund_policy_text.value}
            onChange={(e) => updateCore("refund_policy_text", { value: e.target.value })}
            placeholder="Refund policy wording shown to customers (seeded from the current fault-only policy)."
          />
          {publishToggle("refund_policy_text", "shown to customers")}
        </Field>

        <h3 className="b2b-card-title">Payment account (blank until company account opens)</h3>
        <div className="b2b-form-grid b2b-form-grid-3">
          <Field label="Bank name" htmlFor="b2b-setting-bank-name">
            <input
              id="b2b-setting-bank-name"
              className="b2b-input"
              value={core.payment_bank_name.value}
              onChange={(e) => updateCore("payment_bank_name", { value: e.target.value })}
              placeholder="Blank"
            />
            {publishToggle("payment_bank_name", "shown for payment")}
          </Field>
          <Field label="Account title" htmlFor="b2b-setting-account-title">
            <input
              id="b2b-setting-account-title"
              className="b2b-input"
              value={core.payment_account_title.value}
              onChange={(e) => updateCore("payment_account_title", { value: e.target.value })}
              placeholder="Blank"
            />
            {publishToggle("payment_account_title", "shown for payment")}
          </Field>
          <Field label="Account number" htmlFor="b2b-setting-account-number">
            <input
              id="b2b-setting-account-number"
              className="b2b-input"
              value={core.payment_account_number.value}
              onChange={(e) => updateCore("payment_account_number", { value: e.target.value })}
              placeholder="Blank"
            />
            {publishToggle("payment_account_number", "shown for payment")}
          </Field>
          <Field label="IBAN" htmlFor="b2b-setting-iban">
            <input
              id="b2b-setting-iban"
              className="b2b-input"
              value={core.payment_iban.value}
              onChange={(e) => updateCore("payment_iban", { value: e.target.value })}
              placeholder="Blank"
            />
            {publishToggle("payment_iban", "shown for payment")}
          </Field>
          <Field label="Raast ID" htmlFor="b2b-setting-raast">
            <input
              id="b2b-setting-raast"
              className="b2b-input"
              value={core.payment_raast_id.value}
              onChange={(e) => updateCore("payment_raast_id", { value: e.target.value })}
              placeholder="Blank"
            />
            {publishToggle("payment_raast_id", "shown for payment")}
          </Field>
        </div>

        <div className="b2b-row-actions">
          <button type="submit" className="b2b-btn b2b-btn-gold" disabled={busy || !coreDirty}>
            <Save size={15} aria-hidden="true" /> {busy ? "Saving…" : "Save settings"}
            {coreDirty ? " (unsaved changes)" : ""}
          </button>
          <button
            type="button"
            className="b2b-btn b2b-btn-ghost"
            disabled={busy}
            onClick={() => void load()}
          >
            <RefreshCw size={15} aria-hidden="true" /> Reload
          </button>
        </div>
      </form>

      <form className="b2b-card b2b-form" onSubmit={handleAddCustom}>
        <h3 className="b2b-card-title">
          <Plus size={17} aria-hidden="true" /> Add a custom setting
        </h3>
        <div className="b2b-form-grid b2b-form-grid-3">
          <Field label="Key *" htmlFor="b2b-setting-new-key">
            <input
              id="b2b-setting-new-key"
              className="b2b-input"
              required
              value={newSetting.key}
              onChange={(e) => setNewSetting((p) => ({ ...p, key: e.target.value }))}
              placeholder="e.g. support_hours_text"
            />
          </Field>
          <Field label="Value (text, number or JSON)" htmlFor="b2b-setting-new-value">
            <input
              id="b2b-setting-new-value"
              className="b2b-input"
              value={newSetting.value}
              onChange={(e) => setNewSetting((p) => ({ ...p, value: e.target.value }))}
            />
          </Field>
        </div>
        <label className="b2b-checkbox">
          <input
            type="checkbox"
            checked={newSetting.published}
            onChange={(e) => setNewSetting((p) => ({ ...p, published: e.target.checked }))}
          />
          Publish immediately (publicly readable)
        </label>
        <button type="submit" className="b2b-btn b2b-btn-gold" disabled={busy}>
          <Plus size={15} aria-hidden="true" /> Add Setting
        </button>
      </form>

      {customRows.length > 0 ? (
        <div className="b2b-rate-admin-list">
          {customRows.map((row) => {
            const draft = customDrafts[row.key] ?? { value: "", published: false };
            return (
              <article key={row.key} className="b2b-card b2b-rate-admin-card">
                <div className="b2b-rate-admin-top">
                  <strong>{row.key}</strong>
                  <span
                    className={`b2b-pill ${draft.published ? "b2b-pill-approved" : "b2b-pill-pending"}`}
                  >
                    {draft.published ? "Published" : "Admin-only"}
                  </span>
                  {row.updated_at ? (
                    <span className="b2b-small b2b-muted">
                      Updated {formatDate(row.updated_at)}
                    </span>
                  ) : null}
                </div>
                {row.description ? <p className="b2b-small b2b-muted">{row.description}</p> : null}
                <Field label="Value" htmlFor={`b2b-setting-custom-${row.key}`}>
                  <textarea
                    id={`b2b-setting-custom-${row.key}`}
                    className="b2b-textarea"
                    rows={2}
                    value={draft.value}
                    onChange={(e) =>
                      setCustomDrafts((prev) => ({
                        ...prev,
                        [row.key]: { ...draft, value: e.target.value },
                      }))
                    }
                  />
                </Field>
                <label className="b2b-checkbox">
                  <input
                    type="checkbox"
                    checked={draft.published}
                    onChange={(e) =>
                      setCustomDrafts((prev) => ({
                        ...prev,
                        [row.key]: { ...draft, published: e.target.checked },
                      }))
                    }
                  />
                  Published (publicly readable)
                </label>
                <div className="b2b-row-actions">
                  <button
                    type="button"
                    className="b2b-btn b2b-btn-gold b2b-btn-sm"
                    disabled={busy}
                    onClick={() => void handleSaveCustom(row)}
                  >
                    <Save size={14} aria-hidden="true" /> Save
                  </button>
                  <button
                    type="button"
                    className="b2b-btn b2b-btn-danger b2b-btn-sm"
                    disabled={busy}
                    onClick={() => void handleDeleteCustom(row)}
                  >
                    <Trash2 size={14} aria-hidden="true" /> Delete
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="b2b-hint">No custom settings yet. Built-in settings above cannot be deleted, only unpublished.</p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Admin root                                                          */
/* ------------------------------------------------------------------ */

type AdminTab = AdminDeskTab;

// Lazy so the self-contained studio app only downloads when an admin opens
// the Voucher Studio tab.
const VoucherStudio = lazy(() => import("./VoucherStudio"));

export function B2BAdmin({ appMode = false }: { appMode?: boolean }) {
  const [user, setUser] = useState<User | null>(null);
  const [agent, setAgent] = useState<B2BAgent | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);

  const ADMIN_TABS = ADMIN_DESK_TABS;
  const [tab, setTabState] = useState<AdminTab>(() => readTabParam(ADMIN_TABS, "home"));
  const [visitedTabs, setVisitedTabs] = useState<ReadonlySet<AdminTab>>(
    () => new Set([readTabParam(ADMIN_TABS, "home")]),
  );
  // V8 Welcome, Admin: Admin Home opens only after authenticator 2FA.
  const [mfaReady, setMfaReady] = useState(false);
  const waitingCounts = useAdminWaitingCounts(mfaReady);
  const [agents, setAgents] = useState<B2BAgent[]>([]);
  const [agentsTotal, setAgentsTotal] = useState(0);
  const [rates, setRates] = useState<B2BRate[]>([]);
  const [ratesTotal, setRatesTotal] = useState(0);
  const [requests, setRequests] = useState<B2BRequestWithAgent[]>([]);
  const [requestsTotal, setRequestsTotal] = useState(0);
  // Exact stat-card totals (minor 16): head-count queries, so cards are
  // never just "of the loaded 500". Null = fall back to loaded counts.
  const [exactStats, setExactStats] = useState<{
    pendingAgents: number;
    approvedAgents: number;
    publishedRates: number;
    pendingRequests: number;
    unseenRequests: number;
  } | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [noProfile, setNoProfile] = useState(false);
  const hasLoadedRef = useRef(false);
  const tabsRef = useRef<HTMLDivElement | null>(null);

  // Tab in URL (M25) + clear stale banners on tab change (minor 12).
  const setTab = useCallback((next: AdminTab) => {
    setTabState(next);
    setVisitedTabs((prev) => new Set(prev).add(next));
    setError(null);
    writeTabParam(next);
  }, []);
  useEffect(() => {
    const onPopState = () => {
      const next = readTabParam(ADMIN_TABS, "home");
      setTabState(next);
      setVisitedTabs((prev) => new Set(prev).add(next));
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    scrollActiveTabIntoView(tabsRef.current);
  }, [tab]);
  // Push tap while already in admin: switch tab in-app, no reload
  // wiping quote/rate drafts (minor 15).
  useEffect(
    () =>
      onB2BNotificationClick((url) => {
        if (url.pathname !== "/b2b/admin") return;
        const next = url.searchParams.get("tab");
        if (next && (ADMIN_TABS as readonly string[]).includes(next)) {
          setTab(next as AdminTab);
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAgent = useCallback(async (currentUser: User) => {
    setAgentLoading(true);
    setAgentError(null);
    try {
      const profile = await ensureAgentProfile(currentUser);
      setAgent(profile);
      setNoProfile(profile === null);
    } catch (err) {
      setAgent(null);
      setNoProfile(false);
      setAgentError(
        friendlyB2BError(err, "Your account profile could not be loaded."),
      );
    } finally {
      setAgentLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const sessionUser = data.session?.user ?? null;
      setUser(sessionUser);
      setAuthLoading(false);
      if (sessionUser) void loadAgent(sessionUser);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const sessionUser = session?.user ?? null;
      setUser(sessionUser);
      setAuthLoading(false);
      if (sessionUser) {
        setTimeout(() => {
          if (mounted) void loadAgent(sessionUser);
        }, 0);
      } else {
        setAgent(null);
        setNoProfile(false);
      }
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadAgent]);

  // Admin status re-check (M8): if this admin is suspended/demoted while
  // signed in, the panel closes promptly instead of on reload.
  useEffect(() => {
    if (!user || !agent) return;
    let cancelled = false;
    const recheck = async () => {
      try {
        const fresh = await fetchCurrentAgent(user.id);
        if (!cancelled && fresh) setAgent(fresh);
      } catch (err) {
        console.error("[b2b] admin status recheck failed", err);
      }
    };
    const channel = supabase
      .channel(`b2b-admin-status-${agent.id}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "b2b_agents", filter: `id=eq.${agent.id}` },
        () => void recheck(),
      )
      .subscribe();
    const onFocus = () => void recheck();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void recheck();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    const interval = window.setInterval(() => void recheck(), 60_000);
    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(interval);
    };
  }, [user?.id, agent?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadData = useCallback(async () => {
    // Silent after first load so refresh/realtime never unmounts forms (M9).
    if (!hasLoadedRef.current) setDataLoading(true);
    const countOnly = { count: "exact" as const, head: true };
    const [
      agentsResult,
      ratesResult,
      requestsResult,
      pendingAgentsCount,
      approvedAgentsCount,
      publishedRatesCount,
      pendingRequestsCount,
      unseenRequestsCount,
    ] = await Promise.all([
      b2bDb
        .from("b2b_agents")
        .select(B2B_AGENT_SELECT, { count: "exact" })
        .order("created_at", { ascending: false })
        .limit(B2B_LIST_LIMIT),
      b2bDb
        .from("b2b_rates")
        .select(`${B2B_RATE_SELECT}, seed_key, created_by`, { count: "exact" })
        .order("category", { ascending: true })
        .order("sort_order", { ascending: true })
        .order("title", { ascending: true })
        .limit(B2B_LIST_LIMIT),
      b2bDb
        .from("b2b_requests")
        .select("*, agent:b2b_agents(agency_name, owner_name, city, whatsapp, email)", {
          count: "exact",
        })
        .order("created_at", { ascending: false })
        .limit(B2B_LIST_LIMIT),
      b2bDb.from("b2b_agents").select("id", countOnly).eq("status", "pending"),
      b2bDb.from("b2b_agents").select("id", countOnly).eq("status", "approved"),
      b2bDb.from("b2b_rates").select("id", countOnly).eq("is_published", true),
      b2bDb.from("b2b_requests").select("id", countOnly).eq("status", "pending"),
      b2bDb.from("b2b_requests").select("id", countOnly).is("admin_seen_at", null),
    ]);
    setDataLoading(false);
    hasLoadedRef.current = true;
    const firstError = agentsResult.error ?? ratesResult.error ?? requestsResult.error;
    if (firstError) {
      setError(friendlyB2BError(firstError, "Admin data could not be loaded. Please tap Refresh."));
      return;
    }
    setError(null);
    setAgents((agentsResult.data ?? []) as unknown as B2BAgent[]);
    setAgentsTotal(agentsResult.count ?? (agentsResult.data ?? []).length);
    setRates((ratesResult.data ?? []) as unknown as B2BRate[]);
    setRatesTotal(ratesResult.count ?? (ratesResult.data ?? []).length);
    setRequests((requestsResult.data ?? []) as unknown as B2BRequestWithAgent[]);
    setRequestsTotal(requestsResult.count ?? (requestsResult.data ?? []).length);
    const countResults = [
      pendingAgentsCount,
      approvedAgentsCount,
      publishedRatesCount,
      pendingRequestsCount,
      unseenRequestsCount,
    ];
    if (countResults.every((result) => !result.error && result.count !== null)) {
      setExactStats({
        pendingAgents: pendingAgentsCount.count ?? 0,
        approvedAgents: approvedAgentsCount.count ?? 0,
        publishedRates: publishedRatesCount.count ?? 0,
        pendingRequests: pendingRequestsCount.count ?? 0,
        unseenRequests: unseenRequestsCount.count ?? 0,
      });
    } else {
      countResults.forEach((result) => {
        if (result.error) console.error("[b2b] exact stat count failed", result.error);
      });
      setExactStats(null);
    }
  }, []);

  const admin = isB2BAdmin(agent);

  useEffect(() => {
    if (admin && mfaReady) void loadData();
  }, [admin, mfaReady, loadData]);

  // Requests the admin has not seen yet (tab badge; web-push reminders
  // stop once these are marked seen below).
  const unseenRequests = requests.filter((request) => !request.admin_seen_at);

  // In-app realtime alert the moment an agent submits a requirement.
  useEffect(() => {
    if (!admin || !mfaReady) return;
    const channel = supabase
      .channel("b2b-admin-requests")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "b2b_requests" },
        (payload) => {
          const next = payload.new as B2BRequest;
          void (async () => {
            const { data } = await b2bDb
              .from("b2b_agents")
              .select("agency_name")
              .eq("id", next.agent_id)
              .maybeSingle();
            const agency =
              (data as { agency_name?: string } | null)?.agency_name ||
              "A B2B agent";
            toast.info(`New request from ${agency}`, {
              description: next.title,
            });
            playNotificationBeep();
          })();
          void loadData();
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [admin, mfaReady, loadData]);

  // Opening the Requests tab marks everything seen (stops reminders).
  useEffect(() => {
    if (tab !== "requests" || unseenRequests.length === 0) return;
    const seenAt = new Date().toISOString();
    const ids = unseenRequests.map((request) => request.id);
    setRequests((prev) =>
      prev.map((request) =>
        ids.includes(request.id)
          ? { ...request, admin_seen_at: seenAt }
          : request,
      ),
    );
    void (async () => {
      const { error: seenError } = await b2bDb
        .from("b2b_requests")
        .update({ admin_seen_at: seenAt })
        .in("id", ids)
        .is("admin_seen_at", null)
        .select("id");
      if (seenError) {
        console.error("[b2b] mark admin seen failed", seenError);
        setRequests((prev) =>
          prev.map((request) =>
            ids.includes(request.id) ? { ...request, admin_seen_at: null } : request,
          ),
        );
        toast.error("Could not mark requests as seen — reminders may repeat. Please tap Refresh.");
      } else {
        setExactStats((prev) =>
          prev
            ? { ...prev, unseenRequests: Math.max(0, prev.unseenRequests - ids.length) }
            : prev,
        );
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, requests]);

  async function handleSignOut() {
    setMfaReady(false);
    await signOutB2B();
    setUser(null);
    setAgent(null);
    setNoProfile(false);
  }

  if (authLoading || (user && agentLoading && !agent)) {
    return (
      <AdminScreen appMode={appMode}>
        <section className="b2b-section" style={B2B_SECTION_STYLE}>
          <Spinner label="Loading B2B Admin Panel…" />
        </section>
      </AdminScreen>
    );
  }

  if (!user) return <AdminLogin appMode={appMode} />;

  if (!agent && noProfile) {
    return (
      <AdminScreen appMode={appMode}>
        <section className="b2b-status-screen">
          <h1>No B2B profile for this account</h1>
          <p>
            This sign-in ({user.email}) has no partner/admin profile. Admin
            access is granted in the database only — registering on the
            partner portal never creates an admin account.
          </p>
          <div className="b2b-status-actions">
            <a className="b2b-btn b2b-btn-gold" href={appMode ? "/b2b?app=1" : "/b2b"}>
              Go to Partner Portal
            </a>
            <button type="button" className="b2b-btn b2b-btn-ghost" onClick={handleSignOut}>
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </div>
        </section>
      </AdminScreen>
    );
  }

  if (!agent) {
    return (
      <AdminScreen appMode={appMode}>
        <section className="b2b-status-screen">
          <h1>We could not load your account profile</h1>
          {agentError ? <Alert kind="error">{agentError}</Alert> : null}
          <div className="b2b-status-actions">
            <button
              type="button"
              className="b2b-btn b2b-btn-gold"
              onClick={() => void loadAgent(user)}
            >
              <RefreshCw size={15} aria-hidden="true" /> Try again
            </button>
            <button type="button" className="b2b-btn b2b-btn-ghost" onClick={handleSignOut}>
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </div>
        </section>
      </AdminScreen>
    );
  }

  if (!admin) {
    return <AccessDenied agent={agent} onSignOut={handleSignOut} appMode={appMode} />;
  }

  // QA critical: a password-recovery session must set a new
  // password before Admin Home (or the 2FA gate) can open.
  if (isRecoveryPending()) {
    return (
      <AdminScreen appMode={appMode}>
        <section className="b2b-status-screen">
          <h1>Set a new password first</h1>
          <p>
            You opened a password reset link or verified a reset code.
            For security, choose a new password before the admin panel
            opens — this step cannot be skipped.
          </p>
          <div className="b2b-status-actions">
            <button
              type="button"
              className="b2b-btn b2b-btn-gold"
              onClick={() => {
                markRecoveryPending();
                window.location.assign("/app");
              }}
            >
              Set New Password
            </button>
            <button type="button" className="b2b-btn b2b-btn-ghost" onClick={handleSignOut}>
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </div>
        </section>
      </AdminScreen>
    );
  }

  if (!mfaReady) {
    return (
      <AdminScreen appMode={appMode}>
        <AdminWelcomeGate onReady={() => setMfaReady(true)} onSignOut={handleSignOut} />
      </AdminScreen>
    );
  }

  const stats = [
    {
      label: "Pending agents",
      value: exactStats?.pendingAgents ?? agents.filter((a) => a.status === "pending").length,
      icon: <Users size={20} aria-hidden="true" />,
    },
    {
      label: "Approved agents",
      value: exactStats?.approvedAgents ?? agents.filter((a) => a.status === "approved").length,
      icon: <BadgeCheck size={20} aria-hidden="true" />,
    },
    {
      label: "Published rates",
      value: exactStats?.publishedRates ?? rates.filter((r) => r.is_published).length,
      icon: <Tags size={20} aria-hidden="true" />,
    },
    {
      label: "Pending requests",
      value: exactStats?.pendingRequests ?? requests.filter((r) => r.status === "pending").length,
      icon: <Inbox size={20} aria-hidden="true" />,
    },
  ];

  const unseenCount = exactStats?.unseenRequests ?? unseenRequests.length;

  const content = (
    <>
      {!appMode ? (
      <section className="b2b-dash-head">
        <div className="b2b-dash-head-inner">
          <div>
            <p className="b2b-eyebrow">AL BAHR HORIZON · B2B ADMIN</p>
            <h1 className="b2b-dash-title">
              <ShieldCheck size={26} aria-hidden="true" /> Partner Portal Admin
            </h1>
            <p className="b2b-dash-sub">
              {agent.agency_name || agent.email} · WhatsApp desk {B2B_WHATSAPP_DISPLAY}
            </p>
          </div>
          <div className="b2b-dash-actions">
            <EnableNotifications agentId={agent.id} />
            <a
              className="b2b-btn b2b-btn-ghost-light"
              href={appMode ? "/b2b?app=1" : "/b2b"}
            >
              Partner Portal
            </a>
            <a
              className="b2b-btn b2b-btn-ghost-light"
              href={B2B_WHATSAPP_LINK}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={15} aria-hidden="true" /> WhatsApp
            </a>
            <button
              type="button"
              className="b2b-btn b2b-btn-ghost-light"
              onClick={() => void loadData()}
              disabled={dataLoading}
            >
              <RefreshCw size={15} aria-hidden="true" /> Refresh
            </button>
            <button type="button" className="b2b-btn b2b-btn-ghost-light" onClick={handleSignOut}>
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </div>
        </div>
      </section>
      ) : null}

      <section className="b2b-section b2b-section-tight" style={B2B_SECTION_STYLE}>
        {!appMode ? (
        <>
        <div className="b2b-stat-grid">
          {stats.map((stat) => (
            <div key={stat.label} className="b2b-stat-card">
              {stat.icon}
              <div>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </div>
            </div>
          ))}
        </div>

        <div ref={tabsRef} className="b2b-tabs b2b-tabs-dash" role="tablist" aria-label="Admin sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "home"}
            className={tab === "home" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => setTab("home")}
          >
            <Home size={15} aria-hidden="true" /> Admin Home
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "agents"}
            className={tab === "agents" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => setTab("agents")}
          >
            <Users size={15} aria-hidden="true" /> Agents
            {stats[0].value > 0 ? <span className="b2b-tab-count">{stats[0].value}</span> : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "rates"}
            className={tab === "rates" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => setTab("rates")}
          >
            <Tags size={15} aria-hidden="true" /> Daily Rates
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "requests"}
            className={tab === "requests" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => setTab("requests")}
          >
            <ClipboardList size={15} aria-hidden="true" /> Requests
            {unseenCount > 0 ? (
              <span className="b2b-tab-count b2b-tab-count-alert">
                {unseenCount} new
              </span>
            ) : stats[3].value > 0 ? (
              <span className="b2b-tab-count">{stats[3].value}</span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "customers"}
            className={tab === "customers" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => setTab("customers")}
          >
            <Inbox size={15} aria-hidden="true" /> Customers
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "pulse"}
            className={tab === "pulse" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => setTab("pulse")}
          >
            <Radio size={15} aria-hidden="true" /> Pulse
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "vouchers"}
            className={tab === "vouchers" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => setTab("vouchers")}
          >
            <ReceiptText size={15} aria-hidden="true" /> Voucher Studio
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "settings"}
            className={tab === "settings" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => setTab("settings")}
          >
            <SettingsIcon size={15} aria-hidden="true" /> Settings
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "payments"}
            className={tab === "payments" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => setTab("payments")}
          >
            <Wallet size={15} aria-hidden="true" /> Payments
            {waitingCounts.payments > 0 ? (
              <span className="b2b-tab-count">{waitingCounts.payments}</span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "refunds"}
            className={tab === "refunds" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => setTab("refunds")}
          >
            <RotateCcw size={15} aria-hidden="true" /> Refunds
            {waitingCounts.refunds > 0 ? (
              <span className="b2b-tab-count">{waitingCounts.refunds}</span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "profile"}
            className={tab === "profile" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => setTab("profile")}
          >
            <CircleUserRound size={15} aria-hidden="true" /> Profile
          </button>
        </div>
        </>
        ) : null}

        {error ? <Alert kind="error">{error}</Alert> : null}
        {notice ? <Alert kind="success">{notice}</Alert> : null}
        {dataLoading ? <Spinner label="Loading admin data…" /> : null}
        {agentsTotal > agents.length || ratesTotal > rates.length || requestsTotal > requests.length ? (
          <Alert kind="info">
            Showing the latest {B2B_LIST_LIMIT} records per list
            {agentsTotal > agents.length ? ` · agents ${agents.length}/${agentsTotal}` : ""}
            {ratesTotal > rates.length ? ` · rates ${rates.length}/${ratesTotal}` : ""}
            {requestsTotal > requests.length ? ` · requests ${requests.length}/${requestsTotal}` : ""}.
            Stat cards show exact totals; the lists below show the latest loaded records.
          </Alert>
        ) : null}

        {/* Panels stay mounted (hidden) so quote drafts / rate edits
            survive tab switches and silent refreshes (M9). Pulse and
            Voucher Studio mount on first visit, then stay mounted. */}
        {tab === "home" ? (
          <AdminHomeDesk
            pendingAgents={Number(stats[0].value)}
            pendingB2BRequests={Number(stats[3].value)}
            unseenCount={unseenCount}
            onOpen={setTab}
          />
        ) : null}
        {tab === "payments" ? <AdminPaymentsDesk /> : null}
        {tab === "refunds" ? <AdminRefundsDesk currentAdminId={user.id} /> : null}
        {tab === "profile" ? (
          <AdminProfileDesk
            agent={agent}
            email={user.email ?? null}
            appMode={appMode}
            onOpen={setTab}
            onSignOut={handleSignOut}
          />
        ) : null}
        <div hidden={tab !== "agents"} style={tab !== "agents" ? { display: "none" } : undefined}>
          <AgentsTab
            agents={agents}
            currentAdminId={agent.id}
            onChanged={loadData}
            setError={setError}
            setNotice={setNotice}
          />
        </div>
        <div hidden={tab !== "rates"} style={tab !== "rates" ? { display: "none" } : undefined}>
          <RatesTab
            rates={rates}
            adminId={agent.id}
            onChanged={loadData}
            setError={setError}
            setNotice={setNotice}
          />
        </div>
        <div hidden={tab !== "requests"} style={tab !== "requests" ? { display: "none" } : undefined}>
          <RequestsTab
            requests={requests}
            onChanged={loadData}
            setError={setError}
            setNotice={setNotice}
          />
        </div>
        {visitedTabs.has("customers") ? (
          <div hidden={tab !== "customers"} style={tab !== "customers" ? { display: "none" } : undefined}>
            <CustomerAdminTab />
          </div>
        ) : null}
        {visitedTabs.has("pulse") ? (
          <div hidden={tab !== "pulse"} style={tab !== "pulse" ? { display: "none" } : undefined}>
            <PulseAdminTab createdBy={user.id} />
          </div>
        ) : null}
        {visitedTabs.has("vouchers") ? (
          <div hidden={tab !== "vouchers"} style={tab !== "vouchers" ? { display: "none" } : undefined}>
            <Suspense fallback={<Spinner label="Loading Voucher Studio…" />}>
              <VoucherStudio />
            </Suspense>
          </div>
        ) : null}
        {visitedTabs.has("settings") ? (
          <div hidden={tab !== "settings"} style={tab !== "settings" ? { display: "none" } : undefined}>
            <SettingsTab
              adminUserId={user.id}
              onOpenRates={() => setTab("rates")}
              setError={setError}
              setNotice={setNotice}
            />
          </div>
        ) : null}
      </section>
    </>
  );

  // Installed app (B3): fixed shell, own top bar with back-to-portal,
  // only the inner pane scrolls — no website header/footer/scroll.
  if (appMode) {
    return (
      <div className="b2b-app-shell">
        <header className="b2b-app-topbar">
          <a className="b2b-app-back" href="/b2b?app=1" aria-label="Back to Partner Portal">
            <ArrowLeft size={18} aria-hidden="true" /> Portal
          </a>
          <div className="b2b-app-topbar-text">
            <p className="b2b-eyebrow">AL BAHR HORIZON</p>
            <h1 className="b2b-app-topbar-title">Admin Home</h1>
          </div>
          {unseenCount > 0 ? (
            <span className="b2b-tab-count b2b-tab-count-alert">{unseenCount} new</span>
          ) : null}
        </header>
        <main className="b2b-app-scroll b2b-app-scroll-admin">{content}</main>
        <AdminBottomBar
          tab={tab}
          paymentsWaiting={waitingCounts.payments}
          refundsWaiting={waitingCounts.refunds}
          onOpen={setTab}
        />
      </div>
    );
  }

  return <div className="b2b-wrap">{content}</div>;
}
