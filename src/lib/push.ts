// B2B web-push notifications — client helpers.
//
// Flow: register /sw.js → ask Notification permission → subscribe with the
// VAPID public key → save the subscription in public.push_subscriptions
// (RLS: users manage only their own rows). The server sender
// (src/lib/b2b-notify.server.ts) reads subscriptions with the service role
// and delivers pushes; reminders run from an external cron.
//
// iPhone/iPad: Safari only allows web push for sites added to the Home
// Screen (iOS 16.4+). getPushState() reports "ios-needs-install" so the UI
// can show the Add-to-Home-Screen steps instead of a dead button.

import { supabase } from "@/integrations/supabase/client";
import { b2bDb, friendlyB2BError } from "@/lib/b2b";
import { VAPID_PUBLIC_KEY } from "@/lib/vapid";

// Re-exported for existing importers. The key itself lives in
// src/lib/vapid.ts — the single source of truth (audit minor 6); the
// Vercel VAPID_PUBLIC_KEY env var used by the server sender must match
// it exactly.
export { VAPID_PUBLIC_KEY };

export type PushState =
  | "unsupported"
  | "ios-needs-install"
  | "denied"
  | "subscribed"
  | "default";

function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  // iPadOS 13+ reports a Mac UA but has touch points.
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

async function getRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  return navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

/** Current push state for the enable-notifications UI. */
export async function getPushState(): Promise<PushState> {
  if (typeof window === "undefined") return "unsupported";
  if (isIosDevice() && !isStandalone()) return "ios-needs-install";
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  try {
    const registration = await getRegistration();
    const subscription = await registration.pushManager.getSubscription();
    if (subscription && Notification.permission === "granted") {
      // The device subscription only counts as ON if its saved row belongs
      // to the currently signed-in user (M12) — on a shared device the row
      // may still point at the previous user. RLS hides other users' rows,
      // so a missing row also means "not subscribed for this user".
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return "default";
      const { data: row, error } = await b2bDb
        .from("push_subscriptions")
        .select("id")
        .eq("endpoint", subscription.endpoint)
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) console.error("[b2b-push] subscription ownership check failed", error);
      return row ? "subscribed" : "default";
    }
  } catch (err) {
    console.error("[b2b-push] getPushState failed", err);
    // Registration can fail in odd contexts; fall through to "default".
  }
  return "default";
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return "";
  const bytes = new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/**
 * Ask permission, subscribe this device, and save the subscription for the
 * signed-in user. Returns the resulting state ("subscribed" on success).
 */
export async function enablePush(agentId?: string | null): Promise<PushState> {
  if (isIosDevice() && !isStandalone()) return "ios-needs-install";
  if (!pushSupported()) return "unsupported";

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return permission === "denied" ? "denied" : "default";
  }

  const registration = await getRegistration();
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
    });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again, then enable notifications.");

  const { error } = await b2bDb.from("push_subscriptions").upsert(
    {
      user_id: user.id,
      agent_id: agentId ?? null,
      endpoint: subscription.endpoint,
      p256dh: arrayBufferToBase64Url(subscription.getKey("p256dh")),
      auth: arrayBufferToBase64Url(subscription.getKey("auth")),
      user_agent: navigator.userAgent.slice(0, 500),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );
  if (error) {
    throw new Error(
      friendlyB2BError(error, "Notifications could not be enabled. Please try again."),
    );
  }
  return "subscribed";
}

/** Unsubscribe this device and delete its saved subscription row.
 *  The row is deleted first, while the user is still signed in and RLS
 *  allows it; errors are logged, never silently swallowed (M7/M12). */
export async function disablePush(): Promise<PushState> {
  if (!pushSupported()) return "unsupported";
  try {
    const registration = await getRegistration();
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const { endpoint } = subscription;
      const { error } = await b2bDb
        .from("push_subscriptions")
        .delete()
        .eq("endpoint", endpoint);
      if (error) console.error("[b2b-push] subscription row delete failed", error);
      await subscription.unsubscribe().catch((err) => {
        console.error("[b2b-push] unsubscribe failed", err);
      });
    }
  } catch (err) {
    console.error("[b2b-push] disablePush failed", err);
  }
  return getPushState();
}

