// B2B Pulse — short-lived daily updates from the Al-Bahr desk to approved
// partners (text + optional picture/video, auto-expires after 1 day or
// 1 week, chosen by the admin per post).
//
// Data: public.b2b_pulse (see b2b-pulse-migration.sql). RLS is the real
// authorization layer: only approved agents/admins can read unexpired
// posts, only admins can write. Media lives in the PRIVATE storage bucket
// "b2b-pulse"; b2b_pulse.media_url stores the object PATH inside that
// bucket (not a public URL) and the UI exchanges it for a short-lived
// signed URL on every load, so an expired post's media cannot be opened
// from an old shared link.
//
// Graceful degradation: until the migration is applied to the live
// database the table/bucket do not exist. Every query/upload here catches
// its error and reports `unavailable`, so the portal/admin show an
// empty/disabled Pulse state instead of crashing.

import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { Clock, ImagePlus, Radio, Send, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { b2bDb, formatDate, friendlyB2BError } from "@/lib/b2b";

export const PULSE_BUCKET = "b2b-pulse";
export const PULSE_IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const PULSE_VIDEO_MAX_BYTES = 25 * 1024 * 1024; // 25 MB
const PULSE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const PULSE_VIDEO_TYPES = ["video/mp4", "video/webm"];
/** Signed media URLs live 1 hour; the feed refreshes (focus/poll/
 *  realtime) well before that and re-mints only when near expiry, so
 *  media never breaks in a long-open session (re-audit B8). */
const SIGNED_URL_TTL_SECONDS = 60 * 60;
const SIGNED_URL_REMINT_BEFORE_MS = 10 * 60 * 1000;
/** Explicit columns + cap (B8): never select("*") unbounded. */
const PULSE_SELECT =
  "id, title, body, media_url, media_type, expires_at, created_at, created_by";
const PULSE_LIMIT = 50;

/** True only while the post is unexpired at `now` (invalid dates hide). */
export function isPulsePostActive(
  post: Pick<B2BPulsePost, "expires_at">,
  now: number = Date.now(),
): boolean {
  const expires = new Date(post.expires_at).getTime();
  return !Number.isNaN(expires) && expires > now;
}

/**
 * Client-side expiry filter (task: expired Pulse must hide even if a
 * stale row / permissive policy returns it, and posts that expire while
 * the app stays open must disappear without a reload).
 */
export function filterActivePulsePosts<T extends Pick<B2BPulsePost, "expires_at">>(
  posts: T[],
  now: number = Date.now(),
): T[] {
  return posts.filter((post) => isPulsePostActive(post, now));
}

/**
 * A ticking clock for Pulse lists: re-renders every 30s (expiry labels)
 * and exactly when the next post expires (so it hides on time).
 */
export function usePulseClock(
  posts: Pick<B2BPulsePost, "expires_at">[],
): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, 30_000);
    const nextExpiry = posts
      .map((post) => new Date(post.expires_at).getTime())
      .filter((ms) => !Number.isNaN(ms) && ms > Date.now())
      .sort((a, b) => a - b)[0];
    const timeout =
      nextExpiry !== undefined
        ? window.setTimeout(
            tick,
            Math.min(Math.max(nextExpiry - Date.now() + 250, 250), 2_147_483_647),
          )
        : undefined;
    return () => {
      window.clearInterval(interval);
      if (timeout !== undefined) window.clearTimeout(timeout);
    };
  }, [posts]);
  return now;
}

export type B2BPulseMediaType = "image" | "video" | "none";

export interface B2BPulsePost {
  id: string;
  title: string;
  body: string | null;
  /** Storage object path inside the private b2b-pulse bucket, or null. */
  media_url: string | null;
  media_type: B2BPulseMediaType;
  expires_at: string;
  created_at: string;
  created_by: string | null;
  /** Short-lived signed URL resolved at load time (not stored). */
  signedUrl: string | null;
}

export interface PulseLoadResult {
  posts: B2BPulsePost[];
  /** True when the table/bucket is not set up yet (or the query failed). */
  unavailable: boolean;
}

