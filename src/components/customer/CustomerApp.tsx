// Customer app Slice 1 shell (/app): landing, email+password+OTP auth,
// demand without documents, my requests, quote view/accept with consent.
// Design lock: approved mockups — navy/gold/white, Makkah photo header,
// plane ticket card, one gold primary button, step indicator, bottom bar.
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import {
  Home,
  PlusCircle,
  ClipboardList,
  Bell,
  UserRound,
  Plane,
  MoonStar,
  FileCheck2,
  Stethoscope,
  GraduationCap,
  Map,
  Sparkles,
  Check,
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  Lock,
  Trash2,
  UserPlus,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { requestAuthEmail } from "@/lib/auth-email";
import { useHistoryScreen } from "@/lib/app-history";
import { clearRecoveryPending } from "@/lib/recovery-pending";
import destinationsGrid from "@/assets/destinations-grid.jpg";
import travelIstanbul from "@/assets/travel-istanbul.jpg";
import {
  customerDb,
  SERVICES,
  SERVICE_FIELDS,
  STATUS_LABEL,
  TIMELINE,
  timelineIndex,
  CONSENT_TEXT,
  formatPKR,
  formatSAR,
  ziyaratChoice,
  type ServiceInfo,
  friendlyCustomerError,
  fetchMyCustomerProfile,
  fetchAccountType,
  ensureCustomerProfile,
  fetchMyRequests,
  fetchRequestDetail,
  fetchDocuments,
  documentsVerifiedCount,
  type CustomerDocument,
  type CustomerProfile,
  type CustomerRequest,
  type CustomerQuote,
  type QuoteLine,
  type RequestTraveller,
  type Relation,
  type ServiceType,
} from "@/lib/customer";
import { advanceForTravellers, ziyaratTotalSar } from "@/lib/customer-spec";
import { WORLD_COUNTRIES } from "@/lib/countries";
import { useAppSettings, type AppSettings } from "@/lib/app-settings";
import "./customer-unified.css";
import "./customer-demand.css";
import { DocumentsStep, AdvanceStep } from "@/components/customer/CustomerSteps";
import { TripGuidanceStep, VisaBalanceVaultStep } from "@/components/customer/CustomerTrip";
import {
  AlertsScreen,
  FlightDayMode,
  RemindersSection,
} from "@/components/customer/CustomerFlightDay";
import { UmrahGuide } from "@/components/customer/CustomerUmrahGuide";
import { SupportChat } from "@/components/customer/CustomerSupport";
import type { SupportCategory } from "@/lib/customer";

type Tab = "home" | "new" | "requests" | "alerts" | "how" | "profile";
const SERVICE_ICONS: Record<ServiceType, typeof Plane> = {
  umrah: MoonStar,
  visit_visa: FileCheck2,
  air_ticket: Plane,
  gamca: Stethoscope,
  jobs_abroad: BriefcaseBusiness,
  study_germany: GraduationCap,
  tour: Map,
  hotel_booking: Map,
  other: Sparkles,
};

/** Service front-screen copy (one honest line per service, no prices). */
const SERVICE_FRONT: Record<ServiceType, string> = {
  umrah:
    "Makkah and Madinah hotels, Umrah visa, transport and air ticket in one clear package — hotel distance from Haram is written in your quote.",
  visit_visa:
    "Tell us the country and travel plan. We check the requirements first, then quote the full visa cost before any document is asked.",
  air_ticket:
    "Share your route and dates. You get the exact fare with luggage written clearly, then we issue the ticket after payment.",
  gamca:
    "Book your Wafid (GAMCA) medical appointment for Gulf work visas — we arrange the slot and guide you to the centre.",
  jobs_abroad:
    "Send your trade and experience. We match overseas job demand and explain the work-visa process and cost in writing first.",
  study_germany:
    "University admission and student-visa guidance for Germany — eligibility is checked before any fee is discussed.",
  tour:
    "Group, family and corporate holiday tours with hotels, transport and sightseeing planned in one quote.",
  hotel_booking: "Choose city, dates, rooms and star rating. We quote the full hotel cost in this app before any payment.",
  other: "Tell us what you need and our team will guide you inside this app.",
};

/** Service photo card: photo + label + clear next step (unified v8).
 *  Used on Home (tap = preselect in the demand form) and in the demand
 *  form itself (radio). "Other" has no photo and keeps its icon. */
function ServiceCard({
  service,
  selected,
  compact = false,
  onClick,
}: {
  service: ServiceInfo;
  selected?: boolean;
  compact?: boolean;
  onClick: () => void;
}) {
  const Icon = SERVICE_ICONS[service.value];
  const featured = service.value === "umrah";
  return (
    <button
      type="button"
      {...(selected !== undefined ? { role: "radio", "aria-checked": selected } : {})}
      className={`capp-service capp-service-photo${compact ? " capp-service-compact" : ""}${
        featured ? " capp-service-featured" : ""
      }${selected ? " selected" : ""}`}
      onClick={onClick}
    >
      {service.photoClass ? (
        <span
          aria-hidden="true"
          className={`capp-service-photo-img ${service.photoClass}`}
          style={{
            backgroundImage: `url(${
              service.value === "air_ticket" ? travelIstanbul : destinationsGrid
            })`,
          }}
        />
      ) : (
        <span className="capp-service-iconhead">
          <Icon size={26} />
        </span>
      )}
      <span className="capp-service-body">
        <span>{service.label}</span>
        <small>{service.hint}</small>
        <span className="capp-service-next">Next: {service.nextStep} ›</span>
      </span>
    </button>
  );
}

function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: string }) {
  return (
    <p className={`capp-alert capp-alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

function Steps({ current }: { current: number }) {
  const labels = ["Request", "Quote", "Documents", "Travel"];
  return (
    <ol className="capp-steps" aria-label="Your journey steps">
      {labels.map((label, i) => (
        <li key={label} className={i < current ? "done" : i === current ? "now" : ""}>
          <span>{i < current ? <Check size={14} /> : i + 1}</span>
          {label}
        </li>
      ))}
    </ol>
  );
}

function StatusChip({ status }: { status: CustomerRequest["status"] }) {
  const tone = ["advance_paid", "documents_submitted", "documents_ready", "completed"].includes(
    status,
  )
    ? "green"
    : status === "declined" || status === "cancelled" || status === "expired"
      ? "red"
      : "gold";
  return <span className={`capp-chip capp-chip-${tone}`}>{STATUS_LABEL[status]}</span>;
}

/** Mockup V8 request journey: every step is its own screen. */
type DetailScreen =
  | "overview"
  | "quote"
  | "confirm"
  | "documents"
  | "advance"
  | "visa"
  | "balance"
  | "ready";
const DETAIL_SCREENS: DetailScreen[] = [
  "overview",
  "quote",
  "confirm",
  "documents",
  "advance",
  "visa",
  "balance",
  "ready",
];

/** One clear next step per request, shown on the My Requests list. */
function requestNextStep(status: CustomerRequest["status"]): string {
  switch (status) {
    case "received":
    case "under_review":
      return "Next: your quote is being prepared";
    case "quoted":
      return "Next: read and accept your quote";
    case "accepted":
    case "documents_pending":
      return "Next: upload your documents";
    case "documents_submitted":
      return "Next: documents checking, then advance";
    case "advance_pending":
      return "Next: pay the advance";
    case "advance_paid":
      return "Next: visa processing";
    case "visa_ready":
      return "Next: pay the remaining balance";
    case "documents_ready":
      return "Next: download all documents";
    case "completed":
      return "Trip completed";
    case "declined":
      return "Quote declined — send a new request any time";
    case "expired":
      return "Quote expired — send a new request";
    case "cancelled":
      return "Request cancelled";
  }
}

function Timeline({ status }: { status: CustomerRequest["status"] }) {
  const idx = timelineIndex(status);
  const doneThrough = status === "advance_paid" ? TIMELINE.length : idx;
  return (
    <ol className="capp-timeline" aria-label="Request progress">
      {TIMELINE.map((step, i) => (
        <li key={step.label} className={i < doneThrough ? "done" : i === idx ? "now" : ""}>
          <span>{i < doneThrough ? <Check size={13} /> : i + 1}</span>
          {step.label}
        </li>
      ))}
    </ol>
  );
}

/* ---------------- OTP entry (mockup V8 frame 4, English) ------------- */
function OtpForm({
  email,
  type,
  onVerified,
  onBack,
  initialNotice = null,
}: {
  email: string;
  type: "signup" | "recovery";
  onVerified: (user: User) => Promise<void> | void;
  onBack: () => void;
  initialNotice?: string | null;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(initialNotice);
  const [cooldown, setCooldown] = useState(60);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (code.length < 6 || code.length > 8) {
      setError("Please enter the 6–8 digit code from your email.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    let { data, error: err } = await supabase.auth.verifyOtp({ email, token: code, type });
    if ((err || !data.user) && type === "signup") {
      // Resend-signup codes are magiclink codes (verify type "email").
      ({ data, error: err } = await supabase.auth.verifyOtp({ email, token: code, type: "email" }));
    }
    if (err || !data.user) {
      setBusy(false);
      setCode("");
      setError(
        friendlyCustomerError(
          err,
          "That code is incorrect or has expired. Please request a new code.",
        ),
      );
      return;
    }
    // A verified code must leave a live session before we go home;
    // without one the app would bounce back to sign-in.
    if (!data.session) {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        setBusy(false);
        setCode("");
        setError(
          "Your code was verified, but sign-in could not be completed. Please use Forgot password to set a new password and sign in.",
        );
        return;
      }
    }
    setCode("");
    try {
      await onVerified(data.user);
    } catch (e2) {
      setError(
        friendlyCustomerError(
          e2,
          "Code verified, but your profile could not be saved. Please sign in again.",
        ),
      );
    }
    setBusy(false);
  }
  async function resend() {
    if (cooldown > 0 || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const via = await requestAuthEmail({
      action: type === "signup" ? "resend-signup" : "recovery",
      email,
    });
    if (via === "rate_limited") {
      setBusy(false);
      setError("Too many codes requested. Please wait a minute and try again.");
      return;
    }
    const { error: err } =
      via === "fallback"
        ? type === "signup"
          ? await supabase.auth.resend({
              type: "signup",
              email,
              options: { emailRedirectTo: `${window.location.origin}/app` },
            })
          : await supabase.auth.resetPasswordForEmail(email, {
              redirectTo: `${window.location.origin}/app`,
            })
        : { error: null };
    setBusy(false);
    if (err) {
      setError(
        friendlyCustomerError(err, "We could not resend the code. Please wait and try again."),
      );
      return;
    }
    setCode("");
    setCooldown(60);
    // Neutral wording: never confirm whether the account exists.
    setNotice(
      via === "fallback"
        ? `If this email can be used, a new email has been sent to ${email}. Open it and tap the link inside to continue.`
        : `If this email can be used, a new code has been sent to ${email}.`,
    );
  }
  const cooldownLabel = `${Math.floor(cooldown / 60)}:${String(cooldown % 60).padStart(2, "0")}`;
  return (
    <form className="capp-card capp-form" onSubmit={verify} noValidate>
      <button type="button" className="capp-auth-back" onClick={onBack} disabled={busy}>
        ← Back
      </button>
      <h2>{type === "recovery" ? "Enter reset code" : "Enter verification code"}</h2>
      <p className="capp-muted">
        {type === "recovery" ? (
          <>
            If an account exists for <strong>{email}</strong>, we sent a 6–8 digit code to it.
            Enter it below to set a new password.
          </>
        ) : (
          <>
            If this email can be registered, we sent a 6–8 digit code to <strong>{email}</strong>.
            Enter it below to continue. If you already have an account, go back and sign in.
          </>
        )}
      </p>
      <label className="capp-field">
        <span>Email code</span>
        <input
          className="capp-input capp-otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          maxLength={8}
          value={code}
          placeholder="------"
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
        />
      </label>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
      <button className="capp-btn-primary" disabled={busy}>
        {busy ? "Verifying…" : "Verify & Continue"}
      </button>
      <p className="capp-auth-resend">
        {cooldown > 0 ? (
          <>
            Resend code in <strong>{cooldownLabel}</strong>
          </>
        ) : (
          <button type="button" onClick={resend} disabled={busy}>
            Resend code
          </button>
        )}
      </p>
      <div className="capp-auth-safety">
        <strong>Stay safe</strong>
        <span>
          Al-Bahr staff will never ask for this code on call or chat. Never share it with anyone.
        </span>
      </div>
      <div className="capp-auth-note">
        <strong>Didn’t get the code?</strong>
        <span>
          Check spam / promotions, confirm the email is correct, then resend. Old codes stop
          working when a new code is sent.
        </span>
      </div>
    </form>
  );
}

/* ---------------- Auth (register / sign-in / forgot / recovery) ------- */
type AuthMode =
  | "login"
  | "register"
  | "forgot"
  | "otp-signup"
  | "otp-recovery"
  | "link-signup"
  | "link-recovery"
  | "set-password";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthPanel({
  onDone,
  startAt = "register",
  initialError = null,
}: {
  onDone: () => void;
  startAt?: "register" | "login" | "set-password";
  initialError?: string | null;
}) {
  const [mode, setMode] = useState<AuthMode>(startAt);
  // Back always returns to the previous auth screen (pichli screen),
  // never a fixed destination.
  const [stack, setStack] = useState<AuthMode[]>([]);
  const [form, setForm] = useState({
    full_name: "",
    whatsapp: "",
    city: "",
    email: "",
    password: "",
    confirm_password: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);
  // Set-password reached via a verified reset code may go back to
  // sign-in; set-password from an email recovery link may not (the
  // recovery session must finish here).
  const [setPasswordCanGoBack, setSetPasswordCanGoBack] = useState(false);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));
  // Passwords never survive a screen change or a submit attempt.
  const clearPasswords = useCallback(() => {
    setForm((p) => ({ ...p, password: "", confirm_password: "" }));
  }, []);
  const go = useCallback(
    (next: AuthMode) => {
      setStack((s) => [...s, mode]);
      setMode(next);
      setError(null);
      setNotice(null);
      clearPasswords();
    },
    [mode, clearPasswords],
  );
  const replace = useCallback(
    (next: AuthMode) => {
      setStack([]);
      setMode(next);
      setError(null);
      setNotice(null);
      clearPasswords();
    },
    [clearPasswords],
  );
  const back = useCallback(() => {
    const prev = stack[stack.length - 1];
    if (!prev) return;
    setStack((s) => s.slice(0, -1));
    setMode(prev);
    setError(null);
    setNotice(null);
    clearPasswords();
  }, [stack, clearPasswords]);
  // Phone Back steps back through auth screens instead of closing
  // the app; keep the in-app back stack in sync when it does.
  useHistoryScreen("customer-auth", mode, (value) => {
    const next = value as AuthMode;
    setStack((s) => (s[s.length - 1] === next ? s.slice(0, -1) : s));
    setMode(next);
    setError(null);
    setNotice(null);
    clearPasswords();
  });
  const backButton =
    stack.length > 0 ? (
      <button type="button" className="capp-auth-back" onClick={back} disabled={busy}>
        ← Back
      </button>
    ) : null;

  const clearPassword = () => setForm((p) => ({ ...p, password: "" }));

  async function afterAuth(user: User, meta?: Record<string, string>) {
    const type = await fetchAccountType(user.id).catch(() => null);
    if (type && type !== "customer") {
      throw new Error("partner_account");
    }
    const m = meta ?? (user.user_metadata as Record<string, string> | undefined);
    await ensureCustomerProfile(
      m?.full_name || form.full_name || "Customer",
      m?.whatsapp || form.whatsapp,
      m?.city || form.city,
    );
    clearPassword();
    onDone();
  }

  async function login(e: FormEvent) {
    e.preventDefault();
    const email = form.email.trim();
    if (!EMAIL_RE.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!form.password) {
      setError("Please enter your password.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: err } = await supabase.auth.signInWithPassword({
      email,
      password: form.password,
    });
    clearPasswords();
    if (!err) {
      setBusy(false);
      return;
    }
    if (/email not confirmed/i.test(err.message)) {
      const via = await requestAuthEmail({ action: "resend-signup", email });
      const { error: rErr } =
        via === "fallback"
          ? await supabase.auth.resend({
              type: "signup",
              email,
              options: { emailRedirectTo: `${window.location.origin}/app` },
            })
          : { error: via === "rate_limited" ? new Error("rate_limited") : null };
      setBusy(false);
      if (!rErr) {
        go(via === "fallback" ? "link-signup" : "otp-signup");
        return;
      }
      setError("Your email is not verified yet, and we could not resend the code. Please wait a minute and sign in again.");
      return;
    }
    setBusy(false);
    setError(friendlyCustomerError(err, "Sign-in failed. Please check your email and password."));
  }

  async function register(e: FormEvent) {
    e.preventDefault();
    const email = form.email.trim();
    if (!form.full_name.trim()) {
      setError("Please enter your full name.");
      return;
    }
    if (!form.whatsapp.trim()) {
      setError("Please enter your WhatsApp number.");
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (form.password.length < 8) {
      setError("Please choose a password of at least 8 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    const metadata = {
      account_type: "customer",
      full_name: form.full_name.trim(),
      whatsapp: form.whatsapp.trim(),
      city: form.city.trim(),
    };
    const password = form.password;
    const via = await requestAuthEmail({
      action: "signup",
      email,
      password,
      data: metadata,
    });
    clearPasswords();
    if (via === "rate_limited") {
      setBusy(false);
      setError("Too many attempts. Please wait a minute and try again.");
      return;
    }
    // Generic signup: a new email and an already-registered email
    // land on the exact same neutral code screen — the response
    // never reveals whether the account already exists.
    if (via === "resend" || via === "generic") {
      setBusy(false);
      go("otp-signup");
      if (via === "generic") {
        // Anti-enumeration answer: either a code was sent for a new
        // account, or this email already has an account.
        setNotice(
          "If this email is new, a verification code has been sent to it — enter the code below. If you already have an account with this email, go back to sign in and use your existing password, or tap Forgot password.",
        );
      }
      return;
    }
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: { data: metadata, emailRedirectTo: `${window.location.origin}/app` },
    });
    if (err) {
      setBusy(false);
      // Duplicate email in the fallback flow gets the same neutral
      // screen as a fresh signup, not an "already registered" error.
      if (/already registered|already exists/i.test(err.message)) {
        go("link-signup");
        return;
      }
      setError(
        friendlyCustomerError(err, "Registration failed. Please check your details and try again."),
      );
      return;
    }
    if (data.session && data.user) {
      try {
        await afterAuth(data.user, metadata);
      } catch (e2) {
        setError(
          friendlyCustomerError(
            e2,
            "Account created, but your profile could not be saved. Please sign in again.",
          ),
        );
      }
      setBusy(false);
      return;
    }
    setBusy(false);
    // Fresh signup (verification LINK email) and duplicate signup
    // (identities empty, no email sent) share this neutral screen.
    go("link-signup");
  }

  async function forgot(e: FormEvent) {
    e.preventDefault();
    const email = form.email.trim();
    if (!EMAIL_RE.test(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    clearPasswords();
    const via = await requestAuthEmail({ action: "recovery", email });
    if (via === "rate_limited") {
      setBusy(false);
      setError("Too many codes requested. Please wait a minute and try again.");
      return;
    }
    const { error: err } =
      via === "fallback"
        ? await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${window.location.origin}/app`,
          })
        : { error: null };
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "We could not send the reset email. Please try again."));
      return;
    }
    // Known and unknown emails land on the same neutral screen.
    go(via === "fallback" ? "link-recovery" : "otp-recovery");
  }

  async function setPassword(e: FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) {
      setError("Please choose a password of at least 8 characters.");
      return;
    }
    if (form.password !== form.confirm_password) {
      setError("Both passwords do not match. Please type the same password twice.");
      clearPasswords();
      return;
    }
    setBusy(true);
    setError(null);
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      setBusy(false);
      setError("Your reset session has expired. Please request a new code and try again.");
      return;
    }
    const { error: err } = await supabase.auth.updateUser({ password: form.password });
    clearPasswords();
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "Password could not be changed. Please try again."));
    } else {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      clearRecoveryPending();
      setNotice("Your password has been changed.");
      onDone();
    }
  }

  if (mode === "link-signup" || mode === "link-recovery") {
    const recovery = mode === "link-recovery";
    return (
      <div className="capp-card capp-form">
        {backButton}
        <h2>Check your email</h2>
        <p className="capp-muted">
          {recovery ? (
            <>
              If an account exists for <strong>{form.email.trim()}</strong>, we sent an email to
              it. Open it and tap the password reset link inside to set a new password. The link
              works once and expires after a short time.
            </>
          ) : (
            <>
              If this email can be registered, we sent an email to{" "}
              <strong>{form.email.trim()}</strong>. Open it and tap the verification link inside
              to finish creating your account. The link works once and expires after a short
              time. If you already have an account, go back and sign in.
            </>
          )}
        </p>
        {error ? <Alert kind="error">{error}</Alert> : null}
        {notice ? <Alert kind="success">{notice}</Alert> : null}
        <button
          type="button"
          className="capp-btn-outline"
          disabled={busy}
          onClick={() => {
            void (async () => {
              setBusy(true);
              setError(null);
              setNotice(null);
              const { error: err } = recovery
                ? await supabase.auth.resetPasswordForEmail(form.email.trim(), {
                    redirectTo: `${window.location.origin}/app`,
                  })
                : await supabase.auth.resend({
                    type: "signup",
                    email: form.email.trim(),
                    options: { emailRedirectTo: `${window.location.origin}/app` },
                  });
              setBusy(false);
              if (err)
                setError(
                  friendlyCustomerError(
                    err,
                    "We could not resend the email. Please wait and try again.",
                  ),
                );
              else
                setNotice(
                  `If this email can be used, a new link has been sent to ${form.email.trim()}.`,
                );
            })();
          }}
        >
          {busy ? "Sending…" : "Resend email link"}
        </button>
        <p className="capp-hint">No email yet? Check your spam or junk folder.</p>
      </div>
    );
  }
  if (mode === "otp-signup")
    return (
      <OtpForm
        email={form.email.trim()}
        type="signup"
        initialNotice={notice}
        onVerified={(u) => afterAuth(u)}
        onBack={back}
      />
    );
  if (mode === "otp-recovery")
    return (
      <OtpForm
        email={form.email.trim()}
        type="recovery"
        onVerified={() => {
          setSetPasswordCanGoBack(true);
          replace("set-password");
        }}
        onBack={back}
      />
    );
  if (mode === "set-password")
    return (
      <form className="capp-card capp-form" onSubmit={setPassword} noValidate>
        {setPasswordCanGoBack ? (
          <button
            type="button"
            className="capp-auth-back"
            disabled={busy}
            onClick={() => replace("login")}
          >
            ← Back to sign in
          </button>
        ) : null}
        <h2>Set a new password</h2>
        <p className="capp-muted">Choose a new password for your account.</p>
        <label className="capp-field">
          <span>New password</span>
          <input
            className="capp-input"
            type="password"
            autoComplete="new-password"
            value={form.password}
            onChange={set("password")}
            placeholder="At least 8 characters"
          />
        </label>
        <label className="capp-field">
          <span>Confirm new password</span>
          <input
            className="capp-input"
            type="password"
            autoComplete="new-password"
            value={form.confirm_password}
            onChange={set("confirm_password")}
            placeholder="Type the same password again"
          />
        </label>
        {error ? <Alert kind="error">{error}</Alert> : null}
        <button className="capp-btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save New Password"}
        </button>
        <p className="capp-hint">
          <ShieldCheck size={14} /> We never ask for your password on WhatsApp or by phone.
        </p>
      </form>
    );
  if (mode === "forgot")
    return (
      <form className="capp-card capp-form" onSubmit={forgot} noValidate>
        {backButton}
        <h2>Forgot password?</h2>
        <p className="capp-muted">Enter your email. We will send you a reset code.</p>
        <label className="capp-field">
          <span>Email address</span>
          <input
            className="capp-input"
            type="email"
            inputMode="email"
            maxLength={320}
            autoComplete="email"
            value={form.email}
            onChange={set("email")}
            placeholder="you@example.com"
          />
        </label>
        {error ? <Alert kind="error">{error}</Alert> : null}
        {notice ? <Alert kind="success">{notice}</Alert> : null}
        <button className="capp-btn-primary" disabled={busy}>
          {busy ? "Please wait…" : "Send Reset Code"}
        </button>
        <div className="capp-auth-safety">
          <strong>Stay safe</strong>
          <span>
            Al-Bahr staff will never ask for this code on call or chat. Never share it with
            anyone.
          </span>
        </div>
      </form>
    );

  const isRegister = mode === "register";
  return (
    <form
      className="capp-card capp-form"
      onSubmit={isRegister ? register : login}
      noValidate
    >
      {backButton}
      <h2>{isRegister ? "Create your account" : "Sign in"}</h2>
      <p className="capp-muted">
        {isRegister
          ? "One account for your requests, quotes and trip documents."
          : "Sign in to see your requests and quotes."}
      </p>
      {isRegister ? (
        <>
          <label className="capp-field">
            <span>Full name</span>
            <input
              className="capp-input"
              maxLength={200}
              autoComplete="name"
              value={form.full_name}
              onChange={set("full_name")}
              placeholder="Your full name"
            />
          </label>
          <div className="capp-grid2">
            <label className="capp-field">
              <span>WhatsApp number</span>
              <input
                className="capp-input"
                maxLength={30}
                inputMode="tel"
                autoComplete="tel"
                value={form.whatsapp}
                onChange={set("whatsapp")}
                placeholder="+92 3xx xxxxxxx"
              />
            </label>
            <label className="capp-field">
              <span>City</span>
              <input
                className="capp-input"
                maxLength={100}
                autoComplete="address-level2"
                value={form.city}
                onChange={set("city")}
                placeholder="Lahore"
              />
            </label>
          </div>
        </>
      ) : null}
      <label className="capp-field">
        <span>Email address</span>
        <input
          className="capp-input"
          id={isRegister ? "customer-register-email" : "customer-login-email"}
          name={isRegister ? "customer-register-email" : "customer-login-email"}
          type="email"
          inputMode="email"
          maxLength={320}
          autoComplete="email"
          value={form.email}
          onChange={set("email")}
          placeholder="you@example.com"
        />
      </label>
      <label className="capp-field">
        <span>Password</span>
        <input
          className="capp-input"
          id={isRegister ? "customer-register-password" : "customer-login-password"}
          name={isRegister ? "customer-register-password" : "customer-login-password"}
          type="password"
          autoComplete={isRegister ? "new-password" : "current-password"}
          value={form.password}
          onChange={set("password")}
          placeholder={isRegister ? "At least 8 characters" : "Your password"}
        />
      </label>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
      <button className="capp-btn-primary" disabled={busy}>
        {busy ? "Please wait…" : isRegister ? "Create Account" : "Sign In"}
      </button>
      <div className="capp-links">
        {!isRegister ? (
          <button type="button" onClick={() => go("forgot")} disabled={busy}>
            Forgot password?
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => go(isRegister ? "login" : "register")}
          disabled={busy}
        >
          {isRegister ? "Already have an account? Sign in" : "New here? Create account"}
        </button>
      </div>
      <p className="capp-hint">
        <ShieldCheck size={14} /> Email verification keeps your requests private. We never ask for
        your password on WhatsApp or by phone.
      </p>
      <p className="capp-auth-terms">
        By continuing you agree to our <a href="/privacy">Privacy Policy</a>.
      </p>
    </form>
  );
}

