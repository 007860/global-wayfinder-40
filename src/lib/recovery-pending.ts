// Password-recovery gate shared by every app shell.
//
// A recovery link / recovery OTP creates a real Supabase session
// BEFORE the new password is set. That session must never open a
// dashboard (customer, agent or admin) — the set-password screen is
// the only way forward. The shells check this helper before any
// role recognition or dashboard render:
//
//  - reset links land with type=recovery in the hash/search;
//  - a verified recovery OTP sets the session-storage flag before
//    the session appears (see B2BPortal OTP_RECOVERY_FLAG).
//
// When the new password is saved, the set-password screen clears the
// flag and fires PASSWORD_SET_EVENT so role recognition can run.

export const OTP_RECOVERY_FLAG = "b2b-otp-recovery-pending";
export const PASSWORD_SET_EVENT = "albahr:password-set";

export function isRecoveryPending(): boolean {
  if (typeof window === "undefined") return false;
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const search = new URLSearchParams(window.location.search);
  if (hash.get("type") === "recovery" || search.get("type") === "recovery") {
    return true;
  }
  try {
    return window.sessionStorage.getItem(OTP_RECOVERY_FLAG) === "1";
  } catch {
    return false;
  }
}

export function markRecoveryPending() {
  try {
    window.sessionStorage.setItem(OTP_RECOVERY_FLAG, "1");
  } catch {
    // Session storage unavailable — the type=recovery URL check and
    // the PASSWORD_RECOVERY auth event still gate the shells.
  }
}

export function clearRecoveryPending() {
  try {
    window.sessionStorage.removeItem(OTP_RECOVERY_FLAG);
  } catch {
    // Ignore — nothing else to clean up.
  }
  window.dispatchEvent(new Event(PASSWORD_SET_EVENT));
}