/**
 * Sign out of the B2B portal: remove this device's push subscription
 * first so a shared/sold device stops receiving B2B pushes with agency
 * names on the lock screen (M12), then end the Supabase session.
 */
export async function signOutB2B(): Promise<void> {
  await disablePush().catch((err) => {
    console.error("[b2b-push] push cleanup on sign-out failed", err);
  });
  const { error } = await supabase.auth.signOut();
  if (error) console.error("[b2b] sign-out failed", error);
}

/**
 * Client-side notify throttle (re-audit B7): the same type+request is
 * triggered at most once per 30 minutes from this tab, so double-taps,
 * re-renders or a replayed submit handler cannot re-push. The server
 * enforces the real cooldown/caps; this just avoids pointless calls.
 * Callers may pass a dedupeKey identifying the exact quote saved, so a
 * genuinely changed quote still notifies at once while a replay of the
 * same quote does not.
 */
const NOTIFY_CLIENT_COOLDOWN_MS = 30 * 60 * 1000;
const notifySentAt = new Map<string, number>();

/**
 * Fire-and-forget trigger for the server sender after a request is created
 * or a quote is saved. Never blocks or breaks the UI flow — if the sender
 * is not configured yet, the 30-minute reminder cron still covers it.
 */
export function notifyB2B(
  type: "new_request" | "quote",
  requestId: string,
  dedupeKey?: string,
): void {
  const key = `${type}:${requestId}:${dedupeKey ?? ""}`;
  const now = Date.now();
  const last = notifySentAt.get(key);
  if (last !== undefined && now - last < NOTIFY_CLIENT_COOLDOWN_MS) return;
  notifySentAt.set(key, now);
  if (notifySentAt.size > 100) {
    for (const [k, at] of notifySentAt) {
      if (now - at >= NOTIFY_CLIENT_COOLDOWN_MS) notifySentAt.delete(k);
    }
  }
  void (async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      const response = await fetch("/api/b2b-notify", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token
            ? { Authorization: `Bearer ${session.access_token}` }
            : {}),
        },
        body: JSON.stringify({ type, requestId }),
        keepalive: true,
      });
      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        console.error(
          `[b2b-push] notify ${type} failed: HTTP ${response.status}`,
          detail.slice(0, 300),
        );
      }
    } catch (err) {
      // Notification delivery is best-effort from the client, but failures
      // are logged so they are diagnosable instead of silent (M7).
      console.error(`[b2b-push] notify ${type} failed`, err);
    }
  })();
}

/**
 * Listen for service-worker notification clicks that landed on this
 * page (minor 15): the SW focuses the tab and posts the target URL
 * instead of navigating/reloading, so in-progress forms survive.
 * The handler receives the parsed same-origin /b2b URL. Returns cleanup.
 */
export function onB2BNotificationClick(
  handler: (url: URL) => void,
): () => void {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return () => undefined;
  }
  const listener = (event: MessageEvent) => {
    const data = event.data as { type?: string; url?: string } | null;
    if (!data || data.type !== "b2b-notification-click" || !data.url) return;
    try {
      const url = new URL(data.url, window.location.origin);
      if (
        url.origin === window.location.origin &&
        (url.pathname === "/b2b" || url.pathname.startsWith("/b2b/"))
      ) {
        handler(url);
      }
    } catch {
      // Malformed message — ignore.
    }
  };
  navigator.serviceWorker.addEventListener("message", listener);
  return () => navigator.serviceWorker.removeEventListener("message", listener);
}

/** Short two-tone beep for in-app realtime alerts (no audio file needed). */
export function playNotificationBeep(): void {
  try {
    const AudioCtor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    const notes: [number, number][] = [
      [880, 0],
      [1318.5, 0.16],
    ];
    for (const [frequency, offset] of notes) {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.3);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(ctx.currentTime + offset);
      oscillator.stop(ctx.currentTime + offset + 0.32);
    }
    window.setTimeout(() => void ctx.close().catch(() => undefined), 700);
  } catch {
    // Audio is a nicety; never let it break the dashboard.
  }
}