/**
 * Signed-URL cache by storage path: refresh polls reuse a still-valid
 * URL (no image/video reload flicker) and re-mint before it expires.
 * Expired posts are filtered out before signing, so no new signed URL
 * is ever minted for expired media from this client.
 */
const signedUrlCache = new Map<string, { url: string; expiresAtMs: number }>();

/**
 * Load unexpired Pulse posts, newest first, with signed media URLs.
 * Never throws: any failure returns { posts: [], unavailable: true }.
 * Expired rows are filtered client-side as well as in the query, so an
 * expired post cannot render even if the DB/policy returns it.
 */
export async function fetchActivePulsePosts(): Promise<PulseLoadResult> {
  try {
    const { data, error } = await b2bDb
      .from("b2b_pulse")
      .select(PULSE_SELECT)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(PULSE_LIMIT);
    if (error) return { posts: [], unavailable: true };

    const posts = filterActivePulsePosts(
      ((data ?? []) as Omit<B2BPulsePost, "signedUrl">[]).map((post) => ({
        ...post,
        signedUrl: null as string | null,
      })),
    );

    const now = Date.now();
    const pathsToSign: string[] = [];
    for (const post of posts) {
      if (!post.media_url) continue;
      const cached = signedUrlCache.get(post.media_url);
      if (cached && cached.expiresAtMs - now > SIGNED_URL_REMINT_BEFORE_MS) {
        post.signedUrl = cached.url;
      } else if (!pathsToSign.includes(post.media_url)) {
        pathsToSign.push(post.media_url);
      }
    }
    if (pathsToSign.length > 0) {
      try {
        const { data: signed } = await supabase.storage
          .from(PULSE_BUCKET)
          .createSignedUrls(pathsToSign, SIGNED_URL_TTL_SECONDS);
        const byPath = new Map<string, string>(
          (signed ?? [])
            .filter(
              (entry): entry is { path: string; signedUrl: string } =>
                Boolean(entry.path && entry.signedUrl),
            )
            .map((entry) => [entry.path, entry.signedUrl]),
        );
        for (const [path, url] of byPath) {
          signedUrlCache.set(path, {
            url,
            expiresAtMs: now + SIGNED_URL_TTL_SECONDS * 1000,
          });
        }
        for (const post of posts) {
          if (post.media_url && !post.signedUrl) {
            post.signedUrl = byPath.get(post.media_url) ?? null;
          }
        }
      } catch {
        // Bucket missing/unreachable: posts still render as text-only.
      }
    }
    return { posts, unavailable: false };
  } catch {
    return { posts: [], unavailable: true };
  }
}

/** "Expires in 3d" / "Expires in 5h" / "Expires in 20m" / "Expired". */
export function pulseExpiryLabel(expiresAt: string, now: number = Date.now()): string {
  const ms = new Date(expiresAt).getTime() - now;
  if (Number.isNaN(ms) || ms <= 0) return "Expired";
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return `Expires in ${Math.max(minutes, 1)}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `Expires in ${hours}h`;
  return `Expires in ${Math.floor(hours / 24)}d`;
}

/* ------------------------------------------------------------------ */
/* Small shared pieces (same pattern as B2BPortal / B2BAdmin)          */
/* ------------------------------------------------------------------ */

function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: ReactNode }) {
  return (
    <div className={`b2b-alert b2b-alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}

function PulseMedia({ post }: { post: B2BPulsePost }) {
  if (!post.signedUrl || post.media_type === "none") return null;
  const mediaStyle = {
    display: "block",
    width: "100%",
    maxHeight: 420,
    objectFit: "contain" as const,
    background: "var(--secondary)",
    borderRadius: 6,
  };
  if (post.media_type === "video") {
    return (
      <video
        style={mediaStyle}
        src={post.signedUrl}
        controls
        playsInline
        preload="metadata"
        aria-label={post.title}
      />
    );
  }
  return <img style={mediaStyle} src={post.signedUrl} alt={post.title} loading="lazy" />;
}

