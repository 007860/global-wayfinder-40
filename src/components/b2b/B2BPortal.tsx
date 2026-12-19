import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import {
  BadgeCheck,
  Bell,
  Building2,
  ChevronRight,
  CircleUserRound,
  CalendarDays,
  ClipboardList,
  Clock,
  FileCheck2,
  House,
  LogOut,
  MapPin,
  MessageCircle,
  MoonStar,
  Plane,
  ReceiptText,
  ArrowLeft,
  Radio,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Tags,
} from "lucide-react";
import { toast } from "sonner";
import { WORLD_COUNTRIES } from "@/lib/countries";
import { supabase } from "@/integrations/supabase/client";
import { clearRecoveryPending } from "@/lib/recovery-pending";
import { requestAuthEmail } from "@/lib/auth-email";
import { useHistoryScreen } from "@/lib/app-history";
import { BrandLogo } from "@/components/BrandLogo";
import { WhatsAppIcon } from "@/components/SocialIcons";
import { EnableNotifications } from "@/components/b2b/EnableNotifications";
import {
  TurnstileWidget,
  turnstileEnabled,
  verifyTurnstileTokenClient,
  TURNSTILE_REQUIRED_MESSAGE,
  TURNSTILE_FAILED_MESSAGE,
} from "@/components/Turnstile";
import { PartnerVoucher } from "@/components/b2b/PartnerVoucher";
import "./b2b-agent.css";
import {
  PulseFeed,
  fetchActivePulsePosts,
  filterActivePulsePosts,
  usePulseClock,
} from "@/components/b2b/Pulse";
import type { B2BPulsePost } from "@/components/b2b/Pulse";
import {
  notifyB2B,
  onB2BNotificationClick,
  playNotificationBeep,
  signOutB2B,
} from "@/lib/push";
import {
  B2B_AGENT_STATUS_LABELS,
  B2B_OFFICE_ADDRESS,
  B2B_RATE_CATEGORIES,
  B2B_RATE_CATEGORY_LABELS,
  B2B_REQUEST_STATUS_LABELS,
  B2B_SERVICE_LABELS,
  B2B_SERVICE_TYPES,
  B2B_WHATSAPP_DISPLAY,
  B2B_LIST_LIMIT,
  B2B_RATE_SELECT,
  B2B_REQUEST_SELECT_AGENT,
  B2B_WHATSAPP_LINK,
  b2bDb,
  fetchCurrentAgent,
  friendlyB2BError,
  normalizeCnic,
  normalizeWhatsapp,
  readTabParam,
  scrollActiveTabIntoView,
  validateRegistrationFields,
  writeTabParam,
  ensureAgentProfile,
  formatDate,
  formatPrice,
  hasValidB2BQuote,
  isB2BAdmin,
  quoteConfirmWhatsAppLink,
  requestSummaryLines,
} from "@/lib/b2b";
import type {
  B2BAgent,
  B2BRate,
  B2BRateCategory,
  B2BRequest,
  B2BServiceType,
} from "@/lib/b2b";

/* ------------------------------------------------------------------ */
/* Layout fix: styles.css also defines `.b2b-section` for the homepage  */
/* B2B promo band as a 2-column grid (display:grid; 1fr 1fr; gap:70px) */
/* and the later portal rule only sets max-width/padding, so portal    */
/* sections inherited that grid — dashboard children were auto-placed  */
/* into two columns (tab bar left, rates squeezed into the right       */
/* column, vertically centred). Portal sections are plain stacked     */
/* containers; force block layout until styles.css is de-duplicated.   */
/* ------------------------------------------------------------------ */
const PK_CITIES = ["Lahore","Karachi","Islamabad","Rawalpindi","Faisalabad","Multan","Peshawar","Quetta","Sialkot","Gujranwala","Bahawalpur","Sahiwal","Pakpattan","Dera Ghazi Khan","Other city"];
const AIRPORTS = ["Lahore (LHE)","Karachi (KHI)","Islamabad (ISB)","Multan (MUX)","Faisalabad (LYP)","Peshawar (PEW)","Jeddah (JED)","Madinah (MED)","Dubai (DXB)","Sharjah (SHJ)","Doha (DOH)","Istanbul (IST)","London (LHR)","Kuala Lumpur (KUL)","Bangkok (BKK)","Other airport"];
const B2B_SECTION_STYLE = { display: "block" } as const;

/* ------------------------------------------------------------------ */
/* Small shared pieces                                                 */
/* ------------------------------------------------------------------ */

function Field({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="b2b-field">
      <label className="b2b-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="b2b-hint">{hint}</p> : null}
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

/** Status/recovery screens: fixed app shell in the installed app (B3),
 *  normal website wrap otherwise — never website chrome inside the app. */
function PortalScreen({
  appMode = false,
  children,
}: {
  appMode?: boolean;
  children: ReactNode;
}) {
  if (appMode) {
    return (
      <div className="b2b-app-shell">
        <main className="b2b-app-scroll b2b-app-scroll-center">
          <div className="b2b-app-pane-in">{children}</div>
        </main>
      </div>
    );
  }
  return <div className="b2b-wrap">{children}</div>;
}

function WhatsAppButton({ text }: { text: string }) {
  return (
    <a
      className="b2b-btn b2b-btn-whatsapp"
      href={B2B_WHATSAPP_LINK}
      target="_blank"
      rel="noopener noreferrer"
    >
      <MessageCircle size={16} aria-hidden="true" /> {text}
    </a>
  );
}

/* ------------------------------------------------------------------ */
/* Auth forms (logged-out landing)                                     */
/* ------------------------------------------------------------------ */


/* ------------------------------------------------------------------ */
/* Email OTP (16 Dec 2026, owner-approved flow)                        */
/* Registration: signUp -> 6-digit code emailed -> verifyOtp(signup)   */
/* -> pending-approval screen. Password reset: resetPasswordForEmail   */
/* -> code emailed -> verifyOtp(recovery) -> set new password.         */
/* The code only appears in the email once the Supabase email          */
/* templates include {{ .Token }} and custom SMTP is configured;      */
/* until then the same emails carry a link that keeps working          */
/* (confirmation link / RecoveryForm), so merging this code first      */
/* breaks nothing. OTP expiry is the Supabase Email OTP Expiration     */
/* setting (default 1 hour; 10 minutes recommended). Resend is         */
/* cooled down 60s here, matching Supabase's per-user limit.           */
/* ------------------------------------------------------------------ */

const OTP_RESEND_COOLDOWN_SECONDS = 60;

/** Set before a recovery OTP is verified: verifyOtp creates a session,
 *  which would otherwise drop the partner straight into the portal
 *  without setting a new password. B2BPortal sees this flag and shows
 *  RecoveryForm (set-new-password) first. Cleared when done/sign-out. */
const OTP_RECOVERY_FLAG = "b2b-otp-recovery-pending";

function OtpEntryForm({
  email,
  type,
  heading,
  intro,
  onVerified,
  onBack,
}: {
  email: string;
  type: "signup" | "recovery";
  heading: string;
  intro: string;
  onVerified: (user: User) => Promise<void> | void;
  onBack: () => void;
}) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(OTP_RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((n) => n - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  async function handleVerify(event: FormEvent) {
    event.preventDefault();
    const token = code.replace(/\D/g, "");
    if (token.length < 6 || token.length > 8) {
      setError("Enter the code sent to your email.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    if (type === "recovery") {
      try { window.sessionStorage.setItem(OTP_RECOVERY_FLAG, "1"); } catch { /* private mode */ }
    }
    let { data, error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token,
      type,
    });
    if ((verifyError || !data.user) && type === "signup") {
      // Resend-signup codes are magiclink codes (verify type "email").
      ({ data, error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token,
        type: "email",
      }));
    }
    if (verifyError || !data.user) {
      try { window.sessionStorage.removeItem(OTP_RECOVERY_FLAG); } catch { /* ignore */ }
      setBusy(false);
      setError(
        friendlyB2BError(
          verifyError,
          "The code is incorrect or has expired. Request a new code and try again.",
        ),
      );
      return;
    }
    try {
      await onVerified(data.user);
    } catch (err) {
      setBusy(false);
      setError(
        friendlyB2BError(
          err,
          "The code was verified, but your profile could not be saved. Please sign in again or contact us on WhatsApp.",
        ),
      );
      return;
    }
    setBusy(false);
  }

  async function handleResend() {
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
      setError("Too many codes have been requested. Please wait one minute and try again.");
      return;
    }
    const { error: resendError } =
      via === "fallback"
        ? type === "signup"
          ? await supabase.auth.resend({
              type: "signup",
              email,
              options: { emailRedirectTo: `${window.location.origin}/b2b` },
            })
          : await supabase.auth.resetPasswordForEmail(email, {
              redirectTo: `${window.location.origin}/b2b`,
            })
        : { error: null };
    setBusy(false);
    if (resendError) {
      setError(
        friendlyB2BError(resendError, "The code could not be resent. Please try again shortly."),
      );
      return;
    }
    setCooldown(OTP_RESEND_COOLDOWN_SECONDS);
    setNotice(
      via === "fallback"
        ? `A new email has been sent to ${email}. Open it and tap the link inside.`
        : `A new code has been sent to ${email}.`,
    );
  }

  return (
    <form className="b2b-form" onSubmit={handleVerify}>
      <h2 className="b2b-center" style={{ margin: "0 0 4px" }}>{heading}</h2>
      <p className="b2b-hint b2b-center" style={{ marginTop: 0 }}>{intro}</p>
      <Field label="Email code" htmlFor={`b2b-otp-${type}`}>
        <input
          id={`b2b-otp-${type}`}
          className="b2b-input"
          style={{ textAlign: "center", letterSpacing: "0.45em", fontSize: "1.25rem", fontWeight: 700 }}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus
          required
          maxLength={8}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 8))}
          placeholder="------"
        />
      </Field>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
      <button type="submit" className="b2b-btn b2b-btn-gold b2b-btn-block" disabled={busy}>
        {busy ? "Verifying…" : "Verify Code"}
      </button>
      <div className="b2b-form-links">
        <button
          type="button"
          className="b2b-text-link"
          onClick={handleResend}
          disabled={busy || cooldown > 0}
        >
          {cooldown > 0 ? `Resend Code (${cooldown}s)` : "Resend Code"}
        </button>
        <button type="button" className="b2b-text-link" onClick={onBack} disabled={busy}>
          Wapas
        </button>
      </div>
      <p className="b2b-hint b2b-center">
        If the code does not arrive, please also check your spam or junk folder. If the email contains a link, that will work as well.
      </p>
    </form>
  );
}

