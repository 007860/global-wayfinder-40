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
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      const normalized = await normalizeCatastrophicSsrResponse(response);
      return rewriteSoft404(request, normalized);
    } catch (error) {
      console.error(error);
      return brandedErrorResponse();
    }
  },
};

// Every public path the app serves (src/routeTree.gen.ts + public files).
// Keep in sync when a route is added — a missing path gets its 200 rewritten
// to a 404 (e.g. /corporate-travel answered 404 until it was added here).
const KNOWN_PATHS = new Set([
  "/",
  "/about",
  "/b2b",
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
function rewriteSoft404(request: Request, response: Response): Response {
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
  if (isKnownPath(pathname)) return response;
  return new Response(response.body, {
    status: 404,
    statusText: "Not Found",
    headers: response.headers,
  });
}
