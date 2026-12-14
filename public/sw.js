/* Al Bahr Horizon Travels — service worker for B2B web-push notifications.
   Handles push display + notification click routing only (no offline cache,
   so the live site is never served stale). */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Notification click targets are allowlisted (audit minor 7): only
// same-origin /b2b paths may be opened, whatever the payload says.
// Anything else (external URL, other path, malformed) falls back to /b2b,
// so a forged/compromised push payload can never route a tap off-site.
function safeNotificationUrl(rawUrl) {
  try {
    const url = new URL(rawUrl || "/b2b", self.location.origin);
    if (
      url.origin === self.location.origin &&
      (url.pathname === "/b2b" || url.pathname.startsWith("/b2b/"))
    ) {
      return url.pathname + url.search + url.hash;
    }
  } catch {
    // Malformed URL — fall through to the default.
  }
  return "/b2b";
}

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "Al Bahr Horizon Travels", body: event.data ? event.data.text() : "" };
  }
  const title = payload.title || "Al Bahr Horizon Travels";
  const options = {
    body: payload.body || "",
    icon: "/apple-touch-icon.png",
    badge: "/favicon-32x32.png",
    tag: payload.tag || "al-bahr-b2b",
    renotify: true,
    data: { url: safeNotificationUrl(payload.url) },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = safeNotificationUrl(
    event.notification.data && event.notification.data.url,
  );
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          const clientUrl = new URL(client.url);
          if (clientUrl.origin === self.location.origin && "focus" in client) {
            if ("navigate" in client && clientUrl.pathname !== targetUrl) {
              client.navigate(targetUrl).catch(() => undefined);
            }
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});