/** Fallback email contains a LINK, not a code — say so plainly. */
function LinkSentScreen({
  email,
  recovery,
  onBack,
}: {
  email: string;
  recovery: boolean;
  onBack: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  async function resendLink() {
    setBusy(true);
    setError(null);
    setNotice(null);
    const { error: err } = recovery
      ? await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/b2b`,
        })
      : await supabase.auth.resend({
          type: "signup",
          email,
          options: { emailRedirectTo: `${window.location.origin}/b2b` },
        });
    setBusy(false);
    if (err)
      setError(friendlyB2BError(err, "The email could not be resent. Please try again shortly."));
    else setNotice(`A new link has been sent to ${email}.`);
  }
  return (
    <div className="b2b-form">
      <h2 className="b2b-center" style={{ margin: "0 0 4px" }}>Check Your Email</h2>
      <p className="b2b-hint b2b-center" style={{ marginTop: 0 }}>
        We have sent an email to <strong>{email}</strong>. Open it and tap the{" "}
        {recovery ? "password reset" : "verification"} link —{" "}
        {recovery
          ? "you will be able to set a new password."
          : "your account will be created and moved to “Pending Approval”."}{" "}
        The link can be used once and expires shortly.
      </p>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
      <button type="button" className="b2b-btn b2b-btn-gold b2b-btn-block" disabled={busy} onClick={() => void resendLink()}>
        {busy ? "Sending…" : "Resend Email Link"}
      </button>
      <div className="b2b-form-links">
        <button type="button" className="b2b-text-link" onClick={onBack} disabled={busy}>
          Back to Sign In
        </button>
      </div>
      <p className="b2b-hint b2b-center">If the email does not arrive, please also check your spam or junk folder.</p>
    </div>
  );
}

function LoginForm({ onSwitchToRegister }: { onSwitchToRegister: () => void }) {
  // login -> otp (recovery code, or signup code if email unconfirmed).
  // After a recovery code verifies, B2BPortal shows the
  // set-new-password screen (OTP_RECOVERY_FLAG), then the portal.
  const [step, setStep] = useState<
    "login" | "otp-recovery" | "otp-signup" | "link-recovery" | "link-signup"
  >("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);

  // Turnstile gate (no-op until the env keys are set): the token is
  // verified by our server before the direct browser -> Supabase
  // auth call. Tokens are single-use, so reset after every attempt.
  async function passCaptcha(): Promise<boolean> {
    if (!turnstileEnabled) return true;
    if (!turnstileToken) {
      setError(TURNSTILE_REQUIRED_MESSAGE);
      return false;
    }
    const verified = await verifyTurnstileTokenClient(turnstileToken, "b2b-login");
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
      const msg = signInError.message.toLowerCase();
      if (msg.includes("email not confirmed")) {
        // Registered but never verified: send a fresh signup code and
        // go straight to the OTP screen instead of a dead end.
        const via = await requestAuthEmail({
          action: "resend-signup",
          email: email.trim(),
        });
        const { error: resendError } =
          via === "fallback"
            ? await supabase.auth.resend({
                type: "signup",
                email: email.trim(),
                options: { emailRedirectTo: `${window.location.origin}/b2b` },
              })
            : { error: via === "rate_limited" ? new Error("rate_limited") : null };
        if (!resendError) {
          setStep(via === "fallback" ? "link-signup" : "otp-signup");
          return;
        }
      }
      setError(friendlyB2BError(signInError, "Sign-in failed. Please check your email and password and try again."));
    }
    // On success the auth-state listener in B2BPortal swaps the view.
  }

  async function handleForgotPassword() {
    if (!email.trim()) {
      setError("Please enter your email above first, then tap “Forgot Password?”.");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    if (!(await passCaptcha())) {
      setBusy(false);
      return;
    }
    const via = await requestAuthEmail({ action: "recovery", email: email.trim() });
    if (via === "rate_limited") {
      setBusy(false);
      setError("Too many codes have been requested. Please wait one minute and try again.");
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
      // Resend mode: OTP screen. Fallback email has a link instead
      // of a code — show the link screen, do not promise a code.
      setStep(via === "fallback" ? "link-recovery" : "otp-recovery");
    }
  }

  if (step === "link-recovery" || step === "link-signup") {
    return (
      <LinkSentScreen
        email={email.trim()}
        recovery={step === "link-recovery"}
        onBack={() => setStep("login")}
      />
    );
  }
  if (step === "otp-recovery") {
    return (
      <OtpEntryForm
        email={email.trim()}
        type="recovery"
        heading="Password reset code"
        intro={`We have sent a code to ${email.trim()}. Enter the code, then set a new password.`}
        onVerified={() => {
          // Session created; B2BPortal sees OTP_RECOVERY_FLAG and
          // shows the set-new-password screen before the portal.
        }}
        onBack={() => setStep("login")}
      />
    );
  }
  if (step === "otp-signup") {
    return (
      <OtpEntryForm
        email={email.trim()}
        type="signup"
        heading="Verify Your Email"
        intro={`Your email is not verified yet. We have sent a code to ${email.trim()}.`}
        onVerified={async (verifiedUser) => {
          await ensureAgentProfile(verifiedUser, undefined, { allowCreate: true });
        }}
        onBack={() => setStep("login")}
      />
    );
  }

  return (
    <form className="b2b-form" onSubmit={handleSubmit}>
      <Field label="Agency email" htmlFor="b2b-login-email">
        <input
          id="b2b-login-email"
          maxLength={320}
          className="b2b-input"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@youragency.com"
        />
      </Field>
      <Field label="Password" htmlFor="b2b-login-password">
        <input
          id="b2b-login-password"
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
        action="b2b-login"
        onToken={setTurnstileToken}
        resetSignal={turnstileReset}
      />
      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
      <button type="submit" className="b2b-btn b2b-btn-gold b2b-btn-block" disabled={busy}>
        {busy ? "Signing in…" : "Sign In"}
      </button>
      <div className="b2b-form-links">
        <button type="button" className="b2b-text-link" onClick={handleForgotPassword} disabled={busy}>
          Forgot Password?
        </button>
        <button type="button" className="b2b-text-link" onClick={onSwitchToRegister}>
          New partner? Register your agency
        </button>
      </div>
    </form>
  );
}

function RegisterForm({ onSwitchToLogin }: { onSwitchToLogin: () => void }) {
  // form -> otp: after signUp with email confirmation on, the 6-digit
  // code from the inbox is entered here; verifying creates the
  // session and the portal shows "Pending Approval".
  const [step, setStep] = useState<"form" | "otp" | "link">("form");
  const [pendingMetadata, setPendingMetadata] = useState<Record<string, string> | null>(null);
  const [form, setForm] = useState({
    agency_name: "",
    owner_name: "",
    cnic: "",
    ntn: "",
    dts_licence_no: "",
    city: "",
    whatsapp: "",
    email: "",
    password: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);

  function set(key: keyof typeof form) {
    return (e: { target: { value: string } }) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    const metadata = {
      account_type: "agent",
      agency_name: form.agency_name.trim(),
      owner_name: form.owner_name.trim(),
      cnic: normalizeCnic(form.cnic) ?? form.cnic.trim(),
      ntn: form.ntn.trim(),
      dts_licence_no: form.dts_licence_no.trim(),
      city: form.city.trim(),
      whatsapp: normalizeWhatsapp(form.whatsapp) ?? form.whatsapp.trim(),
    };
    // Whitespace-only fields and malformed CNIC/WhatsApp are rejected
    // before any account is created (M13).
    const validationError = validateRegistrationFields(metadata);
    if (validationError) {
      setBusy(false);
      setError(validationError);
      return;
    }
    if (!form.email.trim() || form.password.length < 12) {
      setBusy(false);
      setError("Please enter your email and a password of at least 12 characters.");
      return;
    }
    // Turnstile gate (no-op until the env keys are set), verified
    // server-side before the Supabase sign-up call.
    if (turnstileEnabled) {
      if (!turnstileToken) {
        setBusy(false);
        setError(TURNSTILE_REQUIRED_MESSAGE);
        return;
      }
      const verified = await verifyTurnstileTokenClient(
        turnstileToken,
        "b2b-register",
      );
      setTurnstileReset((n) => n + 1);
      if (!verified) {
        setBusy(false);
        setError(TURNSTILE_FAILED_MESSAGE);
        return;
      }
    }

    const via = await requestAuthEmail({
      action: "signup",
      email: form.email.trim(),
      password: form.password,
      data: metadata,
    });
    if (via === "resend") {
      setForm((p) => ({ ...p, password: "" }));
      setPendingMetadata(metadata);
      setBusy(false);
      setStep("otp");
      return;
    }
    if (via === "generic") {
      setForm((p) => ({ ...p, password: "" }));
      setBusy(false);
      setNotice(
        "If this email can be registered, a code has been sent. If you already have an account, please sign in or reset your password from the sign-in screen.",
      );
      return;
    }
    if (via === "rate_limited") {
      setBusy(false);
      setError("Too many attempts. Please wait one minute and try again.");
      return;
    }
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
      options: {
        data: metadata,
        emailRedirectTo: `${window.location.origin}/b2b`,
      },
    });

    if (signUpError) {
      setBusy(false);
      setError(friendlyB2BError(signUpError, "Registration failed. Please check your details and try again."));
      return;
    }

    if (data.session && data.user) {
      // Email confirmation is off: signed in immediately. Make sure the
      // pending agent profile exists, then the portal shows the
      // "pending approval" screen.
      try {
        await ensureAgentProfile(data.user, metadata, { allowCreate: true });
      } catch (err) {
        setBusy(false);
        setError(
          friendlyB2BError(
            err,
            "Your account was created, but the partner profile could not be saved. Please sign in again or contact us on WhatsApp.",
          ),
        );
        return;
      }
      setBusy(false);
      return;
    }

    // Already-registered email: Supabase returns a user with no
    // identities and sends nothing (anti-enumeration). Point the
    // partner at sign-in / password reset instead of an OTP screen
    // where no code will ever arrive.
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      setBusy(false);
      setNotice(
        "This email is already registered. Please sign in, or tap “Forgot Password?” on the sign-in screen to reset your password.",
      );
      return;
    }

    // No session: email confirmation is on. This is the fallback
    // path — the email contains a verification LINK, not a code.
    // Show the link screen so the partner is not left waiting for
    // a code that will never arrive.
    setPendingMetadata(metadata);
    setBusy(false);
    setStep("link");
  }

  if (step === "link") {
    return (
      <LinkSentScreen email={form.email.trim()} recovery={false} onBack={() => setStep("form")} />
    );
  }
  if (step === "otp") {
    return (
      <OtpEntryForm
        email={form.email.trim()}
        type="signup"
        heading="Verify Your Email"
        intro={`We have sent a code to ${form.email.trim()}. Enter the code — your account will be created and moved to “Pending Approval”, and rates will open after office approval.`}
        onVerified={async (verifiedUser) => {
          await ensureAgentProfile(
            verifiedUser,
            pendingMetadata ?? undefined,
            { allowCreate: true },
          );
        }}
        onBack={() => setStep("form")}
      />
    );
  }

  return (
    <form className="b2b-form" onSubmit={handleSubmit}>
      <div className="b2b-form-grid">
        <Field label="Agency name *" htmlFor="b2b-reg-agency">
          <input
            id="b2b-reg-agency"
          maxLength={200}
            className="b2b-input"
            required
            value={form.agency_name}
            onChange={set("agency_name")}
            placeholder="e.g. Royal Wings Travel & Tours"
          />
        </Field>
        <Field label="Owner name *" htmlFor="b2b-reg-owner">
          <input
            id="b2b-reg-owner"
          maxLength={200}
            className="b2b-input"
            required
            autoComplete="name"
            value={form.owner_name}
            onChange={set("owner_name")}
            placeholder="Full name of owner / proprietor"
          />
        </Field>
        <Field label="CNIC *" htmlFor="b2b-reg-cnic" hint="Owner CNIC, with or without dashes.">
          <input
            id="b2b-reg-cnic"
          maxLength={20}
            className="b2b-input"
            required
            inputMode="numeric"
            value={form.cnic}
            onChange={set("cnic")}
            placeholder="35202-1234567-1"
          />
        </Field>
        <Field label="City *" htmlFor="b2b-reg-city">
          <select id="b2b-reg-city" className="b2b-select" required value={form.city} onChange={set("city")}><option value="">Select city</option>{PK_CITIES.map((o) => <option key={o} value={o}>{o}</option>)}</select>
        </Field>
        <Field label="WhatsApp number *" htmlFor="b2b-reg-whatsapp">
          <input
            id="b2b-reg-whatsapp"
          maxLength={20}
            className="b2b-input"
            required
            type="tel"
            autoComplete="tel"
            value={form.whatsapp}
            onChange={set("whatsapp")}
            placeholder="+92 3XX XXXXXXX"
          />
        </Field>
        <Field label="NTN (optional)" htmlFor="b2b-reg-ntn">
          <input
            id="b2b-reg-ntn"
          maxLength={50}
            className="b2b-input"
            value={form.ntn}
            onChange={set("ntn")}
            placeholder="If registered"
          />
        </Field>
        <Field label="DTS licence no. (optional)" htmlFor="b2b-reg-dts">
          <input
            id="b2b-reg-dts"
          maxLength={50}
            className="b2b-input"
            value={form.dts_licence_no}
            onChange={set("dts_licence_no")}
            placeholder="Department of Tourist Services licence, if any"
          />
        </Field>
        <Field label="Email address *" htmlFor="b2b-reg-email">
          <input
            id="b2b-reg-email"
          maxLength={320}
            className="b2b-input"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={set("email")}
            placeholder="you@youragency.com"
          />
        </Field>
        <Field label="Password *" htmlFor="b2b-reg-password" hint="At least 12 characters.">
          <input
            id="b2b-reg-password"
            className="b2b-input"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            value={form.password}
            onChange={set("password")}
            placeholder="Choose a password"
          />
        </Field>
      </div>
      <TurnstileWidget
        action="b2b-register"
        onToken={setTurnstileToken}
        resetSignal={turnstileReset}
      />
      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
      <button type="submit" className="b2b-btn b2b-btn-gold b2b-btn-block" disabled={busy}>
        {busy ? "Submitting registration…" : "Register as B2B Partner"}
      </button>
      <p className="b2b-hint b2b-center">
        Registration is free. A 6-digit code will be sent to your email — entering it will create your account. Daily rates will open after approval by our Lahore office.
      </p>
      <div className="b2b-form-links">
        <button type="button" className="b2b-text-link" onClick={onSwitchToLogin}>
          Already registered? Sign in
        </button>
      </div>
    </form>
  );
}

/**
 * Set-a-new-password screen for password-recovery links (M5). Supabase
 * signs the user in with a recovery session and fires PASSWORD_RECOVERY;
 * without this form the reset link was a dead end.
 */
function RecoveryForm({
  onDone,
  appMode = false,
}: {
  onDone: () => void;
  appMode?: boolean;
}) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (password.length < 12) {
      setError("Use a password of at least 12 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The two passwords do not match. Please type them again.");
      return;
    }
    setBusy(true);
    setError(null);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(
        friendlyB2BError(
          updateError,
          "Your password could not be changed. The reset link may have expired — request a new one from the sign-in form.",
        ),
      );
      return;
    }
    // Clear the recovery tokens from the URL so a refresh does not
    // re-enter recovery mode.
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setNotice("Password changed successfully. Taking you to your portal…");
    window.setTimeout(onDone, 900);
  }

  return (
    <PortalScreen appMode={appMode}>
      <section className="b2b-status-screen">
        <div className="b2b-logo-plate b2b-logo-plate-sm">
          <BrandLogo />
        </div>
        <h1>Set a new password</h1>
        <p className="b2b-muted">
          You opened a password reset link. Choose a new password for your
          B2B partner account below.
        </p>
        <form className="b2b-form" onSubmit={handleSubmit} style={{ textAlign: "left" }}>
          <Field label="New password *" htmlFor="b2b-recovery-password" hint="At least 12 characters.">
            <input
              id="b2b-recovery-password"
              className="b2b-input"
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="New password"
            />
          </Field>
          <Field label="Confirm new password *" htmlFor="b2b-recovery-confirm">
            <input
              id="b2b-recovery-confirm"
              className="b2b-input"
              type="password"
              autoComplete="new-password"
              required
              minLength={12}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              placeholder="Type it again"
            />
          </Field>
          {error ? <Alert kind="error">{error}</Alert> : null}
          {notice ? <Alert kind="success">{notice}</Alert> : null}
          <button type="submit" className="b2b-btn b2b-btn-gold b2b-btn-block" disabled={busy}>
            {busy ? "Saving…" : "Save new password"}
          </button>
        </form>
      </section>
    </PortalScreen>
  );
}

function Landing({ appMode = false }: { appMode?: boolean }) {
  // Mockup V8 (frame 53): the app opens straight on "B2B Agent Login" —
  // no marketing landing, no bottom bar before sign-in. Sign In is the
  // first tab, Register Agency second. The website keeps sign-in as the
  // default tab too. Rates stay locked until login + approval.
  const [tab, setTab] = useState<"login" | "register">("login");

  // Phone Back: Register tab returns to Sign In instead of closing
  // the app (dashboard tabs carry their own history entries).
  useHistoryScreen("b2b-auth", appMode ? tab : "web", (value) => {
    if (value === "login" || value === "register") setTab(value);
  });

  if (appMode) {
    return (
      <div className="b2b-app-shell">
        <header className="b2b-app-welcome b2b-agent-login-head">
          <button
            type="button"
            className="b2b-app-back b2b-agent-back"
            aria-label="Back"
            onClick={() => {
              if (window.history.length > 1) window.history.back();
              else window.location.assign("/app");
            }}
          >
            <ArrowLeft size={18} aria-hidden="true" /> Back
          </button>
          <div className="b2b-logo-plate">
            <BrandLogo />
          </div>
          <h1 className="b2b-app-welcome-title">B2B Agent Login</h1>
          <p className="b2b-app-welcome-sub">
            For approved travel agencies only. Rates are visible after sign-in.
          </p>
        </header>
        <main className="b2b-app-scroll">
          <div className="b2b-auth-card b2b-app-auth-card">
            <div className="b2b-tabs" role="tablist" aria-label="Partner account">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "login"}
                className={tab === "login" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
                onClick={() => setTab("login")}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "register"}
                className={tab === "register" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
                onClick={() => setTab("register")}
              >
                Register Agency
              </button>
            </div>
            {/* Both forms stay mounted (hidden) so a mis-tap on the other
                tab never wipes half-typed registration details. */}
            <div
              hidden={tab !== "login"}
              style={tab !== "login" ? { display: "none" } : undefined}
            >
              <LoginForm onSwitchToRegister={() => setTab("register")} />
            </div>
            <div
              hidden={tab !== "register"}
              style={tab !== "register" ? { display: "none" } : undefined}
            >
              <RegisterForm onSwitchToLogin={() => setTab("login")} />
            </div>
          </div>

          <div className="b2b-card b2b-agent-note-card">
            <div className="b2b-agent-kv">
              <span>Terms</span>
              <strong>Advance only</strong>
            </div>
            <div className="b2b-agent-kv">
              <span>Approval</span>
              <strong>Office verification required</strong>
            </div>
          </div>

          <p className="b2b-app-footnote b2b-agent-partner-desk">
            Partner desk — within this app. Rates, requests, quotes and
            own-name vouchers — all after sign-in, in one place.
          </p>
          <p className="b2b-app-footnote">
            <ShieldCheck size={14} aria-hidden="true" /> SECP-registered Private
            Limited Company · {B2B_OFFICE_ADDRESS} · WhatsApp {B2B_WHATSAPP_DISPLAY}
          </p>
        </main>
      </div>
    );
  }

  return (
    <div className="b2b-wrap">
      <section className="b2b-hero">
        <div className="b2b-hero-inner">
          <div className="b2b-hero-copy">
            <div className="b2b-logo-plate">
              <BrandLogo />
            </div>
            <p className="b2b-eyebrow">AL BAHR HORIZON TRAVELS &amp; CONSULTANTS (PVT.) LTD.</p>
            <h1 className="b2b-hero-title">B2B Partner Portal</h1>
            <p className="b2b-hero-sub">
              The official partner desk for travel agencies across Pakistan.
              Approved partners see our daily B2B rates and send ticketing,
              visit-visa, Umrah and GAMCA requirements directly to our Lahore
              team — no need to ask for rates again and again.
            </p>
            <ul className="b2b-trust-row">
              <li>
                <ShieldCheck size={18} aria-hidden="true" />
                <span>SECP-registered Private Limited Company</span>
              </li>
              <li>
                <MapPin size={18} aria-hidden="true" />
                <span>{B2B_OFFICE_ADDRESS}</span>
              </li>
              <li>
                <MessageCircle size={18} aria-hidden="true" />
                <span>
                  WhatsApp desk:{" "}
                  <a href={B2B_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer">
                    {B2B_WHATSAPP_DISPLAY}
                  </a>
                </span>
              </li>
            </ul>
          </div>

          <div className="b2b-auth-card">
            <div className="b2b-tabs" role="tablist" aria-label="Partner account">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "login"}
                className={tab === "login" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
                onClick={() => setTab("login")}
              >
                Partner Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "register"}
                className={tab === "register" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
                onClick={() => setTab("register")}
              >
                Register Agency
              </button>
            </div>
            <div
              hidden={tab !== "login"}
              style={tab !== "login" ? { display: "none" } : undefined}
            >
              <LoginForm onSwitchToRegister={() => setTab("register")} />
            </div>
            <div
              hidden={tab !== "register"}
              style={tab !== "register" ? { display: "none" } : undefined}
            >
              <RegisterForm onSwitchToLogin={() => setTab("login")} />
            </div>
          </div>
        </div>
      </section>

      <section className="b2b-section" style={B2B_SECTION_STYLE} aria-labelledby="b2b-benefits-heading">
        <h2 id="b2b-benefits-heading" className="b2b-section-title">
          What approved partners get
        </h2>
        <div className="b2b-benefits">
          <article className="b2b-benefit-card">
            <Tags size={26} aria-hidden="true" />
            <h3>Daily Rates Board</h3>
            <p>
              Visit-visa, air-ticket special fares, Umrah package and GAMCA
              rates updated by our office — visible the moment you sign in.
            </p>
          </article>
          <article className="b2b-benefit-card">
            <ClipboardList size={26} aria-hidden="true" />
            <h3>Requirement Desk</h3>
            <p>
              Send your client&apos;s requirement in one form. Our team quotes
              back inside the portal, so every case stays tracked.
            </p>
          </article>
          <article className="b2b-benefit-card">
            <Plane size={26} aria-hidden="true" />
            <h3>Ticketing &amp; Visit Visas</h3>
            <p>
              International ticketing and visit visas for your clients,
              fulfilled by our Lahore desk under your agency&apos;s name.
            </p>
          </article>
          <article className="b2b-benefit-card">
            <MoonStar size={26} aria-hidden="true" />
            <h3>Umrah &amp; GAMCA</h3>
            <p>
              Umrah packages and GAMCA / Wafid medical appointments handled
              end to end for your travellers.
            </p>
          </article>
        </div>

        <h2 className="b2b-section-title">How it works</h2>
        <ol className="b2b-steps">
          <li className="b2b-step">
            <span className="b2b-step-num">1</span>
            <div>
              <h3>Register your agency</h3>
              <p>
                Fill the registration form with your agency name, owner CNIC,
                city and WhatsApp number. NTN and DTS licence are optional.
              </p>
            </div>
          </li>
          <li className="b2b-step">
            <span className="b2b-step-num">2</span>
            <div>
              <h3>Office verification &amp; approval</h3>
              <p>
                Our Lahore team verifies your details and approves your
                account. Until then, rates stay locked.
              </p>
            </div>
          </li>
          <li className="b2b-step">
            <span className="b2b-step-num">3</span>
            <div>
              <h3>Daily rates + requirement desk</h3>
              <p>
                Sign in any time to check today&apos;s rates and send
                requirements. Quotes appear against each request.
              </p>
            </div>
          </li>
        </ol>

        <div className="b2b-cta-band">
          <div>
            <h3>Questions before registering?</h3>
            <p>
              Talk to our B2B desk on WhatsApp {B2B_WHATSAPP_DISPLAY} — or visit
              our office at {B2B_OFFICE_ADDRESS}.
            </p>
          </div>
          <WhatsAppButton text="Chat on WhatsApp" />
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Status screen (pending / rejected / suspended)                      */
/* ------------------------------------------------------------------ */

function StatusScreen({
  agent,
  onSignOut,
  appMode = false,
}: {
  agent: B2BAgent;
  onSignOut: () => void;
  appMode?: boolean;
}) {
  const copy: Record<string, { title: string; body: string }> = {
    pending: {
      title: "Your partner account is pending approval",
      body: "Thank you for registering. Our Lahore office is verifying your agency details. Daily rates and the requirement desk unlock as soon as your account is approved — we will also message you on WhatsApp. If you need anything urgently, contact our B2B desk below.",
    },
    rejected: {
      title: "Your registration was not approved",
      body: "We could not approve this partner account with the details provided. Please contact our B2B desk on WhatsApp so we can check your agency details and help you re-register correctly.",
    },
    suspended: {
      title: "Your partner account is suspended",
      body: "Access to daily rates and the requirement desk is paused for this account. Please contact our B2B desk on WhatsApp to resolve this and restore access.",
    },
  };
  const { title, body } = copy[agent.status] ?? copy.pending;

  const screen = (
      <section className="b2b-status-screen">
        <div className="b2b-logo-plate b2b-logo-plate-sm">
          <BrandLogo />
        </div>
        <span className={`b2b-pill b2b-pill-${agent.status}`}>
          <Clock size={14} aria-hidden="true" /> {B2B_AGENT_STATUS_LABELS[agent.status]}
        </span>
        <h1>{title}</h1>
        <p className="b2b-muted">
          {agent.agency_name}
          {agent.city ? ` · ${agent.city}` : ""}
        </p>
        <p>{body}</p>
        <div className="b2b-status-actions">
          <WhatsAppButton text={`WhatsApp B2B Desk ${B2B_WHATSAPP_DISPLAY}`} />
          <button type="button" className="b2b-btn b2b-btn-ghost" onClick={onSignOut}>
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </div>
      </section>
  );

  if (appMode) {
    return (
      <div className="b2b-app-shell">
        <main className="b2b-app-scroll b2b-app-scroll-center">
          <div className="b2b-app-pane-in">{screen}</div>
        </main>
      </div>
    );
  }

  return <div className="b2b-wrap">{screen}</div>;
}

/* ------------------------------------------------------------------ */
/* Approved-agent dashboard                                            */
/* ------------------------------------------------------------------ */

type DashboardTab = "home" | "pulse" | "rates" | "new" | "requests" | "voucher" | "more";

/** Bottom-navigation order in the installed app (also drives slide direction). */
const APP_TAB_ORDER: DashboardTab[] = ["home", "requests", "rates", "voucher", "more", "new", "pulse"];

function Dashboard({
  agent,
  onSignOut,
  appMode = false,
}: {
  agent: B2BAgent;
  onSignOut: () => void;
  appMode?: boolean;
}) {
  const DASHBOARD_TABS = ["home", "pulse", "rates", "new", "requests", "voucher", "more"] as const;
  // Mockup V8 frame 54: the app opens on Agent Home; the website
  // dashboard keeps Daily Rates first. ?tab= still wins (deep links,
  // push notifications, browser Back). "more" is the Profile tab.
  const [tab, setTabState] = useState<DashboardTab>(() =>
    readTabParam(DASHBOARD_TABS, appMode ? "home" : "rates"),
  );
  const [tabDirection, setTabDirection] = useState<"left" | "right">("right");
  const [rates, setRates] = useState<B2BRate[]>([]);
  const [ratesTotal, setRatesTotal] = useState(0);
  const [pulsePosts, setPulsePosts] = useState<B2BPulsePost[]>([]);
  const [pulseUnavailable, setPulseUnavailable] = useState(false);
  const [requests, setRequests] = useState<B2BRequest[]>([]);
  const [requestsTotal, setRequestsTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const hasLoadedRef = useRef(false);
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const loadAllRef = useRef<() => Promise<void>>(async () => undefined);

  // Tab lives in the URL (M25): refresh keeps it, Back returns to the
  // previous tab, push notifications land on ?tab=requests.
  const setTab = useCallback((next: DashboardTab) => {
    setTabState(next);
    writeTabParam(next);
  }, []);

  // App bottom-nav / web tabs: slide direction + URL-synced tab (M25).
  const selectTab = useCallback(
    (next: DashboardTab) => {
      setTabDirection(
        APP_TAB_ORDER.indexOf(next) >= APP_TAB_ORDER.indexOf(tab) ? "right" : "left",
      );
      setTab(next);
    },
    [tab, setTab],
  );
  const paneRef = useRef<HTMLDivElement | null>(null);
  const firstTabRef = useRef(true);
  // Slide/fade the pane on tab change without remounting it, so
  // half-typed forms survive tab switches (M9) in app mode too.
  useEffect(() => {
    if (firstTabRef.current) {
      firstTabRef.current = false;
      return;
    }
    paneRef.current?.animate(
      [
        { opacity: 0, transform: `translateX(${tabDirection === "right" ? 24 : -24}px)` },
        { opacity: 1, transform: "translateX(0)" },
      ],
      { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
    );
  }, [tab, tabDirection]);
  useEffect(() => {
    const onPopState = () =>
      setTabState(readTabParam(DASHBOARD_TABS, appMode ? "home" : "rates"));
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Push tap while already in the portal: switch tab in-app instead of
  // a reload that would wipe a half-typed requirement (minor 15).
  useEffect(
    () =>
      onB2BNotificationClick((url) => {
        if (url.pathname !== "/b2b") return;
        const next = url.searchParams.get("tab");
        if (next && (DASHBOARD_TABS as readonly string[]).includes(next)) {
          setTab(next as DashboardTab);
        }
        void loadAllRef.current();
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  // Active tab never starts off-screen on phones (M24).
  useEffect(() => {
    scrollActiveTabIntoView(tabsRef.current);
  }, [tab]);

  const loadPulse = useCallback(async () => {
    // Pulse never blocks/fails the dashboard: it resolves to an
    // empty/unavailable result until its DB migration is applied.
    const pulseResult = await fetchActivePulsePosts();
    setPulsePosts(pulseResult.posts);
    setPulseUnavailable(pulseResult.unavailable);
  }, []);

  const loadAll = useCallback(async () => {
    // Only the first load shows a spinner / gates content. Refresh and
    // realtime reloads are silent so in-progress forms are never
    // unmounted or wiped (M9).
    if (!hasLoadedRef.current) setLoading(true);
    const [ratesResult, requestsResult] = await Promise.all([
      b2bDb
        .from("b2b_rates")
        .select(B2B_RATE_SELECT, { count: "exact" })
        .eq("is_published", true)
        .order("category", { ascending: true })
        .order("sort_order", { ascending: true })
        .order("title", { ascending: true })
        .limit(B2B_LIST_LIMIT),
      b2bDb
        .from("b2b_requests")
        .select(B2B_REQUEST_SELECT_AGENT, { count: "exact" })
        .eq("agent_id", agent.id)
        .order("created_at", { ascending: false })
        .limit(B2B_LIST_LIMIT),
      loadPulse(),
    ]);
    setLoading(false);
    hasLoadedRef.current = true;
    if (ratesResult.error) {
      setError(friendlyB2BError(ratesResult.error, "Daily rates could not be loaded. Please tap Refresh."));
      return;
    }
    if (requestsResult.error) {
      setError(friendlyB2BError(requestsResult.error, "Your requests could not be loaded. Please tap Refresh."));
      return;
    }
    setError(null);
    setRates((ratesResult.data ?? []) as unknown as B2BRate[]);
    setRatesTotal(ratesResult.count ?? (ratesResult.data ?? []).length);
    setRequests((requestsResult.data ?? []) as unknown as B2BRequest[]);
    setRequestsTotal(requestsResult.count ?? (requestsResult.data ?? []).length);
  }, [agent.id, loadPulse]);

  useEffect(() => {
    loadAllRef.current = loadAll;
  }, [loadAll]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Pulse stays live in a long-open session (B8): realtime when the
  // table is in the publication, focus/visibility refresh, and a 60s
  // poll fallback (which also re-mints signed media URLs in time).
  // Expired posts hide via the clock below, with no reload needed.
  useEffect(() => {
    const channel = supabase
      .channel(`b2b-pulse-agent-${agent.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "b2b_pulse" },
        () => void loadPulse(),
      )
      .subscribe();
    const onFocus = () => void loadPulse();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void loadPulse();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadPulse();
    }, 60_000);
    return () => {
      void supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(interval);
    };
  }, [agent.id, loadPulse]);

  // Daily rates stay live in a long-open session (v8): realtime when
  // b2b_rates is in the publication (unified-app-v8.sql adds it),
  // focus/visibility refresh, and a 60s poll fallback. Silent: a
  // failed background refresh keeps the last good rates on screen
  // instead of replacing them with an error banner; the manual
  // Refresh button (loadAll) still surfaces errors.
  const loadRates = useCallback(async () => {
    const ratesResult = await b2bDb
      .from("b2b_rates")
      .select(B2B_RATE_SELECT, { count: "exact" })
      .eq("is_published", true)
      .order("category", { ascending: true })
      .order("sort_order", { ascending: true })
      .order("title", { ascending: true })
      .limit(B2B_LIST_LIMIT);
    if (ratesResult.error) {
      console.error("[b2b] background rates refresh failed", ratesResult.error);
      return;
    }
    setRates((ratesResult.data ?? []) as unknown as B2BRate[]);
    setRatesTotal(ratesResult.count ?? (ratesResult.data ?? []).length);
  }, []);

  useEffect(() => {
    const channel = supabase
      .channel(`b2b-rates-agent-${agent.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "b2b_rates" },
        () => void loadRates(),
      )
      .subscribe();
    const onFocus = () => void loadRates();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void loadRates();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadRates();
    }, 60_000);
    return () => {
      void supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(interval);
    };
  }, [agent.id, loadRates]);

  const pulseNow = usePulseClock(pulsePosts);
  const activePulsePosts = useMemo(
    () => filterActivePulsePosts(pulsePosts, pulseNow),
    [pulsePosts, pulseNow],
  );

  // Quotes the agent has not seen yet (drives the tab badge; web-push
  // reminders stop once these are marked seen below).
  const unseenQuotes = requests.filter(
    (request) =>
      (request.status === "quoted" || request.status === "confirmed") &&
      (Boolean(request.quote_text?.trim()) ||
        (request.quote_amount !== null && request.quote_amount > 0)) &&
      (!request.agent_seen_at ||
        (request.quoted_at &&
          new Date(request.agent_seen_at).getTime() <
            new Date(request.quoted_at).getTime())),
  );

  // In-app realtime alert when Al Bahr quotes one of this agent's requests.
  useEffect(() => {
    const channel = supabase
      .channel(`b2b-agent-requests-${agent.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "b2b_requests",
          filter: `agent_id=eq.${agent.id}`,
        },
        (payload) => {
          const next = payload.new as B2BRequest;
          const prev = payload.old as Partial<B2BRequest>;
          const quoteChanged =
            (Boolean(next.quote_text?.trim()) ||
              (next.quote_amount !== null && next.quote_amount > 0)) &&
            (prev.quote_text !== next.quote_text ||
              prev.quote_amount !== next.quote_amount ||
              (prev.status !== "quoted" && next.status === "quoted"));
          if (quoteChanged) {
            toast.success("Reply received — your quote is ready", {
              description: next.title,
            });
            playNotificationBeep();
          }
          void loadAll();
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [agent.id, loadAll]);

  // Opening My Requests marks quoted requests as seen (stops reminders).
  // Failures are surfaced and the optimistic mark is reverted, instead of
  // silently pretending the quote was seen (audit minor 11).
  useEffect(() => {
    if (tab !== "requests" || unseenQuotes.length === 0) return;
    const seenAt = new Date().toISOString();
    const ids = unseenQuotes.map((request) => request.id);
    setRequests((prev) =>
      prev.map((request) =>
        ids.includes(request.id) ? { ...request, agent_seen_at: seenAt } : request,
      ),
    );
    void (async () => {
      const results = await Promise.all(
        ids.map((id) => b2bDb.rpc("b2b_mark_agent_seen", { p_request_id: id })),
      );
      const failedIds = ids.filter((_, i) => results[i].error);
      if (failedIds.length > 0) {
        results.forEach((result) => {
          if (result.error) console.error("[b2b] mark agent seen failed", result.error);
        });
        setRequests((prev) =>
          prev.map((request) =>
            failedIds.includes(request.id)
              ? { ...request, agent_seen_at: null }
              : request,
          ),
        );
        toast.error("Could not mark quotes as seen — reminders may repeat. Please tap Refresh.");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, requests]);

  const pulseBanner =
    activePulsePosts.length > 0 && tab !== "pulse" && tab !== "home" ? (
      <button
        type="button"
        className="b2b-alert b2b-alert-info"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          width: "100%",
          textAlign: "left",
          cursor: "pointer",
          font: "inherit",
        }}
        onClick={() => selectTab("pulse")}
      >
        <Radio size={16} aria-hidden="true" />
        <span>
          <strong>
            {activePulsePosts.length} Pulse update{activePulsePosts.length === 1 ? "" : "s"}
          </strong>{" "}
          from Al-Bahr desk — tap to view before it expires.
        </span>
      </button>
    ) : null;

  const panes = (
    <>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
      {loading ? <Spinner label="Loading your partner dashboard…" /> : null}
      {ratesTotal > rates.length || requestsTotal > requests.length ? (
        <Alert kind="info">
          Showing the latest {B2B_LIST_LIMIT} records
          {requestsTotal > requests.length
            ? ` (${requests.length} of ${requestsTotal} requests)`
            : ""}
          {ratesTotal > rates.length ? ` (${rates.length} of ${ratesTotal} rates)` : ""}.
          Older records are still saved — contact our desk if you need them.
        </Alert>
      ) : null}

      {appMode && tab !== "home" ? (
        <button
          type="button"
          className="b2b-agent-home-back"
          onClick={() => selectTab("home")}
        >
          <ArrowLeft size={16} aria-hidden="true" /> Agent Home
        </button>
      ) : null}

      {/* Mockup V8 frame 54 — Agent Home. Panels stay mounted (hidden)
          across tab switches so half-typed forms survive (M9). */}
      <div hidden={tab !== "home"} style={tab !== "home" ? { display: "none" } : undefined}>
        <section className="b2b-agent-home" aria-label="Agent home">
          <div className="b2b-agent-home-hero">
            <p className="b2b-agent-home-badge">
              {agent.agency_name}
              {agent.city ? ` · ${agent.city}` : ""} · Approved Agent
            </p>
            <h2>
              {ratesTotal > 0
                ? `${ratesTotal} rate${ratesTotal === 1 ? "" : "s"} available`
                : "Daily B2B rates"}
            </h2>
            <p>The supplier name and our margin are never visible to agents.</p>
          </div>

          <div className="b2b-agent-home-grid">
            <button type="button" className="b2b-agent-home-card" onClick={() => selectTab("new")}>
              <span className="b2b-agent-home-icon"><Send size={20} aria-hidden="true" /></span>
              <strong>New request</strong>
              <span>Umrah / Visa / Ticket</span>
              <ChevronRight size={16} aria-hidden="true" className="b2b-agent-home-chev" />
            </button>
            <button type="button" className="b2b-agent-home-card" onClick={() => selectTab("requests")}>
              <span className="b2b-agent-home-icon"><ClipboardList size={20} aria-hidden="true" /></span>
              <strong>My requests</strong>
              <span>
                {unseenQuotes.length > 0
                  ? `${unseenQuotes.length} new quote${unseenQuotes.length === 1 ? "" : "s"}`
                  : "Status shown here"}
              </span>
              <ChevronRight size={16} aria-hidden="true" className="b2b-agent-home-chev" />
            </button>
            <button type="button" className="b2b-agent-home-card" onClick={() => selectTab("voucher")}>
              <span className="b2b-agent-home-icon"><ReceiptText size={20} aria-hidden="true" /></span>
              <strong>Voucher</strong>
              <span>Under your agency name</span>
              <ChevronRight size={16} aria-hidden="true" className="b2b-agent-home-chev" />
            </button>
            <button type="button" className="b2b-agent-home-card" onClick={() => selectTab("pulse")}>
              <span className="b2b-agent-home-icon"><Radio size={20} aria-hidden="true" /></span>
              <strong>Pulse</strong>
              <span>
                {activePulsePosts.length > 0
                  ? `${activePulsePosts.length} update${activePulsePosts.length === 1 ? "" : "s"}`
                  : "Updates"}
              </span>
              <ChevronRight size={16} aria-hidden="true" className="b2b-agent-home-chev" />
            </button>
          </div>

          <button
            type="button"
            className="b2b-btn b2b-btn-gold b2b-btn-block"
            onClick={() => selectTab("new")}
          >
            Send New Request
          </button>
          <button
            type="button"
            className="b2b-btn b2b-btn-navy b2b-btn-block"
            onClick={() => selectTab("rates")}
          >
            <Tags size={16} aria-hidden="true" /> View Daily Rates
          </button>
        </section>
      </div>

      <div hidden={tab !== "pulse"} style={tab !== "pulse" ? { display: "none" } : undefined}>
        <PulseFeed posts={activePulsePosts} unavailable={pulseUnavailable} />
      </div>
      <div hidden={tab !== "rates"} style={tab !== "rates" ? { display: "none" } : undefined}>
        <RatesBoard rates={rates} />
      </div>
      <div hidden={tab !== "new"} style={tab !== "new" ? { display: "none" } : undefined}>
        <NewRequirementForm
          agent={agent}
          onSubmitted={async () => {
            setNotice(
              "Requirement sent to our Lahore desk. We will quote here in the portal — check “My Requests”. For urgent cases, also message us on WhatsApp.",
            );
            await loadAll();
            selectTab("requests");
          }}
        />
      </div>
      <div hidden={tab !== "requests"} style={tab !== "requests" ? { display: "none" } : undefined}>
        <MyRequests agent={agent} requests={requests} onNew={() => selectTab("new")} />
      </div>
      <div hidden={tab !== "voucher"} style={tab !== "voucher" ? { display: "none" } : undefined}>
        <PartnerVoucher agent={agent} />
      </div>
      <div hidden={tab !== "more"} style={tab !== "more" ? { display: "none" } : undefined}>
        <div className="b2b-app-more">
          <div className="b2b-card b2b-app-more-card">
            <p className="b2b-eyebrow">APPROVED PARTNER</p>
            <h3 className="b2b-card-title">{agent.agency_name}</h3>
            <p className="b2b-muted b2b-small">
              {agent.owner_name}
              {agent.city ? ` · ${agent.city}` : ""}
            </p>
            <span className="b2b-pill b2b-pill-approved">
              <BadgeCheck size={13} aria-hidden="true" /> Approved Partner
            </span>
          </div>
          <div className="b2b-card b2b-app-more-card">
            <h3 className="b2b-card-title">Notifications</h3>
            <p className="b2b-muted b2b-small">
              Get a phone popup the moment our desk quotes your requirement.
            </p>
            <EnableNotifications agentId={agent.id} />
          </div>
          <div className="b2b-app-more-actions">
            <button
              type="button"
              className="b2b-btn b2b-btn-navy b2b-btn-block"
              onClick={() => selectTab("new")}
            >
              <Send size={16} aria-hidden="true" /> Send New Request
            </button>
            <button
              type="button"
              className="b2b-btn b2b-btn-ghost b2b-btn-block"
              onClick={() => selectTab("pulse")}
            >
              <Radio size={16} aria-hidden="true" /> Pulse Updates
              {activePulsePosts.length > 0 ? ` (${activePulsePosts.length})` : ""}
            </button>
            {isB2BAdmin(agent) ? (
              <a
                className="b2b-btn b2b-btn-gold b2b-btn-block"
                href={appMode ? "/b2b/admin?app=1" : "/b2b/admin"}
              >
                <ShieldCheck size={16} aria-hidden="true" /> Admin Panel
              </a>
            ) : null}
            <WhatsAppButton text={`WhatsApp B2B Desk ${B2B_WHATSAPP_DISPLAY}`} />
            <button
              type="button"
              className="b2b-btn b2b-btn-ghost b2b-btn-block"
              onClick={() => void loadAll()}
              disabled={loading}
            >
              <RefreshCw size={15} aria-hidden="true" /> Refresh rates &amp; requests
            </button>
            <button
              type="button"
              className="b2b-btn b2b-btn-ghost b2b-btn-block"
              onClick={onSignOut}
            >
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </div>
          <p className="b2b-app-footnote">
            AL BAHR HORIZON TRAVELS &amp; CONSULTANTS (PVT.) LTD. · {B2B_OFFICE_ADDRESS}
          </p>
        </div>
      </div>
    </>
  );

  /* Installed-app shell: fixed screen, only the middle pane scrolls,
     everything is reached from the bottom navigation bar. */
  if (appMode) {
    // Mockup V8 bottom bar: Home · Requests · Rates · Voucher · Profile.
    // Pulse opens from the bell / Agent Home card; New Request from
    // Agent Home and Profile — nothing is removed, only re-homed.
    const navItems: {
      value: DashboardTab;
      label: string;
      icon: ReactNode;
      badge?: number;
    }[] = [
      { value: "home", label: "Home", icon: <House size={21} aria-hidden="true" /> },
      {
        value: "requests",
        label: "Requests",
        icon: <ClipboardList size={21} aria-hidden="true" />,
        badge: unseenQuotes.length || undefined,
      },
      { value: "rates", label: "Rates", icon: <Tags size={21} aria-hidden="true" /> },
      {
        value: "voucher",
        label: "Voucher",
        icon: <ReceiptText size={21} aria-hidden="true" />,
      },
      {
        value: "more",
        label: "Profile",
        icon: <CircleUserRound size={21} aria-hidden="true" />,
      },
    ];

    return (
      <div className="b2b-app-shell">
        <header className="b2b-app-topbar">
          <div className="b2b-app-topbar-text">
            <p className="b2b-eyebrow">B2B PARTNER PORTAL</p>
            <h1 className="b2b-app-topbar-title">
              {tab === "home" ? "Agent Home" : agent.agency_name}
            </h1>
          </div>
          <button
            type="button"
            className="b2b-agent-bell"
            aria-label={
              activePulsePosts.length > 0
                ? `Pulse updates, ${activePulsePosts.length} new`
                : "Pulse updates"
            }
            onClick={() => selectTab("pulse")}
          >
            <Bell size={20} aria-hidden="true" />
            {activePulsePosts.length > 0 ? (
              <span className="b2b-app-navbadge">{activePulsePosts.length}</span>
            ) : null}
          </button>
          <span className="b2b-pill b2b-pill-approved">
            <BadgeCheck size={13} aria-hidden="true" /> Approved
          </span>
        </header>

        <main className="b2b-app-scroll">
          {pulseBanner}
          <div ref={paneRef}>{panes}</div>
        </main>

        <nav className="b2b-app-bottomnav" aria-label="Partner dashboard">
          {navItems.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-current={tab === item.value ? "page" : undefined}
              className={
                tab === item.value
                  ? "b2b-app-navitem b2b-app-navitem-active"
                  : "b2b-app-navitem"
              }
              onClick={() => selectTab(item.value)}
            >
              <span className="b2b-app-navicon">
                {item.icon}
                {item.badge ? <span className="b2b-app-navbadge">{item.badge}</span> : null}
              </span>
              <span className="b2b-app-navlabel">{item.label}</span>
            </button>
          ))}
        </nav>
      </div>
    );
  }

  return (
    <div className="b2b-wrap">
      <section className="b2b-dash-head">
        <div className="b2b-dash-head-inner">
          <div>
            <p className="b2b-eyebrow">B2B PARTNER PORTAL</p>
            <h1 className="b2b-dash-title">
              <Building2 size={26} aria-hidden="true" /> {agent.agency_name}
            </h1>
            <p className="b2b-dash-sub">
              {agent.owner_name}
              {agent.city ? ` · ${agent.city}` : ""} ·{" "}
              <span className="b2b-pill b2b-pill-approved">
                <BadgeCheck size={13} aria-hidden="true" /> Approved Partner
              </span>
            </p>
          </div>
          <div className="b2b-dash-actions">
            <EnableNotifications agentId={agent.id} />
            {isB2BAdmin(agent) ? (
              <a className="b2b-btn b2b-btn-gold" href="/b2b/admin">
                <ShieldCheck size={16} aria-hidden="true" /> Admin Panel
              </a>
            ) : null}
            <button
              type="button"
              className="b2b-btn b2b-btn-ghost-light"
              onClick={() => void loadAll()}
              disabled={loading}
            >
              <RefreshCw size={15} aria-hidden="true" /> Refresh
            </button>
            <button type="button" className="b2b-btn b2b-btn-ghost-light" onClick={onSignOut}>
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </div>
        </div>
      </section>

      <section className="b2b-section b2b-section-tight" style={B2B_SECTION_STYLE}>
        {pulseBanner}
        <div ref={tabsRef} className="b2b-tabs b2b-tabs-dash" role="tablist" aria-label="Partner dashboard">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "home"}
            className={tab === "home" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => selectTab("home")}
          >
            <House size={15} aria-hidden="true" /> Agent Home
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "pulse"}
            className={tab === "pulse" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => selectTab("pulse")}
          >
            <Radio size={15} aria-hidden="true" /> Pulse
            {activePulsePosts.length > 0 ? (
              <span className="b2b-tab-count b2b-tab-count-alert">{activePulsePosts.length}</span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "rates"}
            className={tab === "rates" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => selectTab("rates")}
          >
            <Tags size={15} aria-hidden="true" /> Daily Rates
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "new"}
            className={tab === "new" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => selectTab("new")}
          >
            <Send size={15} aria-hidden="true" /> New Requirement
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "requests"}
            className={tab === "requests" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => selectTab("requests")}
          >
            <ClipboardList size={15} aria-hidden="true" /> My Requests
            {unseenQuotes.length > 0 ? (
              <span className="b2b-tab-count b2b-tab-count-alert">
                {unseenQuotes.length} new
              </span>
            ) : requests.length > 0 ? (
              <span className="b2b-tab-count">{requests.length}</span>
            ) : null}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "voucher"}
            className={tab === "voucher" ? "b2b-tab b2b-tab-active" : "b2b-tab"}
            onClick={() => selectTab("voucher")}
          >
            <ReceiptText size={15} aria-hidden="true" /> My Voucher
          </button>
        </div>

        {panes}
      </section>
    </div>
  );
}

