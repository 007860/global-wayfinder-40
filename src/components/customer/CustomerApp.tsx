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
  Trash2,
  UserPlus,
  ShieldCheck,
  LogOut,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { requestAuthEmail } from "@/lib/auth-email";
import { useHistoryScreen } from "@/lib/app-history";
import destinationsGrid from "@/assets/destinations-grid.jpg";
import travelIstanbul from "@/assets/travel-istanbul.jpg";
import { MAKKAH_HD_IMAGE } from "@/lib/makkah-image";
import {
  customerDb,
  SERVICES,
  SERVICE_FIELDS,
  STATUS_LABEL,
  TIMELINE,
  timelineIndex,
  ACCEPTED_STATUSES,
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
  type CustomerProfile,
  type CustomerRequest,
  type CustomerQuote,
  type QuoteLine,
  type RequestTraveller,
  type Relation,
  type ServiceType,
} from "@/lib/customer";
import { advanceForTravellers, ziyaratTotalSar } from "@/lib/customer-spec";
import { useAppSettings, type AppSettings } from "@/lib/app-settings";
import "./customer-unified.css";
import { DocumentsStep, AdvanceStep } from "@/components/customer/CustomerSteps";
import { TripGuidanceStep, VisaBalanceVaultStep } from "@/components/customer/CustomerTrip";
import { FlightDayMode, RemindersSection } from "@/components/customer/CustomerFlightDay";
import { UmrahGuide } from "@/components/customer/CustomerUmrahGuide";
import { SupportChat } from "@/components/customer/CustomerSupport";
import type { SupportCategory } from "@/lib/customer";

type Tab = "home" | "new" | "requests" | "profile";
const SERVICE_ICONS: Record<ServiceType, typeof Plane> = {
  umrah: MoonStar,
  visit_visa: FileCheck2,
  air_ticket: Plane,
  gamca: Stethoscope,
  jobs_abroad: BriefcaseBusiness,
  study_germany: GraduationCap,
  tour: Map,
  other: Sparkles,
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

/* ---------------- OTP entry (pattern from B2B PR #44, English) -------- */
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
      setError("Please enter the code from your email.");
      return;
    }
    setBusy(true);
    setError(null);
    let { data, error: err } = await supabase.auth.verifyOtp({ email, token: code, type });
    if ((err || !data.user) && type === "signup") {
      // Resend-signup codes are magiclink codes (verify type "email").
      ({ data, error: err } = await supabase.auth.verifyOtp({ email, token: code, type: "email" }));
    }
    if (err || !data.user) {
      setBusy(false);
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
    setCooldown(60);
    setNotice(
      via === "fallback"
        ? `A new email was sent to ${email}. Open it and tap the link inside to continue.`
        : `A new code was sent to ${email}.`,
    );
  }
  return (
    <form className="capp-card capp-form" onSubmit={verify}>
      <h2>Check your email</h2>
      <p className="capp-muted">
        We sent a code to <strong>{email}</strong>. Enter it below to continue.
      </p>
      <label className="capp-field">
        <span>Email code</span>
        <input
          className="capp-input capp-otp"
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          required
          maxLength={8}
          value={code}
          placeholder="------"
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
        />
      </label>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
      <button className="capp-btn-primary" disabled={busy}>
        {busy ? "Verifying…" : "Verify Code"}
      </button>
      <div className="capp-links">
        <button type="button" onClick={resend} disabled={busy || cooldown > 0}>
          {cooldown > 0 ? `Resend code (${cooldown}s)` : "Resend code"}
        </button>
        <button type="button" onClick={onBack} disabled={busy}>
          Back
        </button>
      </div>
      <p className="capp-hint">
        No code yet? Check your spam or junk folder. If the email contains a link instead of a code,
        that link also works.
      </p>
    </form>
  );
}

