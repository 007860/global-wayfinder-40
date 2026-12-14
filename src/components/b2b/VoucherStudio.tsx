import studioHtml from "./voucher-studio.html?raw";

/**
 * Official Voucher & Quotation Studio, embedded inside the admin panel.
 *
 * The studio is a self-contained single-file app. It is bundled into the
 * admin JS (lazy-loaded with this component) and rendered in an iframe via
 * srcDoc, so there is no public static URL for it — only a signed-in admin
 * who can open this tab can reach it. (The lazy JS chunk itself is still
 * a public static asset — audit C5; the sandbox below is what protects
 * the admin session, not the bundling.)
 *
 * Sandbox (audit C3): deliberately NO allow-same-origin, so the studio
 * runs in an opaque origin and its scripts — including the four CDN
 * libraries it loads — cannot read the parent page, the Supabase session
 * in localStorage, or the admin DOM (which holds agents' CNIC/NTN).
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
export default function VoucherStudio() {
  return (
    <iframe
      title="Al-Bahr Horizon Voucher & Quotation Studio"
      srcDoc={studioHtml}
      sandbox="allow-scripts allow-downloads allow-modals"
      allow="clipboard-write; web-share"
      style={{
        width: "100%",
        height: "calc(100dvh - 240px)",
        minHeight: 560,
        border: "1px solid #dfe5eb",
        borderRadius: 8,
        background: "#f7f8fa",
        display: "block",
      }}
    />
  );
}
