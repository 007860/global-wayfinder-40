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
import { b2bDb, formatDate } from "@/lib/b2b";

export const PULSE_BUCKET = "b2b-pulse";
export const PULSE_IMAGE_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
export const PULSE_VIDEO_MAX_BYTES = 25 * 1024 * 1024; // 25 MB
const PULSE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const PULSE_VIDEO_TYPES = ["video/mp4", "video/webm"];
/** Signed media URLs are re-minted on every load; 1 hour is plenty. */
const SIGNED_URL_TTL_SECONDS = 60 * 60;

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
 * Load unexpired Pulse posts, newest first, with signed media URLs.
 * Never throws: any failure returns { posts: [], unavailable: true }.
 */
export async function fetchActivePulsePosts(): Promise<PulseLoadResult> {
  try {
    const { data, error } = await b2bDb
      .from("b2b_pulse")
      .select("*")
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false });
    if (error) return { posts: [], unavailable: true };

    const posts = ((data ?? []) as Omit<B2BPulsePost, "signedUrl">[]).map((post) => ({
      ...post,
      signedUrl: null as string | null,
    }));

    const paths = posts.map((post) => post.media_url).filter((path): path is string => !!path);
    if (paths.length > 0) {
      try {
        const { data: signed } = await supabase.storage
          .from(PULSE_BUCKET)
          .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);
        const byPath = new Map(
          (signed ?? [])
            .filter((entry) => entry.signedUrl)
            .map((entry) => [entry.path, entry.signedUrl]),
        );
        for (const post of posts) {
          if (post.media_url) post.signedUrl = byPath.get(post.media_url) ?? null;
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
export function pulseExpiryLabel(expiresAt: string): string {
  const ms = new Date(expiresAt).getTime() - Date.now();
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

function PulseCard({ post, action }: { post: B2BPulsePost; action?: ReactNode }) {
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
          <Clock size={13} aria-hidden="true" /> {pulseExpiryLabel(post.expires_at)}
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
  if (unavailable || posts.length === 0) {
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
      {posts.map((post) => (
        <PulseCard key={post.id} post={post} />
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

  const load = useCallback(async () => {
    setLoading(true);
    const result = await fetchActivePulsePosts();
    setPosts(result.posts);
    setUnavailable(result.unavailable);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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
        if (uploadError) throw new Error(uploadError.message);
      }

      setBusyLabel("Publishing Pulse update…");
      const expiresAt = new Date(
        Date.now() + (expiry === "1w" ? 7 : 1) * 24 * 60 * 60 * 1000,
      ).toISOString();
      const { error: insertError } = await b2bDb.from("b2b_pulse").insert({
        title: title.trim(),
        body: body.trim() || null,
        media_url: uploadedPath,
        media_type: mediaType,
        expires_at: expiresAt,
        created_by: createdBy,
      });
      if (insertError) throw new Error(insertError.message);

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
      setError(
        err instanceof Error
          ? err.message
          : "Pulse update could not be published. Please try again.",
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
      const { error: deleteError } = await b2bDb.from("b2b_pulse").delete().eq("id", post.id);
      if (deleteError) throw new Error(deleteError.message);
      if (post.media_url) {
        // Best-effort: the row is gone either way; a leftover object is
        // unreachable without a signed URL.
        void supabase.storage.from(PULSE_BUCKET).remove([post.media_url]);
      }
      setNotice("Pulse update deleted.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pulse update could not be deleted.");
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
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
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
          Active Pulse updates{posts.length > 0 ? ` (${posts.length})` : ""}
        </h3>
        {loading ? (
          <p className="b2b-muted b2b-small">Loading Pulse updates…</p>
        ) : posts.length === 0 ? (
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
            {posts.map((post) => (
              <PulseCard
                key={post.id}
                post={post}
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