/* ---------------- Demand form (no documents) --------------------------- */
/* New Request (mockup V8): three separate screens, one step each —
   1 Service (+ Ziyarat for Umrah), 2 Trip details, 3 Travellers.
   Each screen fits the phone without page scroll: the step content
   flexes, Back/Continue stay pinned at the bottom of the screen, and
   only the travellers list scrolls inside itself when it grows.
   Styles: ./customer-demand.css (scoped .capp-demand-* only). */
const DEMAND_STEPS = ["Service", "Trip details", "Travellers"] as const;

function DemandForm({
  initialService = "umrah",
  settings,
  onSubmitted,
}: {
  initialService?: ServiceType;
  settings: AppSettings;
  onSubmitted: (r: CustomerRequest) => void;
}) {
  const [service, setService] = useState<ServiceType>(initialService);
  const [addZiyarat, setAddZiyarat] = useState(false);
  const [destination, setDestination] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [budget, setBudget] = useState("");
  const [notes, setNotes] = useState("");
  const [details, setDetails] = useState<Record<string, string>>({});
  const [travellers, setTravellers] = useState<{ full_name: string; relation: Relation }[]>([
    { full_name: "", relation: "self" },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  // Phone Back returns to the previous request step, keeping entries.
  useHistoryScreen("customer-request-step", String(step), (value) => {
    const next = Number(value);
    if (next >= 1 && next <= 3) setStep(next);
  });

  const serviceLabel = SERVICES.find((s) => s.value === service)?.label ?? service;
  const ziyaratOn = service === "umrah" && addZiyarat;

  function goTo(next: number) {
    setError(null);
    setStep(next);
  }

  /** Step 2 -> 3, with the date/budget checks shown on this screen. */
  function continueFromTrip() {
    if (!destination.trim()) {
      setError(`Please select ${SERVICE_FIELDS[service].destinationLabel.toLowerCase()}.`);
      return;
    }
    if (!travelDate) {
      setError("Please select your travel date.");
      return;
    }
    if (travelDate < new Date().toISOString().slice(0, 10)) {
      setError("Travel date cannot be in the past.");
      return;
    }
    if (travelDate && returnDate && returnDate < travelDate) {
      setError("Return date cannot be before the travel date.");
      return;
    }
    if (budget && (Number.isNaN(Number(budget)) || Number(budget) < 0)) {
      setError("Please write a valid budget, or leave it blank.");
      return;
    }
    goTo(3);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    // Enter inside a step 1/2 field must move forward, never send the
    // request early (the traveller names are not filled yet).
    if (step === 1) return goTo(2);
    if (step === 2) return continueFromTrip();
    setBusy(true);
    setError(null);
    const clean = travellers.map((t) => ({ full_name: t.full_name.trim(), relation: t.relation }));
    if (clean.some((t) => t.full_name.length < 2)) {
      setBusy(false);
      setError("Please write every traveller's full name.");
      return;
    }
    if (travelDate && returnDate && returnDate < travelDate) {
      setBusy(false);
      setError("Return date cannot be before the travel date.");
      return;
    }
    // Ziyarat choice rides the existing RPC payload: structured keys in
    // p_details (read back by ziyaratChoice()) plus a plain line in
    // p_notes so the team sees it even without opening the details.
    const ziyaratSar = settings.ziyaratSarPerPerson;
    const ziyaratTotal = ziyaratOn ? ziyaratTotalSar(clean.length, ziyaratSar) : 0;
    const ziyaratNote =
      service === "umrah"
        ? ziyaratOn
          ? `[Ziyarat: Yes — ${formatSAR(ziyaratSar)} x ${clean.length} = ${formatSAR(ziyaratTotal)}]`
          : "[Ziyarat: No]"
        : "";
    const notesWithZiyarat = [notes.trim(), ziyaratNote].filter(Boolean).join("\n").slice(0, 2000);
    const { data, error: err } = await customerDb.rpc("submit_customer_request", {
      p_service_type: service,
      p_destination: destination.trim() || null,
      p_travel_date: travelDate || null,
      p_return_date: returnDate || null,
      p_budget_pkr: budget ? Number(budget) : null,
      p_notes: notesWithZiyarat || null,
      p_travellers: clean,
      p_details: {
        ...Object.fromEntries(
          SERVICE_FIELDS[service].fields
            .map((f) => [f.key, (details[f.key] ?? "").trim()])
            .filter(([, v]) => v),
        ),
        ...(service === "umrah"
          ? {
              ziyarat: ziyaratOn ? "yes" : "no",
              ziyarat_sar_per_person: String(ziyaratSar),
              ziyarat_total_sar: String(ziyaratTotal),
            }
          : {}),
      },
    });
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "Your request could not be sent. Please try again."));
      return;
    }
    onSubmitted(data as CustomerRequest);
  }

  return (
    <form className="capp-form capp-demand" onSubmit={submit} noValidate>
      <div className="capp-demand-head">
        <p className="capp-eyebrow">
          New Request · Step {step} of 3
        </p>
        <ol className="capp-demand-progress" aria-label="New request steps">
          {DEMAND_STEPS.map((label, i) => (
            <li
              key={label}
              className={i + 1 < step ? "done" : i + 1 === step ? "now" : ""}
              aria-current={i + 1 === step ? "step" : undefined}
            >
              <span aria-hidden="true" />
              {label}
            </li>
          ))}
        </ol>
      </div>

      {step === 1 ? (
        <section className="capp-demand-screen" aria-label="Choose a service">
          <h2 className="capp-h2">What do you need?</h2>
          <div
            className="capp-service-grid capp-demand-services"
            role="radiogroup"
            aria-label="Service"
          >
            {SERVICES.map((svc) => (
              <ServiceCard
                key={svc.value}
                service={svc}
                compact
                selected={service === svc.value}
                onClick={() => {
                  if (svc.value !== service) {
                    setDestination("");
                    setDetails({});
                  }
                  setService(svc.value);
                }}
              />
            ))}
          </div>
          {service === "umrah" ? (
            <div className="capp-ziyarat capp-demand-ziyarat">
              <label>
                <input
                  type="checkbox"
                  checked={addZiyarat}
                  onChange={(e) => setAddZiyarat(e.target.checked)}
                />
                <span>
                  <span className="capp-ziyarat-title">
                    Add Ziyarat — {formatSAR(settings.ziyaratSarPerPerson)} per person
                  </span>
                  <span className="capp-ziyarat-sub">
                    Guided Ziyarat in Makkah &amp; Madinah. Air ticket is included in the Umrah
                    package; Ziyarat is added to the quote and payable with the balance.
                  </span>
                </span>
              </label>
              {addZiyarat ? (
                <p className="capp-ziyarat-total">
                  <span>
                    Ziyarat total ({formatSAR(settings.ziyaratSarPerPerson)} x {travellers.length}{" "}
                    traveller{travellers.length > 1 ? "s" : ""})
                  </span>
                  <strong>
                    +{formatSAR(ziyaratTotalSar(travellers.length, settings.ziyaratSarPerPerson))}
                  </strong>
                </p>
              ) : null}
            </div>
          ) : (
            <p className="capp-demand-note">
              No documents and no payment now — first we send you a clear quote in this app.
            </p>
          )}
        </section>
      ) : null}

      {step === 2 ? (
        <section className="capp-demand-screen" aria-label="Trip details">
          <h2 className="capp-h2">Your trip details</h2>
          <p className="capp-demand-summary">
            {serviceLabel}
            {ziyaratOn ? " · Ziyarat added" : ""}
          </p>
          <div className="capp-card capp-form capp-demand-card">
            <label className="capp-field">
              <span>{SERVICE_FIELDS[service].destinationLabel}</span>
              {SERVICE_FIELDS[service].destinationOptions || ["visit_visa","gamca","jobs_abroad"].includes(service) ? (
                <select className="capp-input" value={destination} onChange={(e) => setDestination(e.target.value)}>
                  <option value="">{SERVICE_FIELDS[service].destinationPlaceholder}</option>
                  {(SERVICE_FIELDS[service].destinationOptions ?? WORLD_COUNTRIES.map((c) => c.name)).map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input className="capp-input" maxLength={200} value={destination} onChange={(e) => setDestination(e.target.value)} placeholder={SERVICE_FIELDS[service].destinationPlaceholder} list={service === "air_ticket" ? "capp-routes" : undefined} />
              )}
              {service === "air_ticket" ? (
                <datalist id="capp-routes">
                  {["Lahore to Jeddah","Lahore to Dubai","Lahore to London","Lahore to Istanbul","Islamabad to Jeddah","Karachi to Dubai","Lahore to Kuala Lumpur"].map((o) => <option key={o} value={o} />)}
                </datalist>
              ) : null}
            </label>
            <div className="capp-demand-fields">
              {SERVICE_FIELDS[service].fields.map((f) => (
                <label className="capp-field" key={f.key}>
                  <span>{f.label}</span>
                  {f.options ? (
                    <select className="capp-input" value={details[f.key] ?? ""} onChange={(e) => setDetails((p) => ({ ...p, [f.key]: e.target.value }))}>
                      <option value="">Select {f.label.toLowerCase()}</option>
                      {f.options.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input className="capp-input" maxLength={200} value={details[f.key] ?? ""} onChange={(e) => setDetails((p) => ({ ...p, [f.key]: e.target.value }))} placeholder={f.placeholder} />
                  )}
                </label>
              ))}
            </div>
            <div className="capp-grid2">
              <label className="capp-field">
                <span>Travel date</span>
                <input
                  className="capp-input"
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                />
              </label>
              <label className="capp-field">
                <span>Return date</span>
                <input
                  className="capp-input"
                  type="date"
                  min={travelDate || undefined}
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                />
              </label>
            </div>
            <label className="capp-field">
              <span>Your budget (Rs, optional)</span>
              <select className="capp-input" value={budget} onChange={(e) => setBudget(e.target.value)}>
                <option value="">Select budget range (optional)</option>
                <option value="200000">Up to Rs 200,000</option>
                <option value="350000">Rs 200,000 - 350,000</option>
                <option value="500000">Rs 350,000 - 500,000</option>
                <option value="750000">Rs 500,000 - 750,000</option>
                <option value="1000000">Rs 750,000 - 1,000,000</option>
                <option value="1500000">Above Rs 1,000,000</option>
              </select>
            </label>
            <label className="capp-field capp-demand-notes">
              <span>Notes for our team</span>
              <textarea
                className="capp-input"
                rows={2}
                maxLength={2000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Hotel distance, room sharing, anything important…"
              />
            </label>
          </div>
        </section>
      ) : null}

      {step === 3 ? (
        <section className="capp-demand-screen" aria-label="Travellers">
          <h2 className="capp-h2">Who is travelling?</h2>
          <p className="capp-demand-summary">
            {serviceLabel}
            {destination.trim() ? ` · ${destination.trim()}` : ""}
            {ziyaratOn ? " · Ziyarat added" : ""}
          </p>
          <p className="capp-muted capp-demand-note">
            Names and relation only. <strong>No documents are needed now</strong> — we ask for
            documents only after you accept our quote.
          </p>
          <div className="capp-demand-travellers">
            {travellers.map((t, i) => (
              <div className="capp-card capp-demand-traveller" key={i}>
                <span className="capp-demand-traveller-num" aria-hidden="true">
                  {i + 1}
                </span>
                <input
                  className="capp-input"
                  aria-label={`Traveller ${i + 1} full name`}
                  maxLength={200}
                  value={t.full_name}
                  onChange={(e) =>
                    setTravellers((p) =>
                      p.map((x, j) => (j === i ? { ...x, full_name: e.target.value } : x)),
                    )
                  }
                  placeholder={`Traveller ${i + 1} full name`}
                />
                <select
                  className="capp-input capp-demand-relation"
                  aria-label={`Traveller ${i + 1} relation`}
                  value={t.relation}
                  onChange={(e) =>
                    setTravellers((p) =>
                      p.map((x, j) =>
                        j === i ? { ...x, relation: e.target.value as Relation } : x,
                      ),
                    )
                  }
                >
                  <option value="self">Myself</option>
                  <option value="spouse">Spouse</option>
                  <option value="child">Child</option>
                  <option value="parent">Parent</option>
                  <option value="sibling">Brother / Sister</option>
                  <option value="other">Other</option>
                </select>
                {travellers.length > 1 ? (
                  <button
                    type="button"
                    className="capp-demand-remove"
                    aria-label={`Remove traveller ${i + 1}`}
                    onClick={() => setTravellers((p) => p.filter((_, j) => j !== i))}
                  >
                    <Trash2 size={17} />
                  </button>
                ) : null}
              </div>
            ))}
          </div>
          {travellers.length < 50 ? (
            <button
              type="button"
              className="capp-btn-outline capp-demand-add"
              onClick={() => setTravellers((p) => [...p, { full_name: "", relation: "other" }])}
            >
              <UserPlus size={18} /> Add Family Member
            </button>
          ) : null}
          <p className="capp-hint capp-demand-advance">
            Advance after quote acceptance is{" "}
            {formatPKR(advanceForTravellers(travellers.length, settings.advancePerPersonPkr))} (
            {formatPKR(settings.advancePerPersonPkr)} per traveller). No payment is taken in this
            step.
          </p>
        </section>
      ) : null}

      {error ? <Alert kind="error">{error}</Alert> : null}

      <div className={`capp-demand-actions${step === 1 ? " capp-demand-actions-single" : ""}`}>
        {step > 1 ? (
          <button
            type="button"
            className="capp-btn-outline"
            disabled={busy}
            onClick={() => goTo(step - 1)}
          >
            Back
          </button>
        ) : null}
        {step === 1 ? (
          <button type="button" className="capp-btn-primary" onClick={() => goTo(2)}>
            Continue
          </button>
        ) : step === 2 ? (
          <button type="button" className="capp-btn-primary" onClick={continueFromTrip}>
            Continue
          </button>
        ) : (
          <button className="capp-btn-primary" disabled={busy}>
            {busy ? "Sending…" : "Send Request"}
          </button>
        )}
      </div>
    </form>
  );
}

/* ---------------- Quote view ------------------------------------------- */
function QuoteView({
  request,
  quote,
  lines,
  settings,
  onChanged,
  mode = "quote",
  onConfirm,
  onBackToQuote,
  onAccepted,
}: {
  request: CustomerRequest;
  quote: CustomerQuote;
  lines: QuoteLine[];
  settings: AppSettings;
  onChanged: () => void;
  /** Mockup V8: quote and confirm/terms are separate screens. */
  mode?: "quote" | "confirm";
  onConfirm?: () => void;
  onBackToQuote?: () => void;
  onAccepted?: () => void;
}) {
  const [ticks, setTicks] = useState({ refund: false, visa: false, privacy: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expired = quote.status === "sent" && new Date(quote.valid_until) <= new Date();
  const serviceLabel = SERVICES.find((s) => s.value === request.service_type)?.label;
  const isUmrah = request.service_type === "umrah";
  const ziyarat = ziyaratChoice(request, quote);
  // Per-person advance actually charged on this quote (server-computed).
  const advancePerPerson =
    request.travellers_count > 0
      ? Math.round(Number(quote.advance_pkr) / request.travellers_count)
      : settings.advancePerPersonPkr;

  async function accept() {
    setBusy(true);
    setError(null);
    const { error: err } = await customerDb.rpc("accept_customer_quote", {
      p_quote_id: quote.id,
      p_refund_ack: ticks.refund,
      p_visa_ack: ticks.visa,
      p_privacy_ack: ticks.privacy,
    });
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "The quote could not be accepted. Please try again."));
      return;
    }
    onChanged();
    onAccepted?.();
  }
  async function decline() {
    setBusy(true);
    setError(null);
    const { error: err } = await customerDb.rpc("decline_customer_quote", { p_quote_id: quote.id });
    setBusy(false);
    if (err) {
      setError(friendlyCustomerError(err, "The quote could not be declined. Please try again."));
      return;
    }
    onChanged();
  }

  if (mode === "confirm") {
    return (
      <section className="capp-card capp-form" aria-label="Confirm your quote">
        <span className="capp-eyebrow">Step 2 of 7 · Confirm</span>
        <h2 className="capp-h2">Before you accept</h2>
        <p className="capp-muted">Please read carefully.</p>
        <div className="capp-totals">
          <p>
            <span>Total</span>
            <strong>
              {formatPKR(quote.total_pkr)}
              {ziyarat.selected ? (
                <span className="capp-sar"> + {formatSAR(ziyarat.totalSar)}</span>
              ) : null}
            </strong>
          </p>
          <p>
            <span>
              Advance ({formatPKR(advancePerPerson)} x {request.travellers_count})
            </span>
            <strong>{formatPKR(quote.advance_pkr)}</strong>
          </p>
          <p>
            <span>Balance after visa is shown</span>
            <strong>
              {formatPKR(quote.balance_pkr)}
              {ziyarat.selected ? (
                <span className="capp-sar"> + {formatSAR(ziyarat.totalSar)}</span>
              ) : null}
            </strong>
          </p>
        </div>
        <ul className="capp-check-list">
          <li>
            <Check size={16} /> Every charge, hotel name, night and room type in your quote is
            written on the quote screen.
          </li>
          <li>
            <Check size={16} /> Documents are asked only after you accept — then the advance
            confirms your booking.
          </li>
          <li>
            <Check size={16} /> Balance is paid after your visa is issued and shown in the app.
          </li>
          <li>
            <Check size={16} /> Cancellation and refund terms below are part of this quote.
          </li>
        </ul>
        <div className="capp-terms">
          <strong>Refund terms — only where Al-Bahr is at fault</strong>
          <p>{settings.refundPolicyText}</p>
        </div>
        {quote.status === "accepted" ? (
          <>
            <Alert kind="success">Quote accepted. Next step: upload your documents.</Alert>
            {onAccepted ? (
              <button type="button" className="capp-btn-primary" onClick={onAccepted}>
                Continue to Documents
              </button>
            ) : null}
          </>
        ) : quote.status === "sent" && !expired ? (
          <>
            <fieldset className="capp-consent">
              <legend>I have read and accept the quote and terms</legend>
              {(
                [
                  ["refund", `Refund policy: ${settings.refundPolicyText}`],
                  ["visa", CONSENT_TEXT.visa],
                  ["privacy", CONSENT_TEXT.privacy],
                ] as const
              ).map(([key, text]) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    checked={ticks[key]}
                    onChange={(e) => setTicks((p) => ({ ...p, [key]: e.target.checked }))}
                  />
                  <span>{text}</span>
                </label>
              ))}
            </fieldset>
            {error ? <Alert kind="error">{error}</Alert> : null}
            <button
              className="capp-btn-primary"
              disabled={busy || !(ticks.refund && ticks.visa && ticks.privacy)}
              onClick={accept}
            >
              {busy ? "Please wait…" : "Confirm & Continue to Documents"}
            </button>
          </>
        ) : (
          <Alert kind="info">
            {expired
              ? "This quote has expired. Please send a new request for a fresh quote."
              : "This quote is no longer open. Send a new request any time."}
          </Alert>
        )}
        {onBackToQuote ? (
          <button type="button" className="capp-btn-outline" onClick={onBackToQuote}>
            Go Back to Quote
          </button>
        ) : null}
      </section>
    );
  }

  return (
    <section className="capp-ticket" aria-label="Your quote">
      <div className="capp-ticket-head">
        <div>
          <span className="capp-eyebrow">AL-BAHR QUOTE</span>
          <h3>{serviceLabel}</h3>
          <p>
            {request.reference} · {request.travellers_count} traveller
            {request.travellers_count > 1 ? "s" : ""}
          </p>
        </div>
        <Plane size={30} />
      </div>
      <div className="capp-ticket-body">
        {lines.map((l) => (
          <div className="capp-line" key={l.id}>
            <div>
              <strong>{l.label}</strong>
              {l.detail ? <small>{l.detail}</small> : null}
            </div>
            <span>{formatPKR(l.amount_pkr)}</span>
          </div>
        ))}
        {isUmrah ? (
          <div className="capp-line">
            <div>
              <strong>Air ticket</strong>
              <small>Included in the Umrah package</small>
            </div>
            <span>Included</span>
          </div>
        ) : null}
        {isUmrah && ziyarat.selected ? (
          <div className="capp-line">
            <div>
              <strong>Ziyarat add-on</strong>
              <small>
                {formatSAR(ziyarat.sarPerPerson)} x {request.travellers_count} traveller
                {request.travellers_count > 1 ? "s" : ""} — payable with the balance
              </small>
            </div>
            <span className="capp-sar">+{formatSAR(ziyarat.totalSar)}</span>
          </div>
        ) : isUmrah ? (
          <div className="capp-line">
            <div>
              <strong>Ziyarat</strong>
              <small>Optional add-on — not added to this request</small>
            </div>
            <span>Not added</span>
          </div>
        ) : null}
        <div className="capp-line capp-line-total">
          <strong>Total</strong>
          <span>
            {formatPKR(quote.total_pkr)}
            {ziyarat.selected ? (
              <span className="capp-sar"> + {formatSAR(ziyarat.totalSar)}</span>
            ) : null}
          </span>
        </div>
        <div className="capp-line">
          <span>
            Advance ({formatPKR(advancePerPerson)} x {request.travellers_count})
          </span>
          <strong>{formatPKR(quote.advance_pkr)}</strong>
        </div>
        <div className="capp-line">
          <span>Balance after visa is shown</span>
          <strong>
            {formatPKR(quote.balance_pkr)}
            {ziyarat.selected ? (
              <span className="capp-sar"> + {formatSAR(ziyarat.totalSar)}</span>
            ) : null}
          </strong>
        </div>
        {quote.hotel_makkah || quote.hotel_madinah ? (
          <div className="capp-hotels">
            {quote.hotel_makkah ? (
              <p>
                <strong>Makkah:</strong> {quote.hotel_makkah}
                {quote.distance_makkah ? ` — ${quote.distance_makkah}` : ""}
              </p>
            ) : null}
            {quote.hotel_madinah ? (
              <p>
                <strong>Madinah:</strong> {quote.hotel_madinah}
                {quote.distance_madinah ? ` — ${quote.distance_madinah}` : ""}
              </p>
            ) : null}
          </div>
        ) : null}
        {quote.inclusions ? (
          <p className="capp-note">
            <strong>Included:</strong> {quote.inclusions}
          </p>
        ) : null}
        {quote.exclusions ? (
          <p className="capp-note">
            <strong>Not included:</strong> {quote.exclusions}
          </p>
        ) : null}
        {quote.notes ? <p className="capp-note">{quote.notes}</p> : null}
        <p className="capp-hint">
          Valid until{" "}
          {new Date(quote.valid_until).toLocaleString("en-GB", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
          . Reference <strong>{request.reference}</strong> — keep it for payment.
        </p>

        {quote.status === "accepted" ? (
          <>
            <Alert kind="success">
              Quote accepted. Next step: upload your documents, then pay the advance.
            </Alert>
            {onAccepted ? (
              <button type="button" className="capp-btn-primary" onClick={onAccepted}>
                Continue to Documents
              </button>
            ) : null}
          </>
        ) : null}
        {quote.status === "declined" ? (
          <Alert kind="info">You declined this quote. Send a new request any time.</Alert>
        ) : null}
        {expired ? (
          <Alert kind="error">
            This quote has expired. Please send a new request for a fresh quote.
          </Alert>
        ) : null}

        {quote.status === "sent" && !expired ? (
          <>
            {error ? <Alert kind="error">{error}</Alert> : null}
            <button
              type="button"
              className="capp-btn-primary"
              disabled={busy}
              onClick={() => onConfirm?.()}
            >
              Accept Quote
            </button>
            <button className="capp-btn-ghost" disabled={busy} onClick={() => { if (window.confirm("Decline this quote? You can send a new request any time.")) void decline(); }}>
              Decline this quote
            </button>
          </>
        ) : error ? (
          <Alert kind="error">{error}</Alert>
        ) : null}
      </div>
    </section>
  );
}

/* ---------------- Request detail --------------------------------------- */
/**
 * Mockup V8: My Requests -> Request Detail (overview with the full
 * roadmap) -> one separate screen per step: quote, confirm, documents,
 * advance, visa, balance, documents ready. Every step screen has a
 * working Back to the roadmap; the shell mirrors the screen into
 * browser history so the phone Back button walks the same path.
 */
function RequestDetail({
  request,
  userId,
  settings,
  screen,
  onScreenChange,
  onBack,
  onChanged,
}: {
  request: CustomerRequest;
  userId: string;
  settings: AppSettings;
  screen: DetailScreen;
  onScreenChange: (screen: DetailScreen) => void;
  onBack: () => void;
  onChanged: () => void;
}) {
  const [travellers, setTravellers] = useState<RequestTraveller[]>([]);
  const [docs, setDocs] = useState<CustomerDocument[]>([]);
  const [quotes, setQuotes] = useState<CustomerQuote[]>([]);
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [helpCategory, setHelpCategory] = useState<SupportCategory>("general");
  // Mockup V8: every step is its own screen via the shell-level
  // `screen` prop (quote..ready) — never one long page.
  const load = useCallback(async () => {
    try {
      const d = await fetchRequestDetail(request.id);
      setTravellers(d.travellers);
      setDocs(await fetchDocuments(request.id).catch(() => []));
      setQuotes(d.quotes);
      setLines(d.lines);
    } catch (e) {
      setError(friendlyCustomerError(e, "Details could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [request.id]);
  useEffect(() => {
    void load();
  }, [load]);
  const latest = quotes.find((q) => q.status !== "superseded") ?? quotes[0];
  const accepted = latest?.status === "accepted";
  const quoteOpen = latest?.status === "sent" && new Date(latest.valid_until) > new Date();
  const status = request.status;
  const closed = ["declined", "expired", "cancelled"].includes(status);
  // A cancelled request keeps its quote readable but locks every later step.
  const journeyOpen = accepted && status !== "cancelled";
  // QA gate: advance opens only after every document is verified
  // (or the advance was already paid under the earlier flow).
  const docGate = documentsVerifiedCount(request.service_type, travellers, docs);
  const advanceAlreadyPaid = [
    "advance_paid",
    "visa_ready",
    "documents_ready",
    "completed",
  ].includes(status);
  const advanceOpen = journeyOpen && (docGate.allVerified || advanceAlreadyPaid);

  type StepState = "done" | "now" | "locked";
  const steps: {
    key: Exclude<DetailScreen, "overview">;
    title: string;
    note: string;
    state: StepState;
  }[] = [
    {
      key: "quote",
      title: "Your Quote",
      note: !latest
        ? "Our team is preparing your quote"
        : accepted
          ? "Quote accepted"
          : quoteOpen
            ? "Read your quote and accept it"
            : "This quote is closed",
      state: accepted ? "done" : "now",
    },
    {
      key: "confirm",
      title: "Confirm & Terms",
      note: accepted
        ? "Terms accepted"
        : quoteOpen
          ? "Read the terms, then confirm"
          : "Opens after your quote arrives",
      state: accepted ? "done" : quoteOpen ? "now" : "locked",
    },
    {
      key: "documents",
      title: "Upload Documents",
      note: !journeyOpen
        ? "Only after you accept the quote"
        : ["accepted", "documents_pending"].includes(status)
          ? "Passport, CNIC and photo for every traveller"
          : docGate.allVerified
            ? "All documents verified"
            : status === "documents_submitted"
              ? `Documents sent — our team is checking (${docGate.verified} of ${docGate.required} verified)`
              : "Documents received",
      state: !journeyOpen
        ? "locked"
        : docGate.allVerified || advanceAlreadyPaid
          ? "done"
          : "now",
    },
    {
      key: "advance",
      title: "Pay Advance",
      note: !journeyOpen
        ? "After documents, to confirm your booking"
        : advanceAlreadyPaid
          ? "Advance verified"
          : !docGate.allVerified
            ? `Opens after document verification (${docGate.verified} of ${docGate.required} verified)`
            : "Documents verified — pay the advance to confirm your booking",
      state: !advanceOpen ? "locked" : advanceAlreadyPaid ? "done" : "now",
    },
    {
      key: "visa",
      title: "Your Visa",
      note:
        status === "advance_paid"
          ? "Visa processing — masked proof appears here"
          : ["visa_ready", "documents_ready", "completed"].includes(status)
            ? "Visa issued — masked proof"
            : "Starts after the advance is verified",
      state: !journeyOpen
        ? "locked"
        : status === "advance_paid"
          ? "now"
          : ["visa_ready", "documents_ready", "completed"].includes(status)
            ? "done"
            : "locked",
    },
    {
      key: "balance",
      title: "Pay Balance",
      note:
        status === "visa_ready"
          ? "Balance due after your visa is shown"
          : ["documents_ready", "completed"].includes(status)
            ? "Balance paid"
            : "After your visa is issued",
      state: !journeyOpen
        ? "locked"
        : status === "visa_ready"
          ? "now"
          : ["documents_ready", "completed"].includes(status)
            ? "done"
            : "locked",
    },
    {
      key: "ready",
      title: "All Documents Ready",
      note: ["documents_ready", "completed"].includes(status)
        ? "Visa, ticket and vouchers — download here"
        : "Full documents unlock after the balance",
      state: !journeyOpen
        ? "locked"
        : status === "completed"
          ? "done"
          : status === "documents_ready"
            ? "now"
            : "locked",
    },
  ];
  const currentStep = steps.find((st) => st.state === "now") ?? steps[steps.length - 1];
  const stepIndex = steps.findIndex((st) => st.key === screen);
  const activeStep = stepIndex >= 0 ? steps[stepIndex] : null;

  function refresh() {
    void load();
    onChanged();
  }

  /* ---- One step screen (quote / confirm / documents / advance /
         visa / balance / documents ready) ---- */
  if (screen !== "overview" && activeStep) {
    const locked = activeStep.state === "locked";
    return (
      <div className="capp-form">
        <button className="capp-back" onClick={() => onScreenChange("overview")}>
          <ChevronLeft size={18} /> Request Steps
        </button>
        <p className="capp-eyebrow">
          {request.reference} · Step {stepIndex + 1} of 7
        </p>
        {error ? <Alert kind="error">{error}</Alert> : null}
        {loading ? (
          <p className="capp-muted capp-center">Loading…</p>
        ) : locked ? (
          <section className="capp-card capp-form">
            <h2 className="capp-h2">{activeStep.title}</h2>
            <p className="capp-muted">
              <Lock size={15} /> {activeStep.note}. Please complete the earlier step first — nothing
              is due here yet.
            </p>
            <button
              type="button"
              className="capp-btn-primary"
              onClick={() => onScreenChange(currentStep.key)}
            >
              Go to {currentStep.title}
            </button>
            <button
              type="button"
              className="capp-btn-outline"
              onClick={() => onScreenChange("overview")}
            >
              Back to Request Steps
            </button>
          </section>
        ) : screen === "quote" ? (
          latest ? (
            <>
              <h2 className="capp-h2">{accepted ? "Your quote" : "Your quote is ready"}</h2>
              <QuoteView
                request={request}
                quote={latest}
                settings={settings}
                lines={lines.filter((l) => l.quote_id === latest.id)}
                mode="quote"
                onConfirm={() => onScreenChange("confirm")}
                onAccepted={() => onScreenChange("documents")}
                onChanged={refresh}
              />
            </>
          ) : (
            <section className="capp-card capp-form">
              <span className="capp-eyebrow">Step 1 of 7 · Quote</span>
              <h2 className="capp-h2">Request received</h2>
              <p className="capp-muted">
                Request <strong>{request.reference}</strong> is with our team. Your quote is being
                prepared and will appear here — no documents and no payment are needed yet.
              </p>
              <p className="capp-hint">
                You will see the quote in this app as soon as it is ready.
              </p>
            </section>
          )
        ) : screen === "confirm" && latest ? (
          <QuoteView
            request={request}
            quote={latest}
            settings={settings}
            lines={lines.filter((l) => l.quote_id === latest.id)}
            mode="confirm"
            onBackToQuote={() => onScreenChange("quote")}
            onAccepted={() => onScreenChange("documents")}
            onChanged={refresh}
          />
        ) : screen === "documents" && accepted ? (
          <DocumentsStep
            request={request}
            travellers={travellers}
            userId={userId}
            onChanged={onChanged}
            onContinue={() => onScreenChange("advance")}
          />
        ) : screen === "advance" && accepted && latest ? (
          <AdvanceStep
            request={request}
            quote={latest}
            travellers={travellers}
            onChanged={refresh}
            onContinue={() => onScreenChange("visa")}
          />
        ) : (screen === "visa" || screen === "balance" || screen === "ready") &&
          accepted &&
          latest ? (
          <>
            <VisaBalanceVaultStep
              request={request}
              quote={latest}
              travellers={travellers}
              onChanged={refresh}
              screen={screen}
              onContinue={() => onScreenChange(screen === "visa" ? "balance" : "ready")}
            />
            {screen === "ready" ? (
              <>
                <TripGuidanceStep request={request} />
                <RemindersSection request={request} />
                <FlightDayMode
                  request={request}
                  onOpenDocuments={() => {
                    onScreenChange("ready");
                    window.requestAnimationFrame(() =>
                      window.scrollTo({ top: 0, behavior: "smooth" }),
                    );
                  }}
                  onHelp={(category) => {
                    setHelpCategory(category);
                    onScreenChange("overview");
                    window.requestAnimationFrame(() =>
                      document
                        .getElementById("capp-support")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" }),
                    );
                  }}
                />
                {request.service_type === "umrah" ? <UmrahGuide /> : null}
              </>
            ) : null}
          </>
        ) : (
          <section className="capp-card capp-form">
            <h2 className="capp-h2">{activeStep.title}</h2>
            <p className="capp-muted">{activeStep.note}.</p>
            <button
              type="button"
              className="capp-btn-outline"
              onClick={() => onScreenChange("overview")}
            >
              Back to Request Steps
            </button>
          </section>
        )}
      </div>
    );
  }

  /* ---- Request Detail overview: summary + roadmap of step screens ---- */
  return (
    <div className="capp-form">
      <button className="capp-back" onClick={onBack}>
        <ChevronLeft size={18} /> My Requests
      </button>
      <div className="capp-card">
        <div className="capp-row-between">
          <div>
            <span className="capp-eyebrow">{request.reference}</span>
            <h2 className="capp-h2">
              {SERVICES.find((s) => s.value === request.service_type)?.label}
            </h2>
          </div>
          <StatusChip status={request.status} />
        </div>
        <Timeline status={request.status} />
        {request.destination ? <p className="capp-note">{request.destination}</p> : null}
        {Object.entries(request.details ?? {})
          .filter(([k]) => k !== "ziyarat_sar_per_person" && k !== "ziyarat_total_sar")
          .map(([k, v]) =>
            k === "ziyarat" ? (
              <p className="capp-note" key={k}>
                <strong>Ziyarat:</strong>{" "}
                {ziyaratChoice(request).selected
                  ? `Yes — ${formatSAR(ziyaratChoice(request).sarPerPerson)} x ${request.travellers_count} = ${formatSAR(ziyaratChoice(request).totalSar)}`
                  : "No"}
              </p>
            ) : (
              <p className="capp-note" key={k}>
                <strong>{k.replace(/_/g, " ")}:</strong> {v}
              </p>
            ),
          )}
        <p className="capp-note">
          {request.travel_date ? `Travel: ${request.travel_date}` : "Travel date: flexible"}
          {request.return_date ? ` · Return: ${request.return_date}` : ""}
          {request.budget_pkr ? ` · Budget: ${formatPKR(request.budget_pkr)}` : ""}
        </p>
        <div className="capp-traveller-chips">
          {travellers.map((t) => (
            <span key={t.id}>
              {t.full_name} · {t.relation}
            </span>
          ))}
        </div>
        {status === "received" || status === "under_review" ? (
          <p className="capp-hint">
            We have received your request. Our team is preparing your quote — it will appear on the
            Quote step.
          </p>
        ) : null}
        {closed ? (
          <p className="capp-hint">
            {requestNextStep(status)}. You can open the quote step to see the details.
          </p>
        ) : null}
      </div>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {!closed ? (
        <button
          type="button"
          className="capp-btn-primary"
          onClick={() => onScreenChange(currentStep.key)}
        >
          Continue: {currentStep.title}
        </button>
      ) : null}
      <section className="capp-card capp-form" aria-label="Request steps">
        <h2 className="capp-h2">Your journey, step by step</h2>
        <ol className="capp-step-list">
          {steps.map((st, i) => (
            <li key={st.key}>
              <button
                type="button"
                className={`capp-step-row capp-step-${st.state}`}
                disabled={st.state === "locked"}
                aria-current={st.state === "now" ? "step" : undefined}
                onClick={() => onScreenChange(st.key)}
              >
                <span className="capp-step-dot" aria-hidden="true">
                  {st.state === "done" ? (
                    <Check size={15} />
                  ) : st.state === "locked" ? (
                    <Lock size={14} />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="capp-step-main">
                  <strong>{st.title}</strong>
                  <small>{st.note}</small>
                </span>
                {st.state === "done" ? (
                  <span className="capp-chip capp-chip-green">Done</span>
                ) : st.state === "now" ? (
                  <span className="capp-chip capp-chip-gold">Now</span>
                ) : (
                  <span className="capp-chip capp-chip-gold">Locked</span>
                )}
                {st.state !== "locked" ? <ChevronRight size={18} aria-hidden="true" /> : null}
              </button>
            </li>
          ))}
        </ol>
      </section>
      <SupportChat request={request} initialCategory={helpCategory} />
    </div>
  );
}

/* ---------------- Shell ------------------------------------------------- */
export function CustomerApp({ onBack }: { onBack?: () => void } = {}) {
  const settings = useAppSettings();
  const [user, setUser] = useState<User | null>(null);
  const [demandService, setDemandService] = useState<ServiceType>("umrah");
  const [authLoading, setAuthLoading] = useState(true);
  const [accountType, setAccountType] = useState<string | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [requests, setRequests] = useState<CustomerRequest[]>([]);
  const [selected, setSelected] = useState<CustomerRequest | null>(null);
  const [detailScreen, setDetailScreen] = useState<DetailScreen>("overview");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showHow, setShowHow] = useState(false);
  const [servicePage, setServicePage] = useState<ServiceType | null>(null);
  // Email-link arrivals: recovery links land here with type=recovery
  // in the hash (Supabase creates a recovery session and fires
  // PASSWORD_RECOVERY); expired/used links land with error params.
  const [recoveryMode, setRecoveryMode] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.location.hash.includes("type=recovery") ||
        new URLSearchParams(window.location.search).get("type") === "recovery"),
  );
  const [linkError] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const search = new URLSearchParams(window.location.search);
    const desc = hash.get("error_description") || search.get("error_description");
    const code = hash.get("error_code") || search.get("error_code") || hash.get("error");
    if (!desc && !code) return null;
    return "That email link has expired or was already used. Please sign in, or request a new link below.";
  });

  const loadAccount = useCallback(async (u: User) => {
    try {
      const type = await fetchAccountType(u.id).catch(() => null);
      setAccountType(type);
      if (type && type !== "customer") {
        setProfile(null);
        return;
      }
      let p = await fetchMyCustomerProfile(u.id).catch(() => null);
      const meta = u.user_metadata as Record<string, string> | undefined;
      if (!p && meta?.account_type === "customer") {
        p = await ensureCustomerProfile(
          meta.full_name || "Customer",
          meta.whatsapp,
          meta.city,
        ).catch(() => null);
      }
      setProfile(p);
      if (p) setRequests(await fetchMyRequests().catch(() => []));
    } catch (e) {
      setError(friendlyCustomerError(e, "Your account could not be loaded."));
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const u = data.session?.user ?? null;
      setUser(u);
      setAuthLoading(false);
      if (u) void loadAccount(u);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      const u = session?.user ?? null;
      setUser(u);
      setAuthLoading(false);
      if (u)
        setTimeout(() => {
          if (mounted) void loadAccount(u);
        }, 0);
      else {
        setProfile(null);
        setAccountType(null);
        setRequests([]);
        setSelected(null);
      }
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadAccount]);

  const refreshRequests = useCallback(async () => {
    const rows = await fetchMyRequests().catch(() => []);
    setRequests(rows);
    setSelected((prev) => (prev ? (rows.find((r) => r.id === prev.id) ?? prev) : prev));
  }, []);

  const isPartner = !!user && !!accountType && accountType !== "customer";
  const signedInCustomer = !!user && !isPartner && !!profile;
  // No bottom navigation before sign-in (or in partner/recovery states).
  const showBottomNav = signedInCustomer && !recoveryMode;

  // Phone Back returns to the previous customer screen (tab, request
  // detail, guide) instead of closing the app.
  const requestsRef = useRef(requests);
  requestsRef.current = requests;
  const historyValue = showGuide
    ? "home:guide"
    : showHow
      ? "home:how"
      : servicePage
        ? `home:service-${servicePage}`
      : selected
        ? `requests:${selected.id}:${detailScreen}`
        : tab;
  useHistoryScreen("customer", historyValue, (value) => {
    const [nextTab, detail, step] = value.split(":");
    setShowGuide(value === "home:guide");
    setShowHow(value === "home:how");
    setServicePage(
      detail?.startsWith("service-") ? (detail.slice(8) as ServiceType) : null,
    );
    if (["home", "new", "requests", "alerts", "how", "profile"].includes(nextTab)) {
      setTab(nextTab as Tab);
    }
    setSelected(
      detail && nextTab === "requests"
        ? (requestsRef.current.find((r) => r.id === detail) ?? null)
        : null,
    );
    setDetailScreen(
      step && DETAIL_SCREENS.includes(step as DetailScreen) ? (step as DetailScreen) : "overview",
    );
  });

  function go(next: Tab) {
    setTab(next);
    setSelected(null);
    setDetailScreen("overview");
    setNotice(null);
    setShowGuide(false);
    setShowHow(false);
    setServicePage(null);
  }

  function openRequest(r: CustomerRequest) {
    setTab("requests");
    setSelected(r);
    setDetailScreen("overview");
    setShowGuide(false);
    setShowHow(false);
  }

  return (
    <div className="capp-shell">
      {/* Mockup V8 top bar: small original logo left, bell right,
          white background. No photo hero, no greeting heading. */}
      <header className="capp-topbar">
        <div className="capp-topbar-inner">
          {onBack && !authLoading && !user && !recoveryMode ? (
            <button type="button" className="capp-topbar-back" onClick={onBack} aria-label="Back">
              ←
            </button>
          ) : null}
          <img src="/logo.png" alt="Al-Bahr Horizon Travels" className="capp-logo" />
          {signedInCustomer ? (
            <button type="button" className="capp-bell" aria-label="Alerts" onClick={() => go("alerts")}>
              🔔
            </button>
          ) : (
            <span className="capp-bell-spacer" aria-hidden="true" />
          )}
        </div>
      </header>

      <main className={`capp-main${showBottomNav ? "" : " capp-main-nonnav"}`}>
        {error ? <Alert kind="error">{error}</Alert> : null}
        {notice ? <Alert kind="success">{notice}</Alert> : null}

        {authLoading ? <p className="capp-muted capp-center">Loading…</p> : null}

        {!authLoading && isPartner ? (
          <div className="capp-card capp-form">
            <h2>This is a partner account</h2>
            <p className="capp-muted">
              This email belongs to a B2B partner or admin account, so it cannot be used in the
              customer app. Please use a different email here, or go back and choose “I am a B2B
              Agent”.
            </p>
            {onBack ? (
              <button className="capp-btn-primary capp-btn-link" onClick={onBack}>
                ← Back — choose “I am a B2B Agent”
              </button>
            ) : (
              <a className="capp-btn-primary capp-btn-link" href="/b2b">
                Go to Partner Portal
              </a>
            )}
            <button className="capp-btn-ghost" onClick={() => void supabase.auth.signOut()}>
              Sign out
            </button>
          </div>
        ) : null}

        {!authLoading && recoveryMode && user ? (
          <AuthPanel
            startAt="set-password"
            onDone={() => {
              clearRecoveryPending();
              setRecoveryMode(false);
              setNotice("Your password has been changed.");
              void loadAccount(user);
            }}
          />
        ) : null}

        {!authLoading && recoveryMode && !user ? (
          <div className="capp-card capp-form">
            <h2>This password reset link has expired</h2>
            <p className="capp-muted">
              Reset links work once and for a short time. Sign in below and tap “Forgot password?”
              to get a fresh link.
            </p>
            <button
              className="capp-btn-primary"
              onClick={() => {
                window.history.replaceState(window.history.state, "", window.location.pathname);
                setRecoveryMode(false);
              }}
            >
              Go to sign in
            </button>
          </div>
        ) : null}

        {!authLoading && !recoveryMode && !isPartner && !user ? (
          <AuthPanel
            initialError={linkError}
            onDone={() => {
              if (user) void loadAccount(user);
            }}
          />
        ) : null}

        {!authLoading && !recoveryMode && !isPartner && user && tab === "home" && showGuide ? (
          <div className="capp-form capp-scrollpane">
            <button className="capp-back" onClick={() => setShowGuide(false)}>← Back</button>
            <UmrahGuide />
          </div>
        ) : null}
        {!authLoading && !recoveryMode && !isPartner && user && tab === "home" && showHow ? (
          <div className="capp-form">
            <button className="capp-back" onClick={() => setShowHow(false)}>← Back</button>
            <section className="capp-card">
              <h2 className="capp-h2">How it works</h2>
              <ol className="capp-how">
                <li><strong>Send your request</strong> — no documents, no payment.</li>
                <li><strong>Receive a clear quote</strong> — every charge written, hotel distance included.</li>
                <li><strong>Accept, then documents</strong> — only after you accept do we ask for documents.</li>
                <li><strong>Advance, visa, balance</strong> — advance is {formatPKR(settings.advancePerPersonPkr)} per traveller; balance after your visa is shown.</li>
              </ol>
            </section>
          </div>
        ) : null}
        {!authLoading && !recoveryMode && !isPartner && user && tab === "home" && servicePage ? (
          <div className="capp-form">
            <button className="capp-back" onClick={() => setServicePage(null)}>← Back</button>
            {(() => {
              const svc = SERVICES.find((x) => x.value === servicePage);
              if (!svc) return null;
              return (
                <section className="capp-card capp-form">
                  <span className="capp-eyebrow">SERVICE</span>
                  <h2 className="capp-h2">{svc.label}</h2>
                  <p className="capp-note">{svc.hint}</p>
                  <p className="capp-muted">{SERVICE_FRONT[svc.value]}</p>
                  <ol className="capp-how">
                    <li><strong>Send your request</strong> — no documents and no payment at this stage.</li>
                    <li><strong>Receive a clear quote</strong> — total, advance and balance in this app.</li>
                    <li><strong>Accept, then documents</strong> — upload only after you accept the quote.</li>
                    <li><strong>Advance after verification</strong> — pay only when our team verifies your documents.</li>
                  </ol>
                  <p className="capp-hint">
                    <ShieldCheck size={14} /> Everything stays inside this app — quote, documents,
                    payments and updates. Never pay a personal number.
                  </p>
                  <button
                    className="capp-btn-primary"
                    onClick={() => {
                      setDemandService(svc.value);
                      setServicePage(null);
                      go(signedInCustomer ? "new" : "profile");
                    }}
                  >
                    {svc.nextStep}
                  </button>
                </section>
              );
            })()}
          </div>
        ) : null}
        {!authLoading && !recoveryMode && !isPartner && user && tab === "home" && !showGuide && !showHow && !servicePage ? (
          <div className="capp-form">
            <Steps current={0} />
            <button
              className="capp-btn-primary"
              onClick={() => go(signedInCustomer ? "new" : "profile")}
            >
              {signedInCustomer ? "Start a New Request" : "Create Account & Start"}
            </button>
            {/* Home services: the 7 mockup services as list rows,
                Umrah first and highlighted. "Other" stays in the
                New Request form picker only. */}
            <section className="capp-card capp-form" aria-label="Our services">
              <h2 className="capp-h2">Home — All Services</h2>
              <p className="capp-muted"><strong>No service is hidden inside another.</strong> Every service name, purpose and next step is clearly shown here.</p>
              <div className="capp-service-rows">
                {SERVICES.filter((svc) => svc.value !== "other").map((svc) => {
                  const Icon = SERVICE_ICONS[svc.value];
                  return (
                    <button
                      key={svc.value}
                      type="button"
                      className={`capp-service-row${svc.value === "umrah" ? " capp-service-row-featured" : ""}`}
                      onClick={() => setServicePage(svc.value)}
                    >
                      <span className="capp-service-row-icon" aria-hidden="true">
                        <Icon size={22} />
                      </span>
                      <span className="capp-service-row-copy">
                        <strong>{svc.label}</strong>
                        <small>{svc.hint}</small>
                      </span>
                      <ChevronRight size={20} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </section>
            <div className="capp-grid2">
              <button className="capp-btn-outline" onClick={() => setShowGuide(true)}>Umrah Guide</button>
              <button className="capp-btn-outline" onClick={() => setShowHow(true)}>How It Works</button>
            </div>
            {signedInCustomer && requests.length ? (
              <section className="capp-card">
                <div className="capp-row-between">
                  <h2 className="capp-h2">Latest request</h2>
                  <button className="capp-text-btn" onClick={() => go("requests")}>
                    See all
                  </button>
                </div>
                <button className="capp-request-row" onClick={() => openRequest(requests[0])}>
                  <span>
                    <strong>{requests[0].reference}</strong>
                    <small>
                      {SERVICES.find((s) => s.value === requests[0].service_type)?.label}
                    </small>
                  </span>
                  <span className="capp-request-side">
                    <StatusChip status={requests[0].status} />
                    <ChevronRight size={18} aria-hidden="true" />
                  </span>
                </button>
              </section>
            ) : null}
          </div>
        ) : null}

        {!authLoading && !recoveryMode && !isPartner && user && tab === "new" ? (
          signedInCustomer ? (
            <DemandForm
              key={demandService}
              initialService={demandService}
              settings={settings}
              onSubmitted={(r) => {
                setNotice(
                  `Request received. Your reference is ${r.reference}. Our team will send your quote here.`,
                );
                void refreshRequests();
                openRequest(r);
              }}
            />
          ) : (
            <AuthPanel
              onDone={() => {
                if (user) void loadAccount(user);
              }}
            />
          )
        ) : null}

        {!authLoading && !recoveryMode && !isPartner && user && tab === "requests" ? (
          !signedInCustomer ? (
            <AuthPanel
              onDone={() => {
                if (user) void loadAccount(user);
              }}
            />
          ) : selected ? (
            <RequestDetail
              key={selected.id}
              request={selected}
              userId={user?.id ?? ""}
              settings={settings}
              screen={detailScreen}
              onScreenChange={setDetailScreen}
              onBack={() => {
                setSelected(null);
                setDetailScreen("overview");
              }}
              onChanged={() => void refreshRequests()}
            />
          ) : (
            <div className="capp-form">
              <h2 className="capp-h2">My Requests</h2>
              <p className="capp-muted">
                Tap a request to see its journey — quote, documents, advance, visa, balance and
                documents, one step at a time.
              </p>
              {requests.length === 0 ? (
                <div className="capp-card capp-center">
                  <p className="capp-muted">
                    No requests yet. Your first quote is one request away.
                  </p>
                  <button className="capp-btn-primary" onClick={() => go("new")}>
                    Start a Request
                  </button>
                </div>
              ) : (
                requests.map((r) => (
                  <button
                    key={r.id}
                    className="capp-card capp-request-row"
                    onClick={() => openRequest(r)}
                  >
                    <span>
                      <strong>{r.reference}</strong>
                      <small>
                        {SERVICES.find((s) => s.value === r.service_type)?.label}
                        {r.destination ? ` · ${r.destination}` : ""} · {r.travellers_count}{" "}
                        traveller{r.travellers_count > 1 ? "s" : ""}
                        {r.travel_date ? ` · Travel ${r.travel_date}` : ""}
                      </small>
                      <small className="capp-request-next">{requestNextStep(r.status)}</small>
                    </span>
                    <span className="capp-request-side">
                      <StatusChip status={r.status} />
                      <ChevronRight size={18} aria-hidden="true" />
                    </span>
                  </button>
                ))
              )}
              <button className="capp-btn-outline" onClick={() => void refreshRequests()}>
                Refresh
              </button>
            </div>
          )
        ) : null}

        {!authLoading && !recoveryMode && !isPartner && user && tab === "alerts" ? (
          signedInCustomer ? (
            <AlertsScreen
              requests={requests}
              onOpenRequest={(r) => {
                setTab("requests");
                setSelected(r);
              }}
            />
          ) : (
            <AuthPanel
              onDone={() => {
                if (user) void loadAccount(user);
              }}
            />
          )
        ) : null}

        {!authLoading && !recoveryMode && !isPartner && user && tab === "how" ? (
          <div className="capp-form">
            <button className="capp-back" onClick={() => go("home")}>
              <ChevronLeft size={18} /> Home
            </button>
            <div>
              <span className="capp-eyebrow">How It Works</span>
              <h2 className="capp-h2">From request to return — inside this app</h2>
              <p className="capp-note">
                No documents and no payment to start. Every step, price and document stays here —
                nothing is sent to WhatsApp.
              </p>
            </div>
            <section className="capp-card capp-form">
              <ol className="capp-how">
                <li>
                  <strong>Send your request</strong> — just your plan: service, month, days and
                  travellers. No passport or CNIC at this stage.
                </li>
                <li>
                  <strong>Receive a clear quote</strong> — every item priced separately, hotel
                  distance included, advance and balance clear from the first day.
                </li>
                <li>
                  <strong>Accept, then upload documents</strong> — each document has its own
                  status: pending, uploaded, verified, or rejected with a reason.
                </li>
                <li>
                  <strong>Pay the advance</strong> — {formatPKR(settings.advancePerPersonPkr)} per
                  traveller to the company account shown in the app, with your payment reference.
                  Never pay a personal number.
                </li>
                <li>
                  <strong>Visa, then balance</strong> — a masked eVisa preview first; after the
                  balance, the full visa PDF and all travel documents unlock.
                </li>
                <li>
                  <strong>Reminders and packing</strong> — alerts 7, 3 and 1 day before, plus a
                  packing checklist you tick off.
                </li>
                <li>
                  <strong>Flight Day Mode</strong> — opens on your flight day: countdown, airport
                  steps, driver, hotel and help, until you return home.
                </li>
                <li>
                  <strong>Umrah Guide</strong> — Ihram to Halq, duas with meaning, and Tawaf and
                  Sa'i counters, free inside the app.
                </li>
              </ol>
              <button
                className="capp-btn-primary"
                onClick={() => go(signedInCustomer ? "new" : "profile")}
              >
                {signedInCustomer ? "Start a New Request" : "Create Account & Start"}
              </button>
              <button className="capp-btn-outline" onClick={() => go("alerts")}>
                See My Alerts
              </button>
            </section>
          </div>
        ) : null}

        {!authLoading && !recoveryMode && !isPartner && user && tab === "profile" ? (
          signedInCustomer && profile ? (
            <div className="capp-form">
              <section className="capp-card capp-form" aria-label="My profile">
                <span className="capp-eyebrow">Profile</span>
                <div className="capp-profile-head">
                  <span className="capp-profile-avatar" aria-hidden="true">
                    {profile.full_name
                      .split(" ")
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase())
                      .join("") || "A"}
                  </span>
                  <span>
                    <h2>{profile.full_name}</h2>
                    <p className="capp-note">{profile.email ?? user?.email}</p>
                  </span>
                </div>
                <div className="capp-line">
                  <span>Account</span>
                  <strong>Customer</strong>
                </div>
                {profile.whatsapp ? (
                  <div className="capp-line">
                    <span>WhatsApp</span>
                    <strong>{profile.whatsapp}</strong>
                  </div>
                ) : null}
                {profile.city ? (
                  <div className="capp-line">
                    <span>City</span>
                    <strong>{profile.city}</strong>
                  </div>
                ) : null}
                <div className="capp-line">
                  <span>My requests</span>
                  <strong>{requests.length}</strong>
                </div>
              </section>
              <section className="capp-card capp-form" aria-label="Profile shortcuts">
                <button className="capp-btn-outline" onClick={() => go("requests")}>
                  My Requests
                </button>
                <button className="capp-btn-outline" onClick={() => go("alerts")}>
                  <Bell size={16} /> Alerts &amp; Reminders
                </button>
                <button
                  className="capp-btn-outline"
                  onClick={() => {
                    go("home");
                    setShowGuide(true);
                  }}
                >
                  <MoonStar size={16} /> Umrah Guide
                </button>
                <button className="capp-btn-outline" onClick={() => go("how")}>
                  How It Works
                </button>
                <button className="capp-btn-ghost" onClick={() => void supabase.auth.signOut()}>
                  <LogOut size={16} /> Sign out
                </button>
              </section>
            </div>
          ) : user && !profile ? (
            <div className="capp-card capp-form">
              <h2>Finish your profile</h2>
              <p className="capp-muted">
                One tap to create your customer profile for this account.
              </p>
              <button
                className="capp-btn-primary"
                onClick={() => {
                  const meta = user.user_metadata as Record<string, string> | undefined;
                  void ensureCustomerProfile(
                    meta?.full_name || "Customer",
                    meta?.whatsapp,
                    meta?.city,
                  )
                    .then(() => loadAccount(user))
                    .catch((e) =>
                      setError(friendlyCustomerError(e, "Profile could not be created.")),
                    );
                }}
              >
                Create My Customer Profile
              </button>
              <button className="capp-btn-ghost" onClick={() => void supabase.auth.signOut()}>
                Sign out
              </button>
            </div>
          ) : (
            <AuthPanel
              onDone={() => {
                if (user) void loadAccount(user);
              }}
            />
          )
        ) : null}
      </main>

      {showBottomNav ? (
        <nav className="capp-bottombar" aria-label="Customer app">
          {(
            [
              ["home", Home, "Home"],
              ["new", PlusCircle, "New Request"],
              ["requests", ClipboardList, "My Requests"],
              ["alerts", Bell, "Alerts"],
              ["profile", UserRound, "Profile"],
            ] as const
          ).map(([value, Icon, label]) => (
            <button
              key={value}
              className={tab === value ? "active" : ""}
              aria-current={tab === value ? "page" : undefined}
              onClick={() => go(value)}
            >
              <Icon size={22} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
