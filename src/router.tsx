import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { getGlobalStartContext } from "@tanstack/react-start";
import { routeTree } from "./routeTree.gen";

// CSP nonce for this request (src/lib/csp.ts): minted by the request
// middleware in src/start.ts and read back here on the server so
// TanStack stamps it on every script/style/link tag it renders
// (including the streamed hydration scripts) and emits the
// <meta property="csp-nonce"> the client router reads after
// hydration. On the client getGlobalStartContext() is undefined and
// the framework restores the nonce from that meta tag itself.
function readCspNonce(): string | undefined {
  try {
    const context = getGlobalStartContext() as { nonce?: string } | undefined;
    return context?.nonce;
  } catch {
    // Called outside a request (e.g. build-time route generation):
    // no nonce, and no CSP header is emitted for that render either.
    return undefined;
  }
}

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    ssr: { nonce: readCspNonce() },
  });

  return router;
};
