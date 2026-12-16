// Per-request nonce Content-Security-Policy (security hardening, Dec 2026).
//
// TanStack Router stamps `router.options.ssr.nonce` onto every script,
// style and link tag it renders (head scripts incl. JSON-LD, the
// <Scripts /> body tags and the streamed hydration/dehydration inline
// scripts) and emits it as <meta property="csp-nonce"> so the client
// router reads the same value back after hydration. That lets
// script-src drop 'unsafe-inline' entirely: an injected inline
// <script> has no valid nonce and the browser refuses to run it.
//
// The nonce is minted in request middleware (src/start.ts), passed to
// the router (src/router.tsx), and the matching policy header is set
// on the HTML response there. Consequences that must not regress:
//   - Nonced HTML must NEVER be served from a shared cache: a cached
//     page hands the same nonce to every visitor, and anyone can read
//     it from the page source, which defeats the nonce. Public HTML
//     is therefore `private, no-store` (src/server.ts) — the old
//     60s CDN cache for public pages was removed for this reason.
//   - The policy is emitted by the app, not vercel.json: a static
//     header cannot carry a per-request nonce, and two CSP headers
//     are enforced as their intersection, so the static copy was
//     removed from vercel.json. Static assets (images, sw.js,
//     manifest) are served by the CDN without a CSP header, which is
//     fine — CSP only matters for documents.
//   - The Voucher Studio runs in a sandboxed srcDoc iframe, which
//     inherits this policy. Its inline script (and its four SRI'd
//     CDN scripts) are stamped with the admin page's nonce by
//     /api/voucher-studio (src/lib/voucher-studio.server.ts), so the
//     CDN hosts no longer need to be allowlisted here at all.
//
// style-src keeps 'unsafe-inline' deliberately: the app SSRs inline
// style attributes throughout (React `style={...}`), the Tailwind
// Play CDN inside the Voucher Studio injects a generated <style>
// element at runtime, and toasts/dialogs inject style elements
// client-side. Inline styles cannot execute script; tightening this
// needs a style-attribute refactor, tracked in
// docs/security-hardening.md. script-src-attr 'none' already blocks
// inline event-handler attributes, the script-adjacent risk.

/** 128-bit random nonce, base64url (CSP nonce grammar-safe). */
export function generateCspNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Charset/length gate for a nonce echoed back by the client. */
export const CSP_NONCE_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;

export function buildContentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    // No 'unsafe-inline', no 'unsafe-eval', no CDN host allowlist:
    // same-origin bundles, nonce-stamped framework/voucher scripts,
    // and the Turnstile widget script (loaded only when
    // VITE_TURNSTILE_SITE_KEY is configured; harmless when unused).
    `script-src 'self' 'nonce-${nonce}' https://challenges.cloudflare.com`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    // https: stays for Supabase Storage signed URLs and blog images
    // hosted off-origin; images cannot execute in this context.
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co",
    // Turnstile renders its challenge in an iframe from
    // challenges.cloudflare.com; maps embeds keep their hosts.
    "frame-src 'self' https://maps.google.com https://www.google.com https://challenges.cloudflare.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "media-src 'self' data: blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://wa.me https://api.whatsapp.com",
    "frame-ancestors 'self'",
    "upgrade-insecure-requests",
  ].join("; ");
}
