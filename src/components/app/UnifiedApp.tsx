// Unified Al-Bahr app entry (/app) — Scope A.
//
// One app for everyone: the welcome screen shows only the Makkah photo
// (a CSS crop of the existing destinations-grid.jpg asset — see
// .uapp-screen in styles.css — so no new binary file is needed),
// the original company logo on a frosted card, the seven services, Start
// and the rights line. Start asks one question — Customer or B2B Agent
// (one account, one role) — and then opens the existing CustomerApp or
// B2BPortal unchanged. There is no public Admin option: a signed-in
// admin account is recognised from its approved admin agent row and
// B2BAdmin opens automatically, whenever the session appears (returning
// visit, or signing in through either role screen).
import { Suspense, lazy, useEffect, useState } from "react";
import { Building2, ChevronRight, Luggage } from "lucide-react";
import { CustomerApp } from "@/components/customer/CustomerApp";
import { MAKKAH_HD_IMAGE } from "@/lib/makkah-image";
import { SPLASH_MAKKAH_IMAGE } from "@/lib/splash-image";
import { supabase } from "@/integrations/supabase/client";
import { useHistoryScreen } from "@/lib/app-history";
import { fetchCurrentAgent, isB2BAdmin } from "@/lib/b2b";

// The B2B shells are heavy (rates, vouchers, admin desks); load them
// only when a partner/admin actually enters, so the welcome screen and
// the customer path stay light.
const B2BPortal = lazy(() =>
  import("@/components/b2b/B2BPortal").then((m) => ({ default: m.B2BPortal })),
);
const B2BAdmin = lazy(() =>
  import("@/components/b2b/B2BAdmin").then((m) => ({ default: m.B2BAdmin })),
);

const SERVICES = [
  "Umrah",
  "Visit Visa",
  "Air Ticket",
  "GAMCA",
  "Jobs Abroad",
  "Study in Germany",
  "Tours",
] as const;

type Screen = "splash" | "welcome" | "who" | "customer" | "agent" | "admin";

function Loading() {
  return (
    <div
      className="uapp-screen uapp-loading"
      role="status"
      aria-live="polite"
      style={{ backgroundImage: `url(${SPLASH_MAKKAH_IMAGE})` }}
    >
      <div className="uapp-logo-card">
        <img src="/logo.png" alt="Al-Bahr Horizon Travels & Consultants (Pvt.) Ltd." />
      </div>
      <p className="uapp-loading-text">Loading…</p>
    </div>
  );
}

