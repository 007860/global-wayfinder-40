import { useEffect, useRef, useState } from "react";

/**
 * PWA install popup for the B2B portal (user request, 16 Dec 2026):
 * when a client opens /b2b in the browser, offer to install the portal
 * as an app — the same install prompt other non-Play-Store sites show.
 *
 * How it works:
 *  - Registers /sw.js as soon as the portal opens. The service worker
 *    used to be registered only when a partner enabled notifications,
 *    so Chrome never considered the portal installable for new clients
 *    and `beforeinstallprompt` never fired for them.
 *  - Android/desktop Chrome: captures `beforeinstallprompt`, shows a
 *    branded card, and the Install button opens Chrome's native
 *    install dialog.
 *  - iOS Safari has no install prompt API, so the same card shows the
 *    manual steps instead (Share → Add to Home Screen).
 *  - Never shows inside the installed app (standalone display-mode or
 *    iOS navigator.standalone), in the ?app=1 preview, or after the
 *    appinstalled event. Dismissing ("Baad mein" / ×) hides it for
 *    7 days via localStorage so it does not nag on every visit.
 */

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "al-bahr-b2b-install-dismissed-at";
const INSTALLED_KEY = "al-bahr-b2b-app-installed";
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
    if (isStandalone()) return;
    if (new URLSearchParams(window.location.search).get("app") === "1") return;
    if (recentlyDismissed()) return;

    // Register the service worker up front so the portal meets
    // Chrome's installability criteria for every visitor, not only
    // partners who already enabled push notifications.
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Registration failure must never break the portal.
      });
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

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    if (isIosSafari()) {
      setIosMode(true);
      showSoon();
    }

    return () => {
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
    <div className="b2b-install-card" role="dialog" aria-label="Install Al Bahr B2B app">
      <button
        type="button"
        className="b2b-install-close"
        aria-label="Band karein"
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
        <strong>Al Bahr B2B App install karein</strong>
        {iosMode ? (
          <p>
            Portal ko app ki tarah phone par lagayein: neeche{" "}
            <strong>Share</strong> button dabayein, phir{" "}
            <strong>&ldquo;Add to Home Screen&rdquo;</strong> choose karein.
          </p>
        ) : (
          <p>
            Daily rates, requirement desk aur notifications — sab ek tap par,
            bilkul asal app ki tarah.
          </p>
        )}
        <div className="b2b-install-actions">
          {!iosMode && (
            <button type="button" className="b2b-btn b2b-btn-gold" onClick={install}>
              Install App
            </button>
          )}
          <button type="button" className="b2b-install-later" onClick={dismiss}>
            Baad mein
          </button>
        </div>
      </div>
    </div>
  );
}
