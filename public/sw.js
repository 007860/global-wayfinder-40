/* Al Bahr Horizon Travels — service worker for B2B web-push notifications.
   Handles push display + notification click routing only (no offline cache,
   so the live site is never served stale). */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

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
    data: { url: payload.url || "/b2b" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/b2b";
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