export function UnifiedApp() {
  // Always start on the splash (loading) screen so the server render
  // and the first client render match and the installed app visibly
  // opens with the branded loading screen; it hands over to the
  // welcome screen after a short moment. Deep-link and admin
  // recognition run in effects after mount and may move past the
  // splash sooner — the timer never overrides those.
  const [screen, setScreen] = useState<Screen>("splash");

  // Phone Back returns to the previous app screen instead of closing
  // the app; only the welcome (first) screen lets Back leave.
  useHistoryScreen("unified", screen, (value) => {
    if (value !== "splash") setScreen(value as Screen);
  }, { seedValues: ["splash", "welcome"] });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setScreen((s) => (s === "splash" ? "welcome" : s));
    }, 1600);
    return () => window.clearTimeout(timer);
  }, []);

  // App chrome: hide the website WhatsApp float inside the app, and put
  // the B2B shells in their fixed app mode (scroll lock) while they run.
  useEffect(() => {
    document.documentElement.classList.add("uapp-mode");
    return () => document.documentElement.classList.remove("uapp-mode");
  }, []);
  useEffect(() => {
    const b2bShell = screen === "agent" || screen === "admin";
    document.documentElement.classList.toggle("b2b-app-mode", b2bShell);
    return () => document.documentElement.classList.remove("b2b-app-mode");
  }, [screen]);

  // Email-link arrivals must not be trapped behind the welcome screen:
  // customer recovery/expired links land on /app and belong to
  // CustomerApp; a pending B2B recovery code belongs to B2BPortal.
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const search = new URLSearchParams(window.location.search);
    const recovery =
      hash.get("type") === "recovery" || search.get("type") === "recovery";
    const linkError = Boolean(
      hash.get("error_description") ||
        search.get("error_description") ||
        hash.get("error_code") ||
        search.get("error_code"),
    );
    if (recovery || linkError) {
      setScreen((s) => (s === "splash" || s === "welcome" ? "customer" : s));
      return;
    }
    try {
      if (window.sessionStorage.getItem("b2b-otp-recovery-pending") === "1") {
        setScreen((s) => (s === "splash" || s === "welcome" ? "agent" : s));
      }
    } catch {
      // Session storage unavailable — the normal welcome flow applies.
    }
  }, []);

  // Admin recognition: no public Admin option anywhere. Whenever a
  // session exists (returning visit or a fresh sign-in on either role
  // screen), an approved admin agent row opens B2BAdmin directly.
  // Password-recovery sessions are exempt so the set-password step in
  // the role screens is never skipped.
  useEffect(() => {
    let cancelled = false;
    const recogniseAdmin = async (userId: string) => {
      try {
        const agent = await fetchCurrentAgent(userId);
        if (!cancelled && isB2BAdmin(agent)) {
          setScreen((s) => (s === "admin" ? s : "admin"));
        }
      } catch {
        // Recognition failure must never block the normal role flow;
        // B2BPortal/B2BAdmin re-check the account themselves.
      }
    };
    void supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (user) void recogniseAdmin(user.id);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") return;
      const user = session?.user;
      if (!user) return;
      // Defer: calling Supabase inside the auth callback can deadlock
      // the client's internal lock (same pattern as B2BPortal).
      setTimeout(() => {
        if (!cancelled) void recogniseAdmin(user.id);
      }, 0);
    });
    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  if (screen === "customer") return <CustomerApp />;
  if (screen === "agent") {
    return (
      <Suspense fallback={<Loading />}>
        <B2BPortal appMode />
      </Suspense>
    );
  }
  if (screen === "admin") {
    return (
      <Suspense fallback={<Loading />}>
        <B2BAdmin appMode />
      </Suspense>
    );
  }

  if (screen === "splash") {
    return (
      <div
        className="uapp-screen uapp-splash"
        role="status"
        aria-live="polite"
        aria-label="Loading Al-Bahr Horizon Travels"
        style={{ backgroundImage: `url(${SPLASH_MAKKAH_IMAGE})` }}
      >
        <main className="uapp-splash-inner">
          <div className="uapp-logo-card uapp-splash-logo">
            <img
              src="/logo.png"
              alt="Al-Bahr Horizon Travels & Consultants (Pvt.) Ltd."
            />
          </div>
          <div className="uapp-splash-bar" aria-hidden="true">
            <span />
          </div>
          <p className="uapp-loading-text">Loading…</p>
        </main>
      </div>
    );
  }

  if (screen === "who") {
    return (
      <div
        className="uapp-screen"
        style={{ backgroundImage: `url(${MAKKAH_HD_IMAGE})` }}
      >
        <main className="uapp-who">
          <button
            type="button"
            className="uapp-back"
            onClick={() => setScreen("welcome")}
          >
            ← Back
          </button>
          <h1 className="uapp-who-title">Who are you?</h1>
          <p className="uapp-who-sub">Choose one.</p>
          <button
            type="button"
            className="uapp-role"
            onClick={() => setScreen("customer")}
          >
            <span className="uapp-role-icon" aria-hidden="true">
              <Luggage size={26} />
            </span>
            <span className="uapp-role-copy">
              <strong>I am a Customer</strong>
              <small>For myself / my family</small>
            </span>
            <ChevronRight size={22} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="uapp-role"
            onClick={() => setScreen("agent")}
          >
            <span className="uapp-role-icon" aria-hidden="true">
              <Building2 size={26} />
            </span>
            <span className="uapp-role-copy">
              <strong>I am a B2B Agent</strong>
              <small>Travel agency partner</small>
            </span>
            <ChevronRight size={22} aria-hidden="true" />
          </button>
          <p className="uapp-role-note">
            One account, one role — always.
            <br />
            Customers never see agent rates. Agents never see customer data.
          </p>
        </main>
      </div>
    );
  }

  return (
    <div
      className="uapp-screen"
      style={{ backgroundImage: `url(${SPLASH_MAKKAH_IMAGE})` }}
    >
      <main className="uapp-welcome">
        <div className="uapp-logo-card">
          <img
            src="/logo.png"
            alt="Al-Bahr Horizon Travels & Consultants (Pvt.) Ltd."
          />
        </div>
        <ul className="uapp-chips" aria-label="Our services">
          {SERVICES.map((service) => (
            <li key={service} className="uapp-chip">
              {service}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="uapp-start"
          onClick={() => setScreen("who")}
        >
          Start
        </button>
        <p className="uapp-rights">
          © 2026 Al-Bahr Horizon Travels &amp; Consultants (Pvt.) Ltd. All
          rights reserved.
        </p>
      </main>
    </div>
  );
}
