import { createStart, createMiddleware } from "@tanstack/react-start";
import { attachSupabaseAuth } from "@/integrations/supabase/auth-attacher";
import { renderErrorPage } from "./lib/error-page";
import { buildContentSecurityPolicy, generateCspNonce } from "./lib/csp";

// Per-request CSP nonce (see src/lib/csp.ts). Minted for every
// request, handed to the router through the global start context
// (src/router.tsx reads it via getGlobalStartContext), and the
// matching policy header is set on HTML responses so script-src can
// drop 'unsafe-inline'. Non-HTML responses (server functions, API
// routes) and routes that set their own CSP (Voucher Studio) are
// left alone. The header is production-only: Vite dev/HMR needs
// inline scripts and a websocket the policy would block.
const cspMiddleware = createMiddleware().server(async ({ next }) => {
  const nonce = generateCspNonce();
  const result = await next({ context: { nonce } });
  const response = result.response;
  const contentType = response.headers.get("content-type") ?? "";
  if (
    import.meta.env.PROD &&
    contentType.includes("text/html") &&
    !response.headers.has("content-security-policy")
  ) {
    const headers = new Headers(response.headers);
    headers.set("Content-Security-Policy", buildContentSecurityPolicy(nonce));
    return {
      ...result,
      response: new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      }),
    };
  }
  return result;
});

const errorMiddleware = createMiddleware().server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

export const startInstance = createStart(() => ({
  requestMiddleware: [cspMiddleware, errorMiddleware],
  functionMiddleware: [attachSupabaseAuth],
}));
