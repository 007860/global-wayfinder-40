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
import { b2bDb } from "@/lib/b2b";

// Public half of the VAPID keypair — safe to ship in client code. The
// private half lives only in the Vercel env var VAPID_PRIVATE_KEY.
export const VAPID_PUBLIC_KEY =
  "BEkYOTB7l7MQTdQjdbWFtRMSCvd2OrSu4EmSM5HvhfXL1hGvxpKyRi7RMJExiUWik2esypldNBuDHC1nTHEi-Qo";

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
      return "subscribed";
    }
  } catch {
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
  if (error) throw new Error(error.message);
  return "subscribed";
}

/** Unsubscribe this device and delete its saved subscription row. */
export async function disablePush(): Promise<PushState> {
  if (!pushSupported()) return "unsupported";
  const registration = await getRegistration();
  const subscription = await registration.pushManager.getSubscription();
  if (subscription) {
    const { endpoint } = subscription;
    await subscription.unsubscribe().catch(() => undefined);
    await b2bDb.from("push_subscriptions").delete().eq("endpoint", endpoint);
  }
  return getPushState();
}

/**
 * Fire-and-forget trigger for the server sender after a request is created
 * or a quote is saved. Never blocks or breaks the UI flow — if the sender
 * is not configured yet, the 30-minute reminder cron still covers it.
 */
export function notifyB2B(
  type: "new_request" | "quote",
  requestId: string,
): void {
  void (async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      await fetch("/api/b2b-notify", {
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
    } catch {
      // Notification delivery is best-effort from the client.
    }
  })();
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
