// VAPID public key — SINGLE SOURCE OF TRUTH (audit minor 6).
//
// The public half of the web-push keypair is safe to ship in client code,
// so it lives here in the repo instead of being duplicated between a
// hardcoded client copy and a server env var that could silently drift
// apart (divergence = subscriptions created against one key, pushes
// signed with another = silent notification failure).
//
//   * Client (src/lib/push.ts) subscribes with this exact key.
//   * Server sender (src/lib/b2b-notify.server.ts) reads
//     process.env.VAPID_PUBLIC_KEY — that Vercel env var MUST contain
//     this exact value. (Coordinator: the sender can import this
//     constant as its fallback to remove the duplication entirely;
//     it is a pure constant with no browser imports, safe server-side.)
//   * The private half lives ONLY in the Vercel env var
//     VAPID_PRIVATE_KEY — never commit it.
//
// Rotating keys: generate a new pair, update this constant AND the
// Vercel VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY env vars together, then
// redeploy. Existing device subscriptions are bound to the old key and
// will need users to re-enable notifications.
export const VAPID_PUBLIC_KEY =
  "BEkYOTB7l7MQTdQjdbWFtRMSCvd2OrSu4EmSM5HvhfXL1hGvxpKyRi7RMJExiUWik2esypldNBuDHC1nTHEi-Qo";
