import { useEffect, useState } from "react";

/**
 * App-mode detection for the B2B portal.
 *
 * The portal is installed as a PWA (manifest display: standalone,
 * start_url: /b2b). When it runs as the installed app it must look and
 * behave like a native app — no website header/footer, fixed shell,
 * bottom navigation — instead of showing the whole website.
 *
 * App mode is ON when any of these is true:
 *  - `?app=1` in the URL (preview/testing in a normal browser)
 *  - display-mode: standalone (installed PWA on Android/desktop)
 *  - navigator.standalone (installed PWA on iOS Safari)
 *
 * SSR-safe: starts false (server + first paint render the normal
 * website view, so SEO/hydration are untouched), then flips after
 * mount. While app mode is on, `b2b-app-mode` is set on <html> so CSS
 * can lock body scroll and hide the global WhatsApp float.
 */
export function useB2BAppMode(): boolean {
  const [appMode, setAppMode] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const forced = params.get("app") === "1";
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const on = forced || standalone;
    setAppMode(on);
    document.documentElement.classList.toggle("b2b-app-mode", on);
    return () => {
      document.documentElement.classList.remove("b2b-app-mode");
    };
  }, []);

  return appMode;
}
