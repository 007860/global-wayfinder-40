/* Al Bahr Horizon Travels — service worker for the unified app (/app).
   Handles push display + notification click routing only (no offline cache,
   so the live site/app is never served stale). */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // No cache is ever written; delete any cache a previous worker may
  // have left so nothing stale can be served.
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// Pass-through fetch handler (no respondWith, no caching): older Chrome
// versions require a fetch handler before offering PWA install, and the
// live site must never be served stale from a cache.
self.addEventListener("fetch", () => {});

// Notification click targets are allowlisted (audit minor 7): only
// same-origin unified-app paths (/app, /b2b and their deep links such
// as /b2b/admin?tab=requests) may be opened, whatever the payload
// says. Anything else (external URL, other path, malformed) falls
// back to /app, so a forged/compromised push payload can never route
// a tap off-site.
function safeNotificationUrl(rawUrl) {
  try {
    const url = new URL(rawUrl || "/app", self.location.origin);
    if (
      url.origin === self.location.origin &&
      (url.pathname === "/app" ||
        url.pathname.startsWith("/app/") ||
        url.pathname === "/b2b" ||
        url.pathname.startsWith("/b2b/"))
    ) {
      return url.pathname + url.search + url.hash;
    }
  } catch {
    // Malformed URL — fall through to the default.
  }
  return "/app";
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
    tag: payload.tag || "al-bahr-app",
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
  const targetPath = new URL(targetUrl, self.location.origin).pathname;
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        const sameOrigin = clientList.filter((client) => {
          try {
            return new URL(client.url).origin === self.location.origin;
          } catch {
            return false;
          }
        });
        // Already on the target page (e.g. /app, /b2b typing a
        // requirement, or /b2b/admin): focus + tell the page to switch
        // tab in-app.
        // A full navigate here would reload and wipe half-typed forms
        // (re-audit minor 15) — the old pathname !== targetUrl check
        // almost always navigated because targetUrl carries ?tab=.
        const samePage = sameOrigin.find(
          (client) => new URL(client.url).pathname === targetPath,
        );
        if (samePage && "focus" in samePage) {
          samePage.postMessage({ type: "b2b-notification-click", url: targetUrl });
          return samePage.focus();
        }
        for (const client of sameOrigin) {
          if ("focus" in client) {
            if ("navigate" in client) {
              client.navigate(targetUrl).catch(() => undefined);
            }
            return client.focus();
          }
        }
        return self.clients.openWindow(targetUrl);
      }),
  );
});
