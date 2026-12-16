import { useEffect, useRef } from "react";

/**
 * Cloudflare Turnstile widget (bot protection for public forms).
 *
 * Enabled only when VITE_TURNSTILE_SITE_KEY is set at build time
 * (Vercel env — see docs/security-hardening.md). When unset this
 * renders nothing, loads no third-party script, and every form works
 * exactly as before. The matching secret key lives only on the
 * server (TURNSTILE_SECRET_KEY, src/lib/turnstile.server.ts); tokens
 * are single-use, so forms reset the widget after every attempt via
 * the `resetSignal` prop.
 *
 * The api.js script is loaded once per page (explicit render mode)
 * and shared by every widget on the page. CSP allowances for
 * challenges.cloudflare.com (script-src + frame-src) are in
 * src/lib/csp.ts.
 */

export const TURNSTILE_SITE_KEY = (
  import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined
)?.trim();

export const turnstileEnabled = Boolean(TURNSTILE_SITE_KEY);

interface TurnstileApi {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      action?: string;
      theme?: "light" | "dark" | "auto";
      callback: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
      "timeout-callback"?: () => void;
    },
  ) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    __albahrTurnstileOnLoad?: () => void;
  }
}

let apiPromise: Promise<TurnstileApi> | null = null;

function loadTurnstileApi(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise<TurnstileApi>((resolve, reject) => {
    window.__albahrTurnstileOnLoad = () => {
      if (window.turnstile) resolve(window.turnstile);
      else reject(new Error("Turnstile API did not initialise"));
    };
    const script = document.createElement("script");
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__albahrTurnstileOnLoad";
    script.async = true;
    script.defer = true;
    script.onerror = () => {
      apiPromise = null;
      reject(new Error("Turnstile script failed to load"));
    };
    document.head.appendChild(script);
  });
  return apiPromise;
}

export function TurnstileWidget({
  action,
  onToken,
  resetSignal = 0,
  className,
}: {
  /** Must match a server-side action in src/lib/turnstile.server.ts. */
  action: string;
  onToken: (token: string) => void;
  /** Increment after each submit attempt to mint a fresh token. */
  resetSignal?: number;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    if (!turnstileEnabled || !containerRef.current) return;
    let cancelled = false;
    loadTurnstileApi()
      .then((api) => {
        if (cancelled || !containerRef.current) return;
        widgetIdRef.current = api.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY as string,
          action,
          theme: "light",
          callback: (token) => onTokenRef.current(token),
          "expired-callback": () => onTokenRef.current(""),
          "error-callback": () => onTokenRef.current(""),
          "timeout-callback": () => onTokenRef.current(""),
        });
      })
      .catch((error) => {
        // Widget could not load (offline, blocker): leave the token
        // empty; the form tells the user to retry or use WhatsApp.
        console.error("[turnstile] widget failed to load", error);
        onTokenRef.current("");
      });
    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Widget already gone (e.g. container unmounted first).
        }
        widgetIdRef.current = null;
      }
    };
    // action is fixed per form instance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (resetSignal === 0) return;
    onTokenRef.current("");
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
      } catch {
        // Ignore: a fresh token arrives via the callback, or the
        // empty token makes the form ask for a retry.
      }
    }
  }, [resetSignal]);

  if (!turnstileEnabled) return null;
  return (
    <div
      ref={containerRef}
      className={className}
      style={{ minHeight: 65 }}
      aria-label="Security check"
    />
  );
}

/**
 * Verify a token via POST /api/turnstile-verify before an action that
 * happens outside our server (Supabase auth, wa.me navigation).
 * Returns true when Turnstile is disabled. Lead forms that submit to
 * our own server functions do NOT use this — they send the token with
 * the submission and the server verifies it there (tokens are
 * single-use, so a token must be verified exactly once).
 */
export async function verifyTurnstileTokenClient(token: string, action: string): Promise<boolean> {
  if (!turnstileEnabled) return true;
  if (!token) return false;
  try {
    const response = await fetch("/api/turnstile-verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, action }),
    });
    if (!response.ok) return false;
    const result = (await response.json()) as { ok?: boolean };
    return result.ok === true;
  } catch {
    return false;
  }
}

export const TURNSTILE_REQUIRED_MESSAGE =
  "Please complete the security check below, then try again.";
export const TURNSTILE_FAILED_MESSAGE =
  "Security check failed or expired. Please complete it again and retry — or message us on WhatsApp.";