function RatesBoard({ rates }: { rates: B2BRate[] }) {
  const [category, setCategory] = useState<B2BRateCategory | "all">("all");
  const [search, setSearch] = useState("");

  const latestUpdate = useMemo(() => {
    if (rates.length === 0) return null;
    return rates.reduce(
      (latest, rate) => (rate.updated_at > latest ? rate.updated_at : latest),
      rates[0].updated_at,
    );
  }, [rates]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rates.filter((rate) => {
      if (category !== "all" && rate.category !== category) return false;
      if (!q) return true;
      const haystack = [rate.title, rate.subtitle, rate.notes, B2B_RATE_CATEGORY_LABELS[rate.category]]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rates, category, search]);

  return (
    <div>
      <div className="b2b-toolbar">
        <div className="b2b-chip-row" role="group" aria-label="Rate category filter">
          <button
            type="button"
            className={category === "all" ? "b2b-chip b2b-chip-active" : "b2b-chip"}
            onClick={() => setCategory("all")}
          >
            All Rates
          </button>
          {B2B_RATE_CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              className={category === cat.value ? "b2b-chip b2b-chip-active" : "b2b-chip"}
              onClick={() => setCategory(cat.value)}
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
            placeholder="Search country, route, package…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <p className="b2b-updated-line">
        <CalendarDays size={15} aria-hidden="true" />
        {latestUpdate
          ? `Rates updated: ${formatDate(latestUpdate)}`
          : "Rates are updated by our Lahore office."}{" "}
        · Prices can change without notice — confirm on WhatsApp {B2B_WHATSAPP_DISPLAY} before
        quoting your client.
      </p>

      {visible.length === 0 ? (
        <div className="b2b-empty">
          <Tags size={30} aria-hidden="true" />
          <h3>No rates to show</h3>
          <p>
            {rates.length === 0
              ? "Today's rates have not been published yet. Please check back shortly or ask our desk on WhatsApp."
              : "No published rate matches this filter. Try another category or search."}
          </p>
          <WhatsAppButton text="Ask on WhatsApp" />
        </div>
      ) : (
        <div className="b2b-rate-grid">
          {visible.map((rate) => (
            <article key={rate.id} className="b2b-rate-card">
              <div className="b2b-rate-card-top">
                <span className="b2b-pill b2b-pill-category">
                  {B2B_RATE_CATEGORY_LABELS[rate.category]}
                </span>
                {rate.valid_until ? (
                  <span className="b2b-small b2b-muted">Valid till {formatDate(rate.valid_until)}</span>
                ) : null}
              </div>
              <h3>{rate.title}</h3>
              {rate.subtitle ? <p className="b2b-rate-subtitle">{rate.subtitle}</p> : null}
              <p className="b2b-rate-price">
                {formatPrice(rate.price, rate.currency)}
                {rate.unit_label ? <span className="b2b-rate-unit"> / {rate.unit_label}</span> : null}
              </p>
              {rate.notes ? <p className="b2b-rate-notes">{rate.notes}</p> : null}
              {rate.valid_from ? (
                <p className="b2b-small b2b-muted">From {formatDate(rate.valid_from)}</p>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function NewRequirementForm({
  agent,
  onSubmitted,
}: {
  agent: B2BAgent;
  onSubmitted: () => Promise<void>;
}) {
  const [serviceType, setServiceType] = useState<B2BServiceType>("air_ticket");
  const emptyForm = {
    title: "",
    route_from: "",
    route_to: "",
    destination_country: "",
    travel_date: "",
    return_date: "",
    travellers_count: "1",
    cabin_class: "Economy",
    visa_type: "",
    package_preference: "",
    preferred_city: "",
    notes: "",
  };
  const [form, setForm] = useState(emptyForm);
  // Local today (yyyy-mm-dd) for past-date rejection + date input min.
  const todayDate = new Date();
  const today = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, "0")}-${String(todayDate.getDate()).padStart(2, "0")}`;
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState<string | null>(null);

  function set(key: keyof typeof form) {
    return (e: { target: { value: string } }) =>
      setForm((prev) => ({ ...prev, [key]: e.target.value }));
  }

  function buildTitle(): string {
    switch (serviceType) {
      case "air_ticket":
        return `Air ticket: ${form.route_from.trim()} → ${form.route_to.trim()}`;
      case "visit_visa":
        return `Visit visa: ${form.destination_country.trim()}`;
      case "umrah":
        return `Umrah package from ${form.route_from.trim() || "Pakistan"}`;
      case "gamca":
        return `GAMCA medical: ${form.destination_country.trim()}`;
      default:
        return form.title.trim();
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    // Double-submit guard (audit minor 12): a second tap/Enter while the
    // insert is in flight must not create a duplicate requirement.
    if (busyRef.current) return;
    // Whole numbers only: "2.9" must not silently become 2 travellers.
    const travellersRaw = form.travellers_count.trim();
    const travellersCheck = /^\d+$/.test(travellersRaw)
      ? Number.parseInt(travellersRaw, 10)
      : Number.NaN;
    if (
      serviceType !== "other" &&
      (Number.isNaN(travellersCheck) || travellersCheck < 1 || travellersCheck > 500)
    ) {
      setError("Number of travellers must be a whole number between 1 and 500.");
      return;
    }
    if (form.travel_date && form.travel_date < today) {
      setError("Travel / departure date cannot be in the past. Please choose a future date.");
      return;
    }
    if (form.return_date && form.return_date < today) {
      setError("Return date cannot be in the past. Please choose a future date.");
      return;
    }
    if (form.travel_date && form.return_date && form.return_date < form.travel_date) {
      setError("Return date cannot be before the departure / travel date.");
      return;
    }
    // Length caps mirror the DB text limits, with a clear message here
    // instead of a generic database error after submit.
    if (
      form.title.trim().length > 200 ||
      form.route_from.trim().length > 120 ||
      form.route_to.trim().length > 120 ||
      form.destination_country.trim().length > 120 ||
      form.visa_type.trim().length > 200 ||
      form.package_preference.trim().length > 200 ||
      form.preferred_city.trim().length > 200 ||
      form.notes.trim().length > 4000
    ) {
      setError("One of the fields is too long. Please shorten it and try again.");
      return;
    }
    const requiredMissing =
      (serviceType === "air_ticket" && (!form.route_from.trim() || !form.route_to.trim())) ||
      ((serviceType === "visit_visa" || serviceType === "gamca") &&
        !form.destination_country.trim()) ||
      (serviceType === "umrah" && !form.route_from.trim()) ||
      (serviceType === "other" && !form.title.trim());
    if (requiredMissing) {
      setError("Please fill the required fields for this service (spaces alone do not count).");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);

    const details: Record<string, string> = {};
    if (serviceType === "air_ticket" && form.cabin_class) details.cabin_class = form.cabin_class;
    if (serviceType === "visit_visa" && form.visa_type.trim())
      details.visa_type = form.visa_type.trim();
    if (serviceType === "umrah" && form.package_preference.trim())
      details.package_preference = form.package_preference.trim();
    if (serviceType === "gamca" && form.preferred_city.trim())
      details.preferred_city = form.preferred_city.trim();

    const travellers = travellersCheck;

    const { data: inserted, error: insertError } = await b2bDb
      .from("b2b_requests")
      .insert({
        agent_id: agent.id,
        service_type: serviceType,
        title: buildTitle(),
        route_from:
          serviceType === "air_ticket" || serviceType === "umrah"
            ? form.route_from.trim() || null
            : null,
        route_to:
          serviceType === "air_ticket" ? form.route_to.trim() || null : null,
        destination_country:
          serviceType === "visit_visa" || serviceType === "gamca"
            ? form.destination_country.trim() || null
            : null,
        travel_date: serviceType === "other" ? null : form.travel_date || null,
        return_date:
          serviceType === "air_ticket" || serviceType === "umrah"
            ? form.return_date || null
            : null,
        travellers_count:
          serviceType === "other" || Number.isNaN(travellers) ? null : travellers,
        details,
        notes: form.notes.trim() || null,
        status: "pending",
      })
      .select("id")
      .single();

    busyRef.current = false;
    setBusy(false);
    if (insertError) {
      setError(friendlyB2BError(insertError, "Your requirement could not be sent. Please try again or WhatsApp our desk."));
      return;
    }
    // Push-notify the admin desk right away (fire-and-forget).
    if (inserted?.id) notifyB2B("new_request", inserted.id as string);
    // Clear the sent requirement so returning to "New" cannot
    // accidentally re-submit the same case (duplicate risk).
    setForm(emptyForm);
    setError(null);
    await onSubmitted();
  }

  const travellersField = (
    <Field label="Number of travellers *" htmlFor="b2b-req-travellers">
      <input
        id="b2b-req-travellers"
        className="b2b-input"
        type="number"
        min={1}
        max={500}
        step={1}
        inputMode="numeric"
        required
        value={form.travellers_count}
        onChange={set("travellers_count")}
      />
    </Field>
  );

  const notesField = (
    <Field
      label="Notes for our desk"
      htmlFor="b2b-req-notes"
      hint="Anything else we should know — passenger ages, hotel preference, urgency, budget, etc."
    >
      <textarea
        id="b2b-req-notes"
        className="b2b-textarea"
        rows={4}
        maxLength={4000}
        value={form.notes}
        onChange={set("notes")}
        placeholder="Write details here…"
      />
    </Field>
  );

  return (
    <form className="b2b-card b2b-form" onSubmit={handleSubmit}>
      <h3 className="b2b-card-title">Send a requirement to Al-Bahr desk</h3>
      <p className="b2b-muted b2b-small">
        Fill what your client needs. Our team will quote against this request
        inside the portal.
      </p>

      <Field label="Service type *" htmlFor="b2b-req-service">
        <select
          id="b2b-req-service"
          className="b2b-select"
          required
          value={serviceType}
          onChange={(e) => setServiceType(e.target.value as B2BServiceType)}
        >
          {B2B_SERVICE_TYPES.map((service) => (
            <option key={service.value} value={service.value}>
              {service.label}
            </option>
          ))}
        </select>
      </Field>

      {serviceType === "air_ticket" ? (
        <div className="b2b-form-grid">
          <Field label="From (city / airport) *" htmlFor="b2b-req-from">
            <select id="b2b-req-from" className="b2b-select" required value={form.route_from} onChange={set("route_from")}><option value="">Select departure airport</option>{AIRPORTS.map((o) => <option key={o} value={o}>{o}</option>)}</select>
          </Field>
          <Field label="To (city / airport) *" htmlFor="b2b-req-to">
            <select id="b2b-req-to" className="b2b-select" required value={form.route_to} onChange={set("route_to")}><option value="">Select destination airport</option>{AIRPORTS.map((o) => <option key={o} value={o}>{o}</option>)}</select>
          </Field>
          <Field label="Departure date *" htmlFor="b2b-req-travel">
            <input
              id="b2b-req-travel"
              className="b2b-input"
              type="date"
              min={today}
              required
              value={form.travel_date}
              onChange={set("travel_date")}
            />
          </Field>
          <Field label="Return date (optional)" htmlFor="b2b-req-return">
            <input
              id="b2b-req-return"
              className="b2b-input"
              type="date"
              min={today}
              value={form.return_date}
              onChange={set("return_date")}
            />
          </Field>
          {travellersField}
          <Field label="Cabin class" htmlFor="b2b-req-cabin">
            <select
              id="b2b-req-cabin"
              className="b2b-select"
              value={form.cabin_class}
              onChange={set("cabin_class")}
            >
              <option>Economy</option>
              <option>Premium Economy</option>
              <option>Business</option>
              <option>First</option>
            </select>
          </Field>
        </div>
      ) : null}

      {serviceType === "visit_visa" ? (
        <div className="b2b-form-grid">
          <Field label="Destination country *" htmlFor="b2b-req-country">
            <select id="b2b-req-country" className="b2b-select" required value={form.destination_country} onChange={set("destination_country")}><option value="">Select country</option>{WORLD_COUNTRIES.map((c) => c.name).map((o) => <option key={o} value={o}>{o}</option>)}</select>
          </Field>
          <Field label="Visa type" htmlFor="b2b-req-visatype">
            <select id="b2b-req-visatype" className="b2b-select" value={form.visa_type} onChange={set("visa_type")}><option value="">Select visa type</option>{["Tourist / Visit Visa","eVisa","Sticker visa","Multiple entry","Work Visa","Business Visa","Family visit"].map((o) => <option key={o} value={o}>{o}</option>)}</select>
          </Field>
          <Field label="Planned travel date" htmlFor="b2b-req-travel">
            <input
              id="b2b-req-travel"
              className="b2b-input"
              type="date"
              min={today}
              value={form.travel_date}
              onChange={set("travel_date")}
            />
          </Field>
          {travellersField}
        </div>
      ) : null}

      {serviceType === "umrah" ? (
        <div className="b2b-form-grid">
          <Field label="Departure city *" htmlFor="b2b-req-from">
            <select id="b2b-req-from" className="b2b-select" required value={form.route_from} onChange={set("route_from")}><option value="">Select departure city</option>{PK_CITIES.map((o) => <option key={o} value={o}>{o}</option>)}</select>
          </Field>
          <Field label="Package preference" htmlFor="b2b-req-package">
            <select id="b2b-req-package" className="b2b-select" value={form.package_preference} onChange={set("package_preference")}><option value="">Select package preference</option>{["Economy sharing","4-star near Haram","5-star near Haram","14 days","15 days","20/21 days","28 days","Ramadan package"].map((o) => <option key={o} value={o}>{o}</option>)}</select>
          </Field>
          <Field label="Departure date" htmlFor="b2b-req-travel">
            <input
              id="b2b-req-travel"
              className="b2b-input"
              type="date"
              min={today}
              value={form.travel_date}
              onChange={set("travel_date")}
            />
          </Field>
          <Field label="Return date (optional)" htmlFor="b2b-req-return">
            <input
              id="b2b-req-return"
              className="b2b-input"
              type="date"
              min={today}
              value={form.return_date}
              onChange={set("return_date")}
            />
          </Field>
          {travellersField}
        </div>
      ) : null}

      {serviceType === "gamca" ? (
        <div className="b2b-form-grid">
          <Field label="Destination country *" htmlFor="b2b-req-country">
            <select id="b2b-req-country" className="b2b-select" required value={form.destination_country} onChange={set("destination_country")}><option value="">Select country</option>{WORLD_COUNTRIES.map((c) => c.name).map((o) => <option key={o} value={o}>{o}</option>)}</select>
          </Field>
          <Field label="Preferred city for medical" htmlFor="b2b-req-city">
            <select id="b2b-req-city" className="b2b-select" value={form.preferred_city} onChange={set("preferred_city")}><option value="">Select city</option>{PK_CITIES.map((o) => <option key={o} value={o}>{o}</option>)}</select>
          </Field>
          <Field label="Preferred date" htmlFor="b2b-req-travel">
            <input
              id="b2b-req-travel"
              className="b2b-input"
              type="date"
              min={today}
              value={form.travel_date}
              onChange={set("travel_date")}
            />
          </Field>
          {travellersField}
        </div>
      ) : null}

      {serviceType === "other" ? (
        <Field label="Requirement title *" htmlFor="b2b-req-title">
          <input
            id="b2b-req-title"
            className="b2b-input"
            required
            maxLength={200}
              value={form.title}
            onChange={set("title")}
            placeholder="e.g. Group hotel booking in Dubai, 20 rooms"
          />
        </Field>
      ) : null}

      {notesField}
      {error ? <Alert kind="error">{error}</Alert> : null}
      <button type="submit" className="b2b-btn b2b-btn-gold" disabled={busy}>
        <Send size={15} aria-hidden="true" /> {busy ? "Sending…" : "Send Requirement"}
      </button>
    </form>
  );
}

function MyRequests({
  agent,
  requests,
  onNew,
}: {
  agent: B2BAgent;
  requests: B2BRequest[];
  onNew: () => void;
}) {
  if (requests.length === 0) {
    return (
      <div className="b2b-empty">
        <ClipboardList size={30} aria-hidden="true" />
        <h3>No requests yet</h3>
        <p>Send your first requirement and our desk will quote it here.</p>
        <button type="button" className="b2b-btn b2b-btn-gold" onClick={onNew}>
          <Send size={15} aria-hidden="true" /> New Requirement
        </button>
      </div>
    );
  }

  return (
    <div className="b2b-request-list">
      {requests.map((request) => (
        <article key={request.id} className="b2b-request-card">
          <div className="b2b-request-top">
            <div>
              <span className="b2b-pill b2b-pill-category">
                {B2B_SERVICE_LABELS[request.service_type]}
              </span>
              <h3>{request.title}</h3>
              <p className="b2b-small b2b-muted">
                Sent {formatDate(request.created_at)} · Updated {formatDate(request.updated_at)}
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
          {request.notes ? <p className="b2b-request-notes">Your notes: {request.notes}</p> : null}

          {hasValidB2BQuote(request) ? (
            <div className="b2b-quote-box">
              <p className="b2b-quote-label">
                <FileCheck2 size={15} aria-hidden="true" /> Quote from Al-Bahr desk
                {request.quoted_at ? ` · ${formatDate(request.quoted_at)}` : ""}
              </p>
              {request.quote_amount !== null && request.quote_amount > 0 ? (
                <p className="b2b-quote-amount">
                  {formatPrice(request.quote_amount, request.quote_currency ?? "PKR")}
                </p>
              ) : null}
              {request.quote_text?.trim() ? <p>{request.quote_text}</p> : null}
              <a
                className="b2b-btn b2b-btn-whatsapp b2b-quote-confirm"
                href={quoteConfirmWhatsAppLink(request, agent)}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Confirm booking on WhatsApp: ${request.title}`}
              >
                <WhatsAppIcon className="size-[18px] shrink-0" />
                Confirm Booking on WhatsApp
              </a>
              <p className="b2b-small b2b-muted">
                Tap to confirm this booking on WhatsApp — your request details will be included
                automatically.
              </p>
            </div>
          ) : request.status === "pending" ||
            request.status === "quoted" ||
            request.status === "confirmed" ? (
            <p className="b2b-small b2b-muted">
              <Clock size={13} aria-hidden="true" /> Waiting for our desk to quote. Urgent?
              WhatsApp {B2B_WHATSAPP_DISPLAY}.
            </p>
          ) : null}
        </article>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Portal root                                                         */
/* ------------------------------------------------------------------ */

/** Branded splash shown while the session check runs in the installed app. */
function AppSplash({ label }: { label: string }) {
  return (
    <div className="b2b-app-shell b2b-app-splash" role="status" aria-live="polite">
      <div className="b2b-logo-plate b2b-app-splash-logo">
        <BrandLogo />
      </div>
      <p className="b2b-eyebrow">B2B PARTNER PORTAL</p>
      <span className="b2b-spinner" aria-hidden="true" />
      <p className="b2b-app-splash-label">{label}</p>
    </div>
  );
}

export function B2BPortal({ appMode = false }: { appMode?: boolean }) {
  const [user, setUser] = useState<User | null>(null);
  const [agent, setAgent] = useState<B2BAgent | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [agentLoading, setAgentLoading] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);
  const [noProfile, setNoProfile] = useState(false);
  // Password-recovery session (M5): reset links land here with
  // type=recovery in the hash and/or a PASSWORD_RECOVERY auth event.
  const [linkError] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const search = new URLSearchParams(window.location.search);
    return Boolean(
      hash.get("error_description") || search.get("error_description") || hash.get("error_code"),
    );
  });
  const [recoveryMode, setRecoveryMode] = useState(
    () =>
      typeof window !== "undefined" &&
      (window.location.hash.includes("type=recovery") ||
        new URLSearchParams(window.location.search).get("type") === "recovery" ||
        window.sessionStorage.getItem(OTP_RECOVERY_FLAG) === "1"),
  );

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
        friendlyB2BError(err, "Your partner profile could not be loaded. Please try again."),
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
    } = supabase.auth.onAuthStateChange((event, session) => {
      const sessionUser = session?.user ?? null;
      if (event === "PASSWORD_RECOVERY") setRecoveryMode(true);
      // Recovery OTP verified in the login form: session exists, but
      // the new password must be set before the portal opens.
      if (
        sessionUser &&
        typeof window !== "undefined" &&
        window.sessionStorage.getItem(OTP_RECOVERY_FLAG) === "1"
      ) {
        setRecoveryMode(true);
      }
      setUser(sessionUser);
      setAuthLoading(false);
      if (sessionUser) {
        // Defer: calling Supabase inside the auth callback can deadlock
        // the client's internal lock.
        setTimeout(() => {
          if (mounted) void loadAgent(sessionUser);
        }, 0);
      } else {
        setAgent(null);
        setAgentError(null);
        setNoProfile(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [loadAgent]);

  // Agent status re-check (M8): approval/suspension while signed in is
  // picked up promptly via realtime + focus + a 60s poll, instead of
  // only on reload. A suspended agent is moved to the status screen and
  // the dashboard (with loaded rates) unmounts.
  useEffect(() => {
    if (!user || !agent) return;
    let cancelled = false;
    const recheck = async () => {
      try {
        const fresh = await fetchCurrentAgent(user.id);
        if (!cancelled && fresh && fresh.status !== agent.status) {
          setAgent(fresh);
        } else if (!cancelled && fresh) {
          setAgent(fresh);
        }
      } catch (err) {
        console.error("[b2b] agent status recheck failed", err);
      }
    };
    const channel = supabase
      .channel(`b2b-agent-status-${agent.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "b2b_agents",
          filter: `id=eq.${agent.id}`,
        },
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

  async function handleSignOut() {
    try { window.sessionStorage.removeItem(OTP_RECOVERY_FLAG); } catch { /* ignore */ }
    // Unsubscribe this device from push first (M12).
    await signOutB2B();
    setUser(null);
    setAgent(null);
    setNoProfile(false);
    setRecoveryMode(false);
  }

  if (authLoading) {
    if (appMode) return <AppSplash label="Loading B2B Partner Portal…" />;
    return (
      <div className="b2b-wrap">
        <section className="b2b-section" style={B2B_SECTION_STYLE}>
          <Spinner label="Loading B2B Partner Portal…" />
        </section>
      </div>
    );
  }

  if (recoveryMode && user) {
    return (
      <RecoveryForm
        appMode={appMode}
        onDone={() => {
          clearRecoveryPending();
          setRecoveryMode(false);
          void loadAgent(user);
        }}
      />
    );
  }

  if (recoveryMode && !user) {
    // Recovery link expired / already used: no session was created.
    return (
      <PortalScreen appMode={appMode}>
        <section className="b2b-status-screen">
          <h1>This password reset link has expired</h1>
          <p>
            Reset links work once and for a short time. Go to sign-in and tap
            “Forgot password” to get a fresh link.
          </p>
          <div className="b2b-status-actions">
            <button
              type="button"
              className="b2b-btn b2b-btn-gold"
              onClick={() => {
                window.history.replaceState(window.history.state, "", window.location.pathname);
                setRecoveryMode(false);
              }}
            >
              Go to sign-in
            </button>
            <WhatsAppButton text="WhatsApp B2B Desk" />
          </div>
        </section>
      </PortalScreen>
    );
  }

  if (!user && linkError) {
    return (
      <PortalScreen appMode={appMode}>
        <section className="b2b-status-screen">
          <h1>This email link has expired</h1>
          <p>
            Email links work once and for a short time. Go to sign-in and request a fresh link —
            for a forgotten password tap “Forgot password”, for verification sign in and we will
            resend it.
          </p>
          <div className="b2b-status-actions">
            <button
              type="button"
              className="b2b-btn b2b-btn-gold"
              onClick={() => {
                window.history.replaceState(window.history.state, "", window.location.pathname);
                window.location.reload();
              }}
            >
              Go to sign-in
            </button>
            <WhatsAppButton text="WhatsApp B2B Desk" />
          </div>
        </section>
      </PortalScreen>
    );
  }

  if (!user) return <Landing appMode={appMode} />;

  if (agentLoading && !agent) {
    if (appMode) return <AppSplash label="Loading your partner account…" />;
    return (
      <div className="b2b-wrap">
        <section className="b2b-section" style={B2B_SECTION_STYLE}>
          <Spinner label="Loading your partner account…" />
        </section>
      </div>
    );
  }

  if (!agent && noProfile) {
    // Signed in, but no B2B partner profile and no registration intent —
    // profiles are no longer auto-created for any signed-in user (M13).
    return (
      <PortalScreen appMode={appMode}>
        <section className="b2b-status-screen">
          <h1>No partner profile for this account</h1>
          <p>
            This sign-in ({user.email}) is not registered as a B2B partner
            agency. Sign out and use “Register Agency” with your agency
            details, or contact our B2B desk on WhatsApp {B2B_WHATSAPP_DISPLAY}.
          </p>
          <div className="b2b-status-actions">
            <WhatsAppButton text="WhatsApp B2B Desk" />
            <button type="button" className="b2b-btn b2b-btn-ghost" onClick={handleSignOut}>
              <LogOut size={15} aria-hidden="true" /> Sign out &amp; register
            </button>
          </div>
        </section>
      </PortalScreen>
    );
  }

  if (!agent) {
    const errorScreen = (
        <section className="b2b-status-screen">
          <h1>We could not load your partner profile</h1>
          {agentError ? <Alert kind="error">{agentError}</Alert> : null}
          <p>
            Please try again. If this keeps happening, contact our B2B desk on
            WhatsApp {B2B_WHATSAPP_DISPLAY}.
          </p>
          <div className="b2b-status-actions">
            <button
              type="button"
              className="b2b-btn b2b-btn-gold"
              onClick={() => void loadAgent(user)}
            >
              <RefreshCw size={15} aria-hidden="true" /> Try again
            </button>
            <WhatsAppButton text="WhatsApp B2B Desk" />
            <button type="button" className="b2b-btn b2b-btn-ghost" onClick={handleSignOut}>
              <LogOut size={15} aria-hidden="true" /> Sign out
            </button>
          </div>
        </section>
    );
    if (appMode) {
      return (
        <div className="b2b-app-shell">
          <main className="b2b-app-scroll b2b-app-scroll-center">
            <div className="b2b-app-pane-in">{errorScreen}</div>
          </main>
        </div>
      );
    }
    return <div className="b2b-wrap">{errorScreen}</div>;
  }

  if (agent.status !== "approved") {
    return <StatusScreen agent={agent} onSignOut={handleSignOut} appMode={appMode} />;
  }

  return <Dashboard agent={agent} onSignOut={handleSignOut} appMode={appMode} />;
}