/* ---------------- Auth (login / register / recovery) ------------------- */
function AuthPanel({
  onDone,
  startAt = "register",
  initialError = null,
}: {
  onDone: () => void;
  startAt?: "register" | "login" | "set-password";
  initialError?: string | null;
}) {
  const [mode, setMode] = useState<
    | "login"
    | "register"
    | "otp-signup"
    | "otp-recovery"
    | "link-signup"
    | "link-recovery"
    | "set-password"
  >(startAt);
  // Phone Back steps back through auth screens (register → code →
  // set password) instead of closing the app.
  useHistoryScreen("customer-auth", mode, (value) => setMode(value as typeof mode));
  const [form, setForm] = useState({
    full_name: "",
    whatsapp: "",
    city: "",
    email: "",
    password: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));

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
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: err } = await supabase.auth.signInWithPassword({
      email: form.email.trim(),
      password: form.password,
    });
    setBusy(false);
    if (err) {
      if (/email not confirmed/i.test(err.message)) {
        const via = await requestAuthEmail({
          action: "resend-signup",
          email: form.email.trim(),
        });
        const { error: rErr } =
          via === "fallback"
            ? await supabase.auth.resend({
                type: "signup",
                email: form.email.trim(),
                options: { emailRedirectTo: `${window.location.origin}/app` },
              })
            : { error: via === "rate_limited" ? new Error("rate_limited") : null };
        if (!rErr) {
          setMode(via === "fallback" ? "link-signup" : "otp-signup");
          return;
        }
      }
      setError(friendlyCustomerError(err, "Sign-in failed. Please check your email and password."));
    } else {
      clearPassword();
    }
  }

  async function register(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    if (form.password.length < 8) {
      setBusy(false);
      setError("Please choose a password of at least 8 characters.");
      return;
    }
    const metadata = {
      account_type: "customer",
      full_name: form.full_name.trim(),
      whatsapp: form.whatsapp.trim(),
      city: form.city.trim(),
    };
    const via = await requestAuthEmail({
      action: "signup",
      email: form.email.trim(),
      password: form.password,
      data: metadata,
    });
    if (via === "resend") {
      clearPassword();
      setBusy(false);
      setMode("otp-signup");
      return;
    }
    if (via === "generic") {
      // Anti-enumeration answer: either a code was sent for a new
      // account, or this email already has an account. Stay on the
      // code screen (never drop into sign-in with the just-typed
      // password still filled, which read as "incorrect password").
      clearPassword();
      setBusy(false);
      setNotice(
        "If this email is new, a verification code has been sent to it — enter the code below. If you already have an account with this email, go back to sign in and use your existing password, or tap Forgot password.",
      );
      setMode("otp-signup");
      return;
    }
    if (via === "rate_limited") {
      setBusy(false);
      setError("Too many attempts. Please wait a minute and try again.");
      return;
    }
    const { data, error: err } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: { data: metadata, emailRedirectTo: `${window.location.origin}/app` },
    });
    if (err) {
      setBusy(false);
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
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      clearPassword();
      setBusy(false);
      setNotice(
        "This email is already registered. Please sign in, or use “Forgot password?” on the sign-in screen.",
      );
      setMode("login");
      return;
    }
    setBusy(false);
    // Fallback email contains a verification LINK, not a code —
    // show the link screen so the customer is not left waiting
    // for a code that will never arrive.
    setMode("link-signup");
  }

  async function forgot() {
    if (!form.email.trim()) {
      setError("Please enter your email above first, then tap “Forgot password?”.");
      return;
    }
    setBusy(true);
    setError(null);
    const via = await requestAuthEmail({ action: "recovery", email: form.email.trim() });
    if (via === "rate_limited") {
      setBusy(false);
      setError("Too many codes requested. Please wait a minute and try again.");
      return;
    }
    const { error: err } =
      via === "fallback"
        ? await supabase.auth.resetPasswordForEmail(form.email.trim(), {
            redirectTo: `${window.location.origin}/app`,
          })
        : { error: null };
    setBusy(false);
    if (err)
      setError(friendlyCustomerError(err, "We could not send the reset email. Please try again."));
    else setMode(via === "fallback" ? "link-recovery" : "otp-recovery");
  }

  async function setPassword(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) {
      setBusy(false);
      setError("Your reset session has expired. Please request a new code and try again.");
      return;
    }
    const { error: err } = await supabase.auth.updateUser({ password: form.password });
    setBusy(false);
    if (err)
      setError(friendlyCustomerError(err, "Password could not be changed. Please try again."));
    else {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      setNotice("Your password has been changed.");
      onDone();
    }
  }

  if (mode === "link-signup" || mode === "link-recovery") {
    const recovery = mode === "link-recovery";
    return (
      <div className="capp-card capp-form">
        <h2>Check your email</h2>
        <p className="capp-muted">
          We sent an email to <strong>{form.email.trim()}</strong>. Open it and tap the{" "}
          {recovery ? "password reset" : "verification"} link inside to{" "}
          {recovery ? "set a new password" : "finish creating your account"}. The link works once
          and expires after a short time.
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
              else setNotice(`A new link was sent to ${form.email.trim()}.`);
            })();
          }}
        >
          {busy ? "Sending…" : "Resend email link"}
        </button>
        <div className="capp-links">
          <button type="button" onClick={() => setMode("login")} disabled={busy}>
            Back to sign in
          </button>
        </div>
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
        onBack={() => {
          clearPassword();
          setNotice(null);
          setMode("login");
        }}
      />
    );
  if (mode === "otp-recovery")
    return (
      <OtpForm
        email={form.email.trim()}
        type="recovery"
        onVerified={() => { clearPassword(); setMode("set-password"); }}
        onBack={() => setMode("login")}
      />
    );
  if (mode === "set-password")
    return (
      <form className="capp-card capp-form" onSubmit={setPassword}>
        <h2>Set a new password</h2>
        <label className="capp-field">
          <span>New password</span>
          <input
            className="capp-input"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={form.password}
            onChange={set("password")}
            placeholder="At least 8 characters"
          />
        </label>
        {error ? <Alert kind="error">{error}</Alert> : null}
        <button className="capp-btn-primary" disabled={busy}>
          {busy ? "Saving…" : "Save New Password"}
        </button>
      </form>
    );

  const isRegister = mode === "register";
  return (
    <form className="capp-card capp-form" onSubmit={isRegister ? register : login}>
      <h2>{isRegister ? "Create your account" : "Welcome back"}</h2>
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
              required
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
                required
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
          required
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
          required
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
          <button type="button" onClick={forgot} disabled={busy}>
            Forgot password?
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => {
            clearPassword();
            setNotice(null);
            setMode(isRegister ? "login" : "register");
            setError(null);
          }}
        >
          {isRegister ? "Already have an account? Sign in" : "New here? Create account"}
        </button>
      </div>
      <p className="capp-hint">
        <ShieldCheck size={14} /> Email verification keeps your requests private. We never ask for
        your password on WhatsApp or by phone.
      </p>
    </form>
  );
}

