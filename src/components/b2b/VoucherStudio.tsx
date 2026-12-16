import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Official Voucher & Quotation Studio, embedded inside the admin panel.
 *
 * The studio is a self-contained single-file app, but its HTML is NOT
 * bundled into client JS any more (re-audit S1): the public lazy chunk
 * let anyone download the template and forge Al-Bahr-branded vouchers.
 * Instead the document is fetched from GET /api/voucher-studio, which
 * verifies the caller's Supabase JWT server-side and requires an
 * approved admin row (src/lib/voucher-studio.server.ts), then rendered
 * in an iframe via srcDoc exactly as before.
 *
 * Sandbox (audit C3): deliberately NO allow-same-origin, so the studio
 * runs in an opaque origin and its scripts — including the four CDN
 * libraries it loads (now SRI-pinned, re-audit S2) — cannot read the
 * parent page, the Supabase session in localStorage, or the admin DOM
 * (which holds agents' CNIC/NTN).
 *   allow-scripts   — the studio app + CDN libs run.
 *   allow-downloads — PDF export (blob URL + a[download] click) works.
 *   allow-modals    — print dialog / alerts work.
 * Known trade-offs of the opaque origin (verify on preview):
 *   - Save/History used same-origin localStorage; it now throws and is
 *     caught inside the studio, so saved vouchers no longer persist.
 *     A postMessage bridge to the parent would restore it safely.
 *   - navigator.clipboard may be denied for an opaque origin despite
 *     allow="clipboard-write"; the studio falls back to
 *     document.execCommand('copy') on the click gesture.
 *   - Share-PDF's window.open(wa.me) popup is blocked (no allow-popups);
 *     the PDF download + copied summary still happen first. Add
 *     allow-popups (+ allow-popups-to-escape-sandbox) only if the owner
 *     wants the WhatsApp window to open automatically.
 */

const frameStyle: React.CSSProperties = {
  width: "100%",
  height: "calc(100dvh - 240px)",
  minHeight: 560,
  border: "1px solid #dfe5eb",
  borderRadius: 8,
  background: "#f7f8fa",
  display: "block",
};

export default function VoucherStudio() {
  const [studioHtml, setStudioHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const load = useCallback(async () => {
    setError(null);
    setStudioHtml(null);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) {
        setError("Your session has expired. Sign in again to open the Voucher Studio.");
        return;
      }
      // Echo this page's CSP nonce so the server can stamp it onto
      // the studio's script tags: the srcDoc iframe inherits this
      // page's nonce CSP (no 'unsafe-inline', no CDN allowlist), so
      // unstamped studio scripts would be blocked. See
      // src/lib/csp.ts and src/lib/voucher-studio.server.ts.
      const pageNonce = document
        .querySelector('meta[property="csp-nonce"]')
        ?.getAttribute("content");
      const response = await fetch("/api/voucher-studio", {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          ...(pageNonce ? { "x-csp-nonce": pageNonce } : {}),
        },
        cache: "no-store",
      });
      if (!response.ok) {
        setError(
          response.status === 401 || response.status === 403
            ? "Only an approved admin can open the Voucher Studio."
            : "The Voucher Studio could not be loaded. Please try again.",
        );
        return;
      }
      setStudioHtml(await response.text());
    } catch {
      setError("The Voucher Studio could not be loaded. Please try again.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, attempt]);

  if (error) {
    return (
      <div
        style={{
          ...frameStyle,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          padding: 24,
          textAlign: "center",
          color: "#0b2545",
        }}
      >
        <p style={{ margin: 0 }}>{error}</p>
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          style={{
            minHeight: 40,
            padding: "0 18px",
            borderRadius: 8,
            border: "1px solid #d4af37",
            background: "#0b2545",
            color: "#ffffff",
            cursor: "pointer",
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  if (!studioHtml) {
    return (
      <div
        style={{
          ...frameStyle,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#5b6b7d",
        }}
      >
        Loading Voucher Studio…
      </div>
    );
  }

  return (
    <iframe
      title="Al-Bahr Horizon Voucher & Quotation Studio"
      srcDoc={studioHtml}
      sandbox="allow-scripts allow-downloads allow-modals"
      allow="clipboard-write; web-share"
      style={frameStyle}
    />
  );
}