function PulseCard({
  post,
  action,
  now,
}: {
  post: B2BPulsePost;
  action?: ReactNode;
  now?: number;
}) {
  return (
    <article
      className="b2b-card"
      style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0, margin: 0 }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <span className="b2b-pill b2b-pill-category">
          <Radio size={13} aria-hidden="true" /> Pulse · {formatDate(post.created_at)}
        </span>
        <span className="b2b-small b2b-muted">
          <Clock size={13} aria-hidden="true" /> {pulseExpiryLabel(post.expires_at, now)}
        </span>
      </div>
      <PulseMedia post={post} />
      <h3 className="b2b-card-title" style={{ margin: 0, overflowWrap: "anywhere" }}>
        {post.title}
      </h3>
      {post.body ? (
        <p style={{ margin: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{post.body}</p>
      ) : null}
      {action}
    </article>
  );
}

const pulseGridStyle = {
  display: "grid",
  // min(100%, …) keeps one full-width column at 390px — no overflow.
  gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 340px), 1fr))",
  gap: 17,
  alignItems: "start",
} as const;

/* ------------------------------------------------------------------ */
/* Agent feed (B2BPortal "Pulse" tab)                                  */
/* ------------------------------------------------------------------ */

export function PulseFeed({ posts, unavailable }: { posts: B2BPulsePost[]; unavailable: boolean }) {
  // Hide posts the moment they expire, even in a long-open session.
  const now = usePulseClock(posts);
  const activePosts = filterActivePulsePosts(posts, now);
  if (unavailable || activePosts.length === 0) {
    return (
      <div className="b2b-empty">
        <Radio size={30} aria-hidden="true" />
        <h3>No Pulse updates right now</h3>
        <p>
          {unavailable
            ? "Pulse daily updates are being set up by our office. Please check back shortly."
            : "Today's update from our Lahore desk will appear here. Check back soon — new rates, offers and notices are posted here first."}
        </p>
      </div>
    );
  }
  return (
    <div style={pulseGridStyle}>
      {activePosts.map((post) => (
        <PulseCard key={post.id} post={post} now={now} />
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Admin tab (B2BAdmin "Pulse" tab)                                    */
/* ------------------------------------------------------------------ */

type PulseExpiryChoice = "1d" | "1w";

function validatePulseFile(file: File): { mediaType: "image" | "video" } | { error: string } {
  if (PULSE_IMAGE_TYPES.includes(file.type)) {
    if (file.size > PULSE_IMAGE_MAX_BYTES) {
      return { error: "Picture is too large — maximum 5 MB. Please compress it and try again." };
    }
    return { mediaType: "image" };
  }
  if (PULSE_VIDEO_TYPES.includes(file.type)) {
    if (file.size > PULSE_VIDEO_MAX_BYTES) {
      return { error: "Video is too large — maximum 25 MB. Please use a shorter/compressed clip." };
    }
    return { mediaType: "video" };
  }
  return { error: "Only pictures (JPG, PNG, WebP, GIF) or videos (MP4, WebM) can be attached." };
}

export function PulseAdminTab({ createdBy }: { createdBy: string }) {
  const [posts, setPosts] = useState<B2BPulsePost[]>([]);
  const [unavailable, setUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [expiry, setExpiry] = useState<PulseExpiryChoice>("1d");
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    const result = await fetchActivePulsePosts();
    setPosts(result.posts);
    setUnavailable(result.unavailable);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // B8: stay live without a reload — realtime when the table is in the
  // publication, plus focus/visibility and a 60s poll as the fallback
  // (also re-mints signed URLs before they expire). Silent loads never
  // touch the compose form above.
  useEffect(() => {
    const channel = supabase
      .channel("b2b-pulse-admin")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "b2b_pulse" },
        () => void load(true),
      )
      .subscribe();
    const onFocus = () => void load(true);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void load(true);
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void load(true);
    }, 60_000);
    return () => {
      void supabase.removeChannel(channel);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(interval);
    };
  }, [load]);

  const now = usePulseClock(posts);
  const activePosts = filterActivePulsePosts(posts, now);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);

    let mediaType: B2BPulseMediaType = "none";
    if (file) {
      const checked = validatePulseFile(file);
      if ("error" in checked) {
        setError(checked.error);
        return;
      }
      mediaType = checked.mediaType;
    }

    setBusy(true);
    let uploadedPath: string | null = null;
    try {
      if (file) {
        // supabase-js uploads have no progress callback without the TUS
        // resumable client, so show a clear busy state instead.
        setBusyLabel(mediaType === "video" ? "Uploading video… please wait" : "Uploading picture…");
        const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
        uploadedPath = `${new Date().toISOString().slice(0, 10)}/${crypto.randomUUID()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from(PULSE_BUCKET)
          .upload(uploadedPath, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
      }

      setBusyLabel("Publishing Pulse update…");
      const expiresAt = new Date(
        Date.now() + (expiry === "1w" ? 7 : 1) * 24 * 60 * 60 * 1000,
      ).toISOString();
      const { data: inserted, error: insertError } = await b2bDb
        .from("b2b_pulse")
        .insert({
          title: title.trim(),
          body: body.trim() || null,
          media_url: uploadedPath,
          media_type: mediaType,
          expires_at: expiresAt,
          created_by: createdBy,
        })
        .select("id");
      if (insertError) throw insertError;
      if (!inserted || inserted.length === 0) {
        throw new Error(
          "Pulse update was not published — the database did not accept it. Please refresh and try again.",
        );
      }

      setTitle("");
      setBody("");
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setNotice(
        expiry === "1w"
          ? "Pulse update published — approved partners can see it for 1 week."
          : "Pulse update published — approved partners can see it for 1 day.",
      );
      await load();
    } catch (err) {
      // Best-effort cleanup so a failed insert leaves no orphan media.
      if (uploadedPath) {
        void supabase.storage.from(PULSE_BUCKET).remove([uploadedPath]);
      }
      // Friendly errors only (B8) — raw DB/storage messages never reach
      // the admin; our own verified-failure message passes through.
      setError(
        err instanceof Error && err.message.startsWith("Pulse update was not published")
          ? err.message
          : friendlyB2BError(
              err,
              "Pulse update could not be published. Please try again.",
            ),
      );
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  }

  async function handleDelete(post: B2BPulsePost) {
    if (!window.confirm(`Delete Pulse update “${post.title}”? Partners will no longer see it.`)) {
      return;
    }
    setDeletingId(post.id);
    setError(null);
    setNotice(null);
    try {
      const { data: deleted, error: deleteError } = await b2bDb
        .from("b2b_pulse")
        .delete()
        .eq("id", post.id)
        .select("id");
      if (deleteError) throw deleteError;
      // B8: an RLS-blocked 0-row delete must not toast "deleted".
      if (!deleted || deleted.length === 0) {
        throw new Error(
          "Pulse update was not deleted — the database did not accept the change. Please refresh and try again.",
        );
      }
      if (post.media_url) {
        // Best-effort: the row is gone either way; a leftover object is
        // unreachable without a signed URL.
        void supabase.storage.from(PULSE_BUCKET).remove([post.media_url]);
      }
      setNotice("Pulse update deleted.");
      await load(true);
    } catch (err) {
      setError(
        err instanceof Error && err.message.startsWith("Pulse update was not deleted")
          ? err.message
          : friendlyB2BError(err, "Pulse update could not be deleted. Please try again."),
      );
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      <form className="b2b-card b2b-form" onSubmit={handleSubmit}>
        <h3 className="b2b-card-title">
          <Radio size={18} aria-hidden="true" /> Post a Pulse update
        </h3>
        <p className="b2b-muted b2b-small">
          Daily update for approved partners — new rates, offers, seat alerts. It disappears
          automatically when it expires.
        </p>

        {unavailable ? (
          <Alert kind="info">
            Pulse is not set up in the database yet (table/bucket migration pending), so posting is
            disabled. The rest of the admin panel is unaffected.
          </Alert>
        ) : null}

        <div className="b2b-field">
          <label className="b2b-label" htmlFor="b2b-pulse-title">
            Title *
          </label>
          <input
            id="b2b-pulse-title"
            className="b2b-input"
            required
            maxLength={140}
            disabled={unavailable || busy}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Malaysia visa rate dropped — today only"
          />
        </div>

        <div className="b2b-field">
          <label className="b2b-label" htmlFor="b2b-pulse-body">
            Message
          </label>
          <textarea
            id="b2b-pulse-body"
            className="b2b-textarea"
            rows={4}
            maxLength={2000}
            disabled={unavailable || busy}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the update partners should see…"
          />
        </div>

        <div className="b2b-form-grid">
          <div className="b2b-field">
            <label className="b2b-label" htmlFor="b2b-pulse-file">
              Picture or video (optional)
            </label>
            <input
              id="b2b-pulse-file"
              ref={fileInputRef}
              className="b2b-input"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm"
              disabled={unavailable || busy}
              onChange={(e) => {
                const next = e.target.files?.[0] ?? null;
                if (next) {
                  const checked = validatePulseFile(next);
                  if ("error" in checked) {
                    setError(checked.error);
                    setFile(null);
                    e.target.value = "";
                    return;
                  }
                }
                setError(null);
                setFile(next);
              }}
            />
            <p className="b2b-hint">
              <ImagePlus size={13} aria-hidden="true" /> Picture JPG/PNG/WebP/GIF up to 5 MB · Video
              MP4/WebM up to 25 MB.
              {file ? ` Selected: ${file.name}` : ""}
            </p>
          </div>
          <div className="b2b-field">
            <label className="b2b-label" htmlFor="b2b-pulse-expiry">
              Show for *
            </label>
            <select
              id="b2b-pulse-expiry"
              className="b2b-select"
              disabled={unavailable || busy}
              value={expiry}
              onChange={(e) => setExpiry(e.target.value as PulseExpiryChoice)}
            >
              <option value="1d">1 day (daily update)</option>
              <option value="1w">1 week</option>
            </select>
            <p className="b2b-hint">After this, partners stop seeing it automatically.</p>
          </div>
        </div>

        {error ? <Alert kind="error">{error}</Alert> : null}
        {notice ? <Alert kind="success">{notice}</Alert> : null}
        <button
          type="submit"
          className="b2b-btn b2b-btn-gold"
          disabled={unavailable || busy || !title.trim()}
        >
          <Send size={15} aria-hidden="true" />{" "}
          {busy ? busyLabel || "Publishing…" : "Publish Pulse Update"}
        </button>
      </form>

      <section aria-label="Active Pulse updates">
        <h3 className="b2b-card-title" style={{ marginBottom: 14 }}>
          Active Pulse updates{activePosts.length > 0 ? ` (${activePosts.length})` : ""}
        </h3>
        {loading ? (
          <p className="b2b-muted b2b-small">Loading Pulse updates…</p>
        ) : activePosts.length === 0 ? (
          <div className="b2b-empty">
            <Radio size={30} aria-hidden="true" />
            <h3>No active Pulse updates</h3>
            <p>
              {unavailable
                ? "Pulse will appear here once the database setup is applied."
                : "Publish today's update above and approved partners will see it in their portal."}
            </p>
          </div>
        ) : (
          <div style={pulseGridStyle}>
            {activePosts.map((post) => (
              <PulseCard
                key={post.id}
                post={post}
                now={now}
                action={
                  <button
                    type="button"
                    className="b2b-btn b2b-btn-danger b2b-btn-sm"
                    style={{ alignSelf: "flex-start" }}
                    disabled={deletingId === post.id}
                    onClick={() => void handleDelete(post)}
                  >
                    <Trash2 size={14} aria-hidden="true" />{" "}
                    {deletingId === post.id ? "Deleting…" : "Delete"}
                  </button>
                }
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