/* ---------------- Demand form (no documents) --------------------------- */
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

  async function submit(e: FormEvent) {
    e.preventDefault();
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
    const ziyaratOn = service === "umrah" && addZiyarat;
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
    <form className="capp-form" onSubmit={submit}>
      <Steps current={step - 1} />
      {step === 1 ? (<>
      <h2 className="capp-h2">What do you need?</h2>
      <div className="capp-service-grid" role="radiogroup" aria-label="Service">
        {SERVICES.map((svc) => (
          <ServiceCard
            key={svc.value}
            service={svc}
            compact
            selected={service === svc.value}
            onClick={() => setService(svc.value)}
          />
        ))}
      </div>
      {service === "umrah" ? (
        <div className="capp-ziyarat">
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
                Optional guided Ziyarat in Makkah and Madinah. Air ticket is included in the Umrah
                package. The Ziyarat amount is added to your quote total in SAR and is payable with
                the balance, not the advance.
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
      ) : null}
      <button type="button" className="capp-btn-primary" onClick={() => setStep(2)}>Continue</button>
      </>) : null}
      {step === 2 ? (<>
      <h2 className="capp-h2">Your trip details</h2>
      <div className="capp-card capp-form">
        <label className="capp-field">
          <span>{SERVICE_FIELDS[service].destinationLabel}</span>
          <input
            className="capp-input"
            maxLength={200}
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder={SERVICE_FIELDS[service].destinationPlaceholder}
          />
        </label>
        {SERVICE_FIELDS[service].fields.map((f) => (
          <label className="capp-field" key={f.key}>
            <span>{f.label}</span>
            <input
              className="capp-input"
              maxLength={200}
              value={details[f.key] ?? ""}
              onChange={(e) => setDetails((p) => ({ ...p, [f.key]: e.target.value }))}
              placeholder={f.placeholder}
            />
          </label>
        ))}
        <div className="capp-grid2">
          <label className="capp-field">
            <span>Travel date</span>
            <input
              className="capp-input"
              type="date"
              value={travelDate}
              onChange={(e) => setTravelDate(e.target.value)}
            />
          </label>
          <label className="capp-field">
            <span>Return date</span>
            <input
              className="capp-input"
              type="date"
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
            />
          </label>
        </div>
        <label className="capp-field">
          <span>Your budget (Rs, optional)</span>
          <input
            className="capp-input"
            type="number"
            min={0}
            inputMode="numeric"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            placeholder="e.g. 350000"
          />
        </label>
        <label className="capp-field">
          <span>Notes for our team</span>
          <textarea
            className="capp-input"
            rows={3}
            maxLength={2000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Hotel distance, room sharing, anything important…"
          />
        </label>
      </div>

      <div className="capp-grid2">
        <button type="button" className="capp-btn-outline" onClick={() => setStep(1)}>Back</button>
        <button type="button" className="capp-btn-primary" onClick={() => setStep(3)}>Continue</button>
      </div>
      </>) : null}
      {step === 3 ? (<>
      <h2 className="capp-h2">Who is travelling?</h2>
      <p className="capp-muted">
        Names and relation only. <strong>No documents are needed now</strong> — we ask for documents
        only after you accept our quote.
      </p>
      {travellers.map((t, i) => (
        <div className="capp-card capp-traveller" key={i}>
          <label className="capp-field">
            <span>Traveller {i + 1} full name</span>
            <input
              className="capp-input"
              required
              maxLength={200}
              value={t.full_name}
              onChange={(e) =>
                setTravellers((p) =>
                  p.map((x, j) => (j === i ? { ...x, full_name: e.target.value } : x)),
                )
              }
              placeholder="Full name"
            />
          </label>
          <label className="capp-field">
            <span>Relation</span>
            <select
              className="capp-input"
              value={t.relation}
              onChange={(e) =>
                setTravellers((p) =>
                  p.map((x, j) => (j === i ? { ...x, relation: e.target.value as Relation } : x)),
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
          </label>
          {travellers.length > 1 ? (
            <button
              type="button"
              className="capp-remove"
              aria-label={`Remove traveller ${i + 1}`}
              onClick={() => setTravellers((p) => p.filter((_, j) => j !== i))}
            >
              <Trash2 size={16} /> Remove
            </button>
          ) : null}
        </div>
      ))}
      {travellers.length < 50 ? (
        <button
          type="button"
          className="capp-btn-outline"
          onClick={() => setTravellers((p) => [...p, { full_name: "", relation: "other" }])}
        >
          <UserPlus size={18} /> Add Family Member
        </button>
      ) : null}
      <p className="capp-hint">
        Advance after quote acceptance is{" "}
        {formatPKR(advanceForTravellers(travellers.length, settings.advancePerPersonPkr))} (
        {formatPKR(settings.advancePerPersonPkr)} per traveller). No payment is taken in this step.
      </p>
      {error ? <Alert kind="error">{error}</Alert> : null}
      <div className="capp-grid2">
        <button type="button" className="capp-btn-outline" onClick={() => setStep(2)}>Back</button>
        <button className="capp-btn-primary" disabled={busy}>
          {busy ? "Sending…" : "Send Request"}
        </button>
      </div>
      </>) : null}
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
}: {
  request: CustomerRequest;
  quote: CustomerQuote;
  lines: QuoteLine[];
  settings: AppSettings;
  onChanged: () => void;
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

        <div className="capp-terms">
          <strong>Refund terms — only where Al-Bahr is at fault</strong>
          <p>{settings.refundPolicyText}</p>
        </div>

        {quote.status === "accepted" ? (
          <Alert kind="success">
            Quote accepted. Next steps are below: upload documents, then pay the advance.
          </Alert>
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
            <fieldset className="capp-consent">
              <legend>Before you accept, please confirm</legend>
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
              {busy ? "Please wait…" : "Accept Quote"}
            </button>
            <button className="capp-btn-ghost" disabled={busy} onClick={decline}>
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
function RequestDetail({
  request,
  userId,
  settings,
  onBack,
  onChanged,
}: {
  request: CustomerRequest;
  userId: string;
  settings: AppSettings;
  onBack: () => void;
  onChanged: () => void;
}) {
  const [travellers, setTravellers] = useState<RequestTraveller[]>([]);
  const [quotes, setQuotes] = useState<CustomerQuote[]>([]);
  const [lines, setLines] = useState<QuoteLine[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [helpCategory, setHelpCategory] = useState<SupportCategory>("general");
  // Mockup V8: every step is its own screen (quote, documents,
  // advance, visa, trip, support) — never one long page.
  const [section, setSection] = useState<
    "overview" | "quote" | "documents" | "advance" | "visa" | "trip" | "support"
  >("overview");
  useHistoryScreen("customer-request-section", section, (value) =>
    setSection(value as typeof section),
  );
  const load = useCallback(async () => {
    try {
      const d = await fetchRequestDetail(request.id);
      setTravellers(d.travellers);
      setQuotes(d.quotes);
      setLines(d.lines);
    } catch (e) {
      setError(friendlyCustomerError(e, "Details could not be loaded."));
    }
  }, [request.id]);
  useEffect(() => {
    void load();
  }, [load]);
  const latest = quotes.find((q) => q.status !== "superseded") ?? quotes[0];

  return (
    <div className="capp-form capp-scrollpane">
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
        {request.status === "received" ? (
          <p className="capp-hint">
            We have received your request. Our team is preparing your quote — it will appear here.
          </p>
        ) : null}
        {request.status === "under_review" ? (
          <p className="capp-hint">
            Our team is checking hotels and flights for you. Your quote will appear here.
          </p>
        ) : null}
      </div>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {section === "overview" ? (
        <div className="capp-card capp-form">
          <h2 className="capp-h2">Your journey steps</h2>
          {(
            [
              ["quote", "Quote", latest ? "See total, advance and balance" : "Waiting for your quote"],
              ["documents", "Documents", "Upload and check each document"],
              ["advance", "Advance Payment", "Reference, receipt and remaining amount"],
              ["visa", "Visa & Balance", "Masked preview, then full eVisa PDF"],
              ["trip", "Trip & Flight Day", "Reminders, guidance and Umrah guide"],
              ["support", "Support", "Message our team inside the app"],
            ] as const
          ).map(([key, title, sub]) => (
            <button
              key={key}
              type="button"
              className="capp-request-row capp-card"
              onClick={() => setSection(key)}
            >
              <span>
                <strong>{title}</strong>
                <small>{sub}</small>
              </span>
              <ChevronLeft size={18} style={{ transform: "rotate(180deg)" }} />
            </button>
          ))}
        </div>
      ) : (
        <button className="capp-back" onClick={() => setSection("overview")}>
          <ChevronLeft size={18} /> Journey steps
        </button>
      )}
      {section === "quote" && latest ? (
        <QuoteView
          request={request}
          quote={latest}
          settings={settings}
          lines={lines.filter((l) => l.quote_id === latest.id)}
          onChanged={() => {
            void load();
            onChanged();
          }}
        />
      ) : section === "quote" ? (
        <div className="capp-card">
          <h2 className="capp-h2">Quote</h2>
          <p className="capp-hint">Our team is preparing your quote. It will appear on this screen — total, advance and balance, all clear.</p>
        </div>
      ) : null}
      {section !== "overview" && section !== "quote" && section !== "support" &&
      !(ACCEPTED_STATUSES.includes(request.status) && latest?.status === "accepted") ? (
        <div className="capp-card">
          <h2 className="capp-h2">This step comes after your quote</h2>
          <p className="capp-hint">First see and accept your quote. Then documents, advance, visa and trip steps open here, one screen at a time.</p>
          <button type="button" className="capp-btn-primary capp-btn-link" onClick={() => setSection("quote")}>
            See Quote
          </button>
        </div>
      ) : null}
      {ACCEPTED_STATUSES.includes(request.status) && latest?.status === "accepted" ? (
        <>
          {section === "documents" ? (
          <DocumentsStep
            request={request}
            travellers={travellers}
            userId={userId}
            onChanged={onChanged}
          />
          ) : null}
          {section === "advance" ? (
            <AdvanceStep request={request} quote={latest} onChanged={onChanged} />
          ) : null}
          {section === "visa" ? (
          <VisaBalanceVaultStep
            request={request}
            quote={latest}
            travellers={travellers}
            onChanged={onChanged}
          />
          ) : null}
          {section === "trip" ? (
            <>
          <TripGuidanceStep request={request} />
          <RemindersSection request={request} />
          <FlightDayMode
            request={request}
            onHelp={(category) => {
              setHelpCategory(category);
              setSection("support");
            }}
          />
          {request.service_type === "umrah" ? <UmrahGuide /> : null}
            </>
          ) : null}
        </>
      ) : null}
      {section === "support" ? (
        <SupportChat request={request} initialCategory={helpCategory} />
      ) : null}
    </div>
  );
}

/* ---------------- Shell ------------------------------------------------- */
export function CustomerApp() {
  const settings = useAppSettings();
  const [user, setUser] = useState<User | null>(null);
  const [demandService, setDemandService] = useState<ServiceType>("umrah");
  const [authLoading, setAuthLoading] = useState(true);
  const [accountType, setAccountType] = useState<string | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [requests, setRequests] = useState<CustomerRequest[]>([]);
  const [selected, setSelected] = useState<CustomerRequest | null>(null);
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
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const heroStyle = useMemo(
    () => ({
      backgroundImage: `linear-gradient(180deg, rgba(11,37,69,.08), rgba(11,37,69,.82)), url(${MAKKAH_HD_IMAGE})`,
    }),
    [],
  );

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
        ? `requests:${selected.id}`
        : tab;
  useHistoryScreen("customer", historyValue, (value) => {
    const [nextTab, detail] = value.split(":", 2);
    setShowGuide(value === "home:guide");
    setShowHow(value === "home:how");
    setServicePage(
      detail?.startsWith("service-") ? (detail.slice(8) as ServiceType) : null,
    );
    if (["home", "new", "requests", "profile"].includes(nextTab)) {
      setTab(nextTab as Tab);
    }
    setSelected(
      detail && nextTab === "requests"
        ? (requestsRef.current.find((r) => r.id === detail) ?? null)
        : null,
    );
  });

  function go(next: Tab) {
    setTab(next);
    setSelected(null);
    setNotice(null);
    setShowGuide(false);
    setShowHow(false);
    setServicePage(null);
  }

  return (
    <div className="capp-shell">
      <header className="capp-hero" style={heroStyle}>
        <div className="capp-hero-inner">
          <img src="/logo.png" alt="Al-Bahr Horizon Travels" className="capp-logo" />
          <h1>
            {signedInCustomer && profile
              ? `${greeting}, ${profile.full_name.split(" ")[0]}`
              : greeting}
          </h1>
          <p>
            {signedInCustomer
              ? "Your requests, quotes and trip documents — all in one place."
              : "Umrah, visit visas, air tickets and more. Send a request, receive a clear quote, and travel with everything in one place."}
          </p>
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
              customer app. Please use a different email here, or continue to the Partner Portal.
            </p>
            <a className="capp-btn-primary capp-btn-link" href="/b2b">
              Go to Partner Portal
            </a>
            <button className="capp-btn-ghost" onClick={() => void supabase.auth.signOut()}>
              Sign out
            </button>
          </div>
        ) : null}

        {!authLoading && recoveryMode && user ? (
          <AuthPanel
            startAt="set-password"
            onDone={() => {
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
                  <ol className="capp-how">
                    <li><strong>Send your request</strong> — no documents are required at this stage.</li>
                    <li><strong>Receive a clear quote</strong> — total, advance and balance in this app.</li>
                    <li><strong>Documents later</strong> — only after you accept the quote.</li>
                  </ol>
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
            <div className="capp-service-grid">
              {SERVICES.map((svc) => (
                <ServiceCard
                  key={svc.value}
                  service={svc}
                  onClick={() => setServicePage(svc.value)}
                />
              ))}
            </div>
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
                <button
                  className="capp-request-row"
                  onClick={() => {
                    setTab("requests");
                    setSelected(requests[0]);
                  }}
                >
                  <span>
                    <strong>{requests[0].reference}</strong>
                    <small>
                      {SERVICES.find((s) => s.value === requests[0].service_type)?.label}
                    </small>
                  </span>
                  <StatusChip status={requests[0].status} />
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

        {!authLoading && !recoveryMode && !isPartner && user && tab === "requests" ? (
          !signedInCustomer ? (
            <AuthPanel
              onDone={() => {
                if (user) void loadAccount(user);
              }}
            />
          ) : selected ? (
            <RequestDetail
              request={selected}
              userId={user?.id ?? ""}
              settings={settings}
              onBack={() => setSelected(null)}
              onChanged={() => void refreshRequests()}
            />
          ) : (
            <div className="capp-form capp-scrollpane">
              <h2 className="capp-h2">My Requests</h2>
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
                    onClick={() => setSelected(r)}
                  >
                    <span>
                      <strong>{r.reference}</strong>
                      <small>
                        {SERVICES.find((s) => s.value === r.service_type)?.label}
                        {r.destination ? ` · ${r.destination}` : ""} · {r.travellers_count}{" "}
                        traveller{r.travellers_count > 1 ? "s" : ""}
                      </small>
                    </span>
                    <StatusChip status={r.status} />
                  </button>
                ))
              )}
              <button className="capp-btn-outline" onClick={() => void refreshRequests()}>
                Refresh
              </button>
            </div>
          )
        ) : null}

        {!authLoading && !recoveryMode && !isPartner && user && tab === "profile" ? (
          signedInCustomer && profile ? (
            <div className="capp-card capp-form">
              <h2>My Profile</h2>
              <p className="capp-note">
                <strong>{profile.full_name}</strong>
              </p>
              <p className="capp-note">{profile.email ?? user?.email}</p>
              {profile.whatsapp ? <p className="capp-note">WhatsApp: {profile.whatsapp}</p> : null}
              {profile.city ? <p className="capp-note">City: {profile.city}</p> : null}
              <button className="capp-btn-outline" onClick={() => go("requests")}>
                My Requests
              </button>
              <button className="capp-btn-ghost" onClick={() => void supabase.auth.signOut()}>
                <LogOut size={16} /> Sign out
              </button>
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
