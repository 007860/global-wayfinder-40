// Client helper for POST /api/auth-email (see auth-email.server.ts).
//
// Returns how the code email was handled:
// - "resend":   code emailed from no-reply@albahrtravels.com via
//               Resend; go straight to the OTP entry screen.
// - "generic":  nothing distinguishable was sent (duplicate signup
//               or unknown email); show a neutral message that does
//               not reveal whether the account exists. For recovery
//               the OTP screen is still shown with neutral wording.
// - "fallback": feature flag off / Resend key not configured /
//               route unreachable — caller runs the previous direct
//               Supabase flow (signUp, resetPasswordForEmail,
//               auth.resend) exactly as before this PR.
// - "rate_limited": too many requests; ask the user to wait.
//
// The code itself never passes through the browser.

export type AuthEmailResult = "resend" | "generic" | "fallback" | "rate_limited";

export async function requestAuthEmail(input: {
  action: "signup" | "recovery" | "resend-signup";
  email: string;
  password?: string;
  data?: Record<string, string>;
}): Promise<AuthEmailResult> {
  try {
    const res = await fetch("/api/auth-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (res.status === 429) return "rate_limited";
    if (!res.ok) return "fallback";
    const body = (await res.json()) as { mode?: string };
    if (body.mode === "resend" || body.mode === "generic" || body.mode === "fallback") {
      return body.mode;
    }
    return "fallback";
  } catch {
    return "fallback";
  }
}
