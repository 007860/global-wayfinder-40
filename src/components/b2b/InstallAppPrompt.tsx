import { useEffect, useRef, useState } from "react";

/**
 * PWA install popup for the unified Al-Bahr app (mounted site-wide in
 * __root): wherever a visitor opens the site in the browser, offer to
 * install the one app (customers and B2B agents, start_url /app) —
 * the same install prompt other non-Play-Store sites show.
 *
 * How it works:
 *  - Registers /sw.js at root scope on every page, whether or not the
 *    card will show, so Chrome considers the app installable for every
 *    visitor (not only partners who enabled push notifications), and
 *    checks for a service-worker update whenever the tab regains focus
 *    or becomes visible again, so a new worker is picked up promptly
 *    instead of on some later full reload.
 *  - Android/desktop Chrome: captures `beforeinstallprompt`, shows a
 *    branded card, and the Install button opens Chrome's native
 *    install dialog.
 *  - iOS Safari has no install prompt API, so the same card shows the
 *    manual steps instead (Share → Add to Home Screen).
 *  - The card never shows inside the installed app (standalone
 *    display-mode or iOS navigator.standalone), in the ?app=1 preview,
 *    or after the appinstalled event. Dismissing ("Later" / ×) hides
 *    it for 7 days via localStorage so it does not nag on every visit.
 *  - Storage keys are new for the unified app (manifest id moved from
 *    /b2b to /app): a dismissal/install of the old B2B-only app must
 *    not suppress the offer to install the unified one.
 */

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "al-bahr-app-install-dismissed-at";
const INSTALLED_KEY = "al-bahr-app-installed";
const DISMISS_DAYS = 7;

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function recentlyDismissed(): boolean {
  try {
    if (window.localStorage.getItem(INSTALLED_KEY) === "1") return true;
    const at = Number(window.localStorage.getItem(DISMISS_KEY) ?? 0);
    return at > 0 && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

function rememberDismissal() {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // Private mode etc. — the card simply may show again next visit.
  }
}

function rememberInstalled() {
  try {
    window.localStorage.setItem(INSTALLED_KEY, "1");
  } catch {
    // Ignore — standalone detection still hides the card in the app.
  }
}

function isIosSafari(): boolean {
  const ua = window.navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua);
  // Chrome/Firefox/Edge on iOS cannot add to home screen the same way;
  // only real Safari gets the manual instructions.
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return ios && safari;
}

export function InstallAppPrompt() {
  const [visible, setVisible] = useState(false);
  const [iosMode, setIosMode] = useState(false);
  const deferredPrompt = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    // Register the service worker at root scope on every page and keep
    // it current: check for an update on focus/visibility return.
    // This runs even when the install card itself will not show
    // (installed app, dismissed, preview), so push and updates keep
    // working everywhere.
    let registration: ServiceWorkerRegistration | undefined;
    const checkForUpdate = () => {
      registration?.update().catch(() => {
        // Offline or transient failure — the next focus retries.
      });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") checkForUpdate();
    };
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          registration = reg;
        })
        .catch(() => {
          // Registration failure must never break the page.
        });
      window.addEventListener("focus", checkForUpdate);
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    let timer: number | undefined;
    const showSoon = () => {
      timer = window.setTimeout(() => setVisible(true), 1500);
    };
    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredPrompt.current = event as BeforeInstallPromptEvent;
      showSoon();
    };
    const onAppInstalled = () => {
      rememberInstalled();
      setVisible(false);
    };

    const promptEligible =
      !isStandalone() &&
      new URLSearchParams(window.location.search).get("app") !== "1" &&
      !recentlyDismissed();
    if (promptEligible) {
      window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.addEventListener("appinstalled", onAppInstalled);
      if (isIosSafari()) {
        setIosMode(true);
        showSoon();
      }
    }

    return () => {
      window.removeEventListener("focus", checkForUpdate);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    rememberDismissal();
    setVisible(false);
  };

  const install = async () => {
    const promptEvent = deferredPrompt.current;
    if (!promptEvent) {
      dismiss();
      return;
    }
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    deferredPrompt.current = null;
    if (choice.outcome === "accepted") {
      rememberInstalled();
    } else {
      rememberDismissal();
    }
    setVisible(false);
  };

  return (
    <div className="b2b-install-card" role="dialog" aria-label="Install the Al Bahr app">
      <button
        type="button"
        className="b2b-install-close"
        aria-label="Close"
        onClick={dismiss}
      >
        ×
      </button>
      <img
        className="b2b-install-icon"
        src="/apple-touch-icon.png"
        alt=""
        width={52}
        height={52}
      />
      <div className="b2b-install-copy">
        <strong>Install the Al Bahr app</strong>
        {iosMode ? (
          <p>
            Put the app on your phone: tap the <strong>Share</strong> button
            below, then choose <strong>&ldquo;Add to Home Screen&rdquo;</strong>.
          </p>
        ) : (
          <p>
            Umrah, visit visas, air tickets, GAMCA, jobs abroad, Study in
            Germany and tours — for customers and B2B agents, in one app.
          </p>
        )}
        <div className="b2b-install-actions">
          {!iosMode && (
            <button type="button" className="b2b-btn b2b-btn-gold" onClick={install}>
              Install App
            </button>
          )}
          <button type="button" className="b2b-install-later" onClick={dismiss}>
            Later
          </button>
        </div>
      </div>
    </div>
  );
}
