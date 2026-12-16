import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => ((m as { default?: ServerEntry }).default ?? (m as unknown as ServerEntry)),
    );
  }
  return serverEntryPromise;
}

function brandedErrorResponse(): Response {
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isCatastrophicSsrErrorBody(body: string, responseStatus: number): boolean {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return false;
  }

  if (!payload || Array.isArray(payload) || typeof payload !== "object") {
    return false;
  }

  const fields = payload as Record<string, unknown>;
  const expectedKeys = new Set(["message", "status", "unhandled"]);
  if (!Object.keys(fields).every((key) => expectedKeys.has(key))) {
    return false;
  }

  return (
    fields.unhandled === true &&
    fields.message === "HTTPError" &&
    (fields.status === undefined || fields.status === responseStatus)
  );
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isCatastrophicSsrErrorBody(body, response.status)) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return brandedErrorResponse();
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const caseRedirect = redirectCaseVariant(request);
      if (caseRedirect) return caseRedirect;
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      return withPrivateHtmlCache(request, await rewriteSoft404(request, normalized));
    } catch (error) {
      console.error(error);
      return brandedErrorResponse();
    }
  },
};


// HTML is never shared-cached. Public pages used to get a 60s CDN
// cache (re-audit P4 TTFB), but every HTML response now carries a
// per-request CSP nonce (src/lib/csp.ts): serving one visitor's
// nonced page to the next visitor would publish a known nonce and
// defeat script-src nonce protection. The TTFB cost is accepted —
// DB-backed pages pay their loader round-trip per visitor again —
// until/unless nonce-free prerendering with hashed inline scripts
// replaces this.
function withPrivateHtmlCache(request: Request, response: Response): Response {
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  if (response.status !== 200) return response;
  if (!(response.headers.get("content-type") ?? "").includes("text/html")) return response;
  if (response.headers.has("set-cookie")) return response;
  let pathname: string;
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    return response;
  }
  // API documents (Voucher Studio) set their own no-store header;
  // every other HTML page — public and B2B alike — carries the
  // per-request nonce and must stay out of shared caches.
  if (pathname.startsWith("/api/") || pathname.startsWith("/_")) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set(
    "Cache-Control",
    "private, no-store",
  );
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

// Every public path the app serves (src/routeTree.gen.ts + public files).
// Keep in sync when a route is added — a missing path gets its 200 rewritten
// to a 404 (e.g. /corporate-travel answered 404 until it was added here).
const KNOWN_PATHS = new Set([
  "/",
  "/about",
  "/app",
  "/b2b",
  "/b2b/admin",
  "/blogs",
  "/contact",
  "/corporate-travel",
  "/countries",
  "/jobs",
  "/jobs/albania",
  "/jobs/poland",
  "/jobs/turkey",
  "/medical-appointments",
  "/privacy",
  "/sitemap.xml",
  // Authenticated API document (approved-admin JWT); returns HTML, so it
  // must be a known path or the soft-404 rewrite below 404s it.
  "/api/voucher-studio",
  "/api/turnstile-verify",
  "/study-in-china",
  "/study-in-germany",
  "/study-in-hungary",
  "/study-in-italy",
  "/study-in-south-korea",
  "/study-in-turkey",
  "/umrah-from-bahawalnagar",
  "/umrah-from-islamabad",
  "/umrah-from-lahore",
  "/umrah-from-marla-chowk",
  "/umrah-from-pakpattan",
  "/umrah-from-sahiwal",
  "/umrah-packages",
  "/visit-visas",
  // public/ files (served by the CDN in production, by the static handler locally)
  "/robots.txt",
  "/llms.txt",
  "/manifest.webmanifest",
  "/sw.js",
  "/favicon.ico",
  "/favicon-32x32.png",
  "/apple-touch-icon.png",
  "/logo.png",
  "/logo-og.jpg",
  "/google9dc53b28ea9e3eda.html",
]);

function isKnownPath(pathname: string): boolean {
  const p = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  if (KNOWN_PATHS.has(p)) return true;
  // Dynamic article pages: /blogs/<id> (PR #17) — the id varies per article.
  if (p.startsWith("/blogs/")) return true;
  // TanStack / Vercel internals (server functions, build assets, cron, …)
  if (p.startsWith("/_")) return true;
  if (p.startsWith("/assets/") || p.startsWith("/images/")) return true;
  return false;
}

// The catch-all route (src/routes/$.tsx) renders the branded 404 page but
// the router answers it with a 200 — a soft 404 that Google logs. Throwing
// notFound() in the route fixes the status but renders an empty SSR body
// (the lazy notFoundComponent errors in renderToReadableStream), which is
// worse. So the status is fixed here instead: same branded, noindex body,
// real 404 status. The body stream is passed through untouched, so SSR
// streaming is preserved; only 200 HTML page responses are touched.
// Case variants of known paths (/About, /CONTACT, /Blogs/<id>) 308 to the
// canonical lowercase path instead of 404ing. Only the path casing changes;
// query string and blog-id casing are preserved.
function redirectCaseVariant(request: Request): Response | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  let url: URL;
  try {
    url = new URL(request.url);
  } catch {
    return null;
  }
  const p = url.pathname;
  let canonical: string | null = null;
  if (p !== p.toLowerCase() && KNOWN_PATHS.has(p.toLowerCase())) {
    canonical = p.toLowerCase();
  } else if (/^\/blogs\//i.test(p) && !p.startsWith("/blogs/")) {
    canonical = `/blogs/${p.slice("/blogs/".length)}`;
  }
  if (!canonical || canonical === p) return null;
  url.pathname = canonical;
  return new Response(null, { status: 308, headers: { Location: url.toString() } });
}

async function rewriteSoft404(request: Request, response: Response): Promise<Response> {
  if (response.status !== 200) return response;
  if (request.method !== "GET" && request.method !== "HEAD") return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) return response;
  let pathname: string;
  try {
    pathname = new URL(request.url).pathname;
  } catch {
    return response;
  }
  const notFound = (body: BodyInit | null) =>
    new Response(body, { status: 404, statusText: "Not Found", headers: response.headers });
  // Invalid blog article: /blogs/<id> is a known shape, but the route renders
  // its "Article Not Found" state with a 200. Buffer just this response and
  // rewrite the status when that exact title is present (valid articles keep
  // streaming untouched — well, unbuffered apart from this check).
  if (pathname.startsWith("/blogs/") && pathname.length > "/blogs/".length) {
    if (response.headers.has("content-encoding")) return response;
    const body = await response.text();
    return body.includes("Article Not Found | AL BAHR") ? notFound(body) : new Response(body, response);
  }
  if (isKnownPath(pathname)) return response;
  return notFound(response.body);
}
