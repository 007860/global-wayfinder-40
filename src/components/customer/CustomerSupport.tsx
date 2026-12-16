// Slice 4: in-app support chat (customer + admin desk) and reviews.
// No WhatsApp flow — messages stay in the app, tied to the request
// reference. Writes go through RPCs in supabase/customer-app-slice4.sql;
// until that SQL is applied the UI says so honestly instead of faking it.
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Check, MessageCircle, Send, Star } from "lucide-react";
import {
  customerDb,
  SUPPORT_CATEGORY_LABEL,
  fetchAllReviews,
  fetchReview,
  fetchSupportMessages,
  friendlyCustomerError,
  type CustomerRequest,
  type CustomerReview,
  type SupportCategory,
  type SupportMessage,
} from "@/lib/customer";

function Alert({ kind, children }: { kind: "error" | "success" | "info"; children: string }) {
  return (
    <p className={`capp-alert capp-alert-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

function timeLabel(iso: string) {
  return new Date(iso).toLocaleString("en-PK", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function MessageList({
  messages,
  mine,
}: {
  messages: SupportMessage[];
  mine: "customer" | "admin";
}) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);
  if (!messages.length)
    return (
      <p className="capp-muted">No messages yet. Write below — our team replies here in the app.</p>
    );
  return (
    <div className="capp-chat" aria-label="Support messages">
      {messages.map((m) => (
        <div key={m.id} className={`capp-chat-msg${m.sender === mine ? " mine" : ""}`}>
          <span className="capp-chat-meta">
            {m.sender === "admin" ? "Al-Bahr Team" : "You"} · {SUPPORT_CATEGORY_LABEL[m.category]} ·{" "}
            {timeLabel(m.created_at)}
            {m.sender === mine && m.read_at ? " · Seen" : ""}
          </span>
          <p>{m.body}</p>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}

/* ---------------- Customer support chat ---------------- */
export function SupportChat({
  request,
  initialCategory = "general",
}: {
  request: CustomerRequest;
  initialCategory?: SupportCategory;
}) {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [category, setCategory] = useState<SupportCategory>(initialCategory);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => setCategory(initialCategory), [initialCategory]);

  const load = useCallback(async () => {
    try {
      setMessages(await fetchSupportMessages(request.id));
      setUnavailable(false);
      void customerDb.rpc("mark_support_read", { p_request_id: request.id });
    } catch {
      setUnavailable(true);
    }
  }, [request.id]);
  useEffect(() => {
    void load();
  }, [load]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (busy || !body.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { error: err } = await customerDb.rpc("customer_send_support_message", {
        p_request_id: request.id,
        p_category: category,
        p_body: body.trim(),
      });
      if (err) throw err;
      setBody("");
      setNotice("Message sent. Our team will reply here in the app.");
      await load();
    } catch (err) {
      setError(friendlyCustomerError(err, "Message could not be sent. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="capp-card capp-form" id="capp-support" aria-label="Support chat">
      <div>
        <span className="capp-eyebrow">Support · {request.reference}</span>
        <h3 className="capp-h3">
          <MessageCircle size={18} /> Message Al-Bahr in the app
        </h3>
        <p className="capp-note">
          Your trip details are attached automatically with reference {request.reference}. In a life
          emergency, call local emergency services first (Saudi Arabia: 911).
        </p>
      </div>
      {unavailable ? (
        <Alert kind="info">
          In-app support chat is being switched on. Please check again shortly.
        </Alert>
      ) : (
        <MessageList messages={messages} mine="customer" />
      )}
      <form className="capp-form" onSubmit={send}>
        <label className="capp-field">
          <span>Topic</span>
          <select
            className="capp-input"
            value={category}
            onChange={(e) => setCategory(e.target.value as SupportCategory)}
          >
            {(Object.keys(SUPPORT_CATEGORY_LABEL) as SupportCategory[]).map((c) => (
              <option key={c} value={c}>
                {SUPPORT_CATEGORY_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
        <label className="capp-field">
          <span>Your message</span>
          <textarea
            className="capp-input"
            rows={3}
            maxLength={2000}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write your question or problem…"
          />
        </label>
        <button className="capp-btn-primary" disabled={busy || !body.trim()}>
          <Send size={16} /> {busy ? "Sending…" : "Send Message"}
        </button>
      </form>
      <button type="button" className="capp-btn-outline capp-btn-small" onClick={() => void load()}>
        Refresh Messages
      </button>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
    </section>
  );
}

/* ---------------- Customer review (welcome home) ---------------- */
export function ReviewForm({ request }: { request: CustomerRequest }) {
  const [existing, setExisting] = useState<CustomerReview | null>(null);
  const [rating, setRating] = useState(5);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    void fetchReview(request.id)
      .then((r) => {
        if (r) {
          setExisting(r);
          setRating(r.rating);
          setBody(r.body ?? "");
        }
      })
      .catch(() => undefined);
  }, [request.id]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { error: err } = await customerDb.rpc("customer_submit_review", {
        p_request_id: request.id,
        p_rating: rating,
        p_body: body.trim() || null,
      });
      if (err) throw err;
      setNotice("Jazakumullah khairan! Your review has been received.");
      setExisting(await fetchReview(request.id).catch(() => existing));
    } catch (err) {
      setError(friendlyCustomerError(err, "Review could not be submitted."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="capp-form" onSubmit={submit} aria-label="Your review">
      <h3 className="capp-h3">How was your journey?</h3>
      <div className="capp-stars" role="radiogroup" aria-label="Star rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            className={n <= rating ? "on" : ""}
            onClick={() => setRating(n)}
          >
            <Star size={32} fill={n <= rating ? "currentColor" : "none"} />
          </button>
        ))}
      </div>
      <label className="capp-field">
        <span>Write a few words (optional)</span>
        <textarea
          className="capp-input"
          rows={3}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="How was your journey with Al-Bahr?"
        />
      </label>
      <button className="capp-btn-primary" disabled={busy}>
        {busy ? "Submitting…" : existing ? "Update Review" : "Submit Review"}
      </button>
      {existing ? (
        <p className="capp-hint">
          <Check size={14} /> Review received ({existing.rating} stars). Thank you for trusting
          Al-Bahr.
        </p>
      ) : null}
      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
    </form>
  );
}

/* ---------------- Admin: support desk + review view ---------------- */
export function AdminSupportDesk({ request }: { request: CustomerRequest }) {
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [review, setReview] = useState<CustomerReview | null>(null);

  const load = useCallback(async () => {
    try {
      setMessages(await fetchSupportMessages(request.id));
      setUnavailable(false);
      void customerDb.rpc("mark_support_read", { p_request_id: request.id });
    } catch {
      setUnavailable(true);
    }
    setReview(await fetchReview(request.id).catch(() => null));
  }, [request.id]);
  useEffect(() => {
    void load();
  }, [load]);

  const unread = messages.filter((m) => m.sender === "customer" && !m.read_at).length;

  async function reply(e: FormEvent) {
    e.preventDefault();
    if (busy || !body.trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const { error: err } = await customerDb.rpc("admin_reply_support_message", {
        p_request_id: request.id,
        p_body: body.trim(),
      });
      if (err) throw err;
      setBody("");
      setNotice("Reply sent — customer sees it in the app.");
      await load();
    } catch (err) {
      setError(friendlyCustomerError(err, "Reply could not be sent."));
    } finally {
      setBusy(false);
    }
  }

  async function setReviewStatus(status: CustomerReview["status"]) {
    if (!review || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { error: err } = await customerDb.rpc("admin_set_review_status", {
        p_review_id: review.id,
        p_status: status,
      });
      if (err) throw err;
      setNotice(`Review marked ${status}.`);
      await load();
    } catch (err) {
      setError(friendlyCustomerError(err, "Review status could not be changed."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="capp-form">
      <h3 className="capp-h2">
        Support desk{" "}
        {unread ? <span className="capp-chip capp-chip-red">{unread} unread</span> : null}
      </h3>
      <p className="capp-note">
        In-app chat for {request.reference}. Replies appear in the customer's app — no WhatsApp
        needed.
      </p>
      {unavailable ? (
        <Alert kind="info">
          Support chat tables are not switched on yet (apply supabase/customer-app-slice4.sql after
          merge).
        </Alert>
      ) : (
        <MessageList messages={messages} mine="admin" />
      )}
      <form className="capp-form" onSubmit={reply}>
        <label className="capp-field">
          <span>Reply to customer</span>
          <textarea
            className="capp-input"
            rows={3}
            maxLength={2000}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Assalam-o-Alaikum, thank you for your message…"
          />
        </label>
        <button className="capp-btn-primary" disabled={busy || !body.trim()}>
          <Send size={16} /> {busy ? "Sending…" : "Send Reply"}
        </button>
      </form>
      <button type="button" className="capp-btn-outline capp-btn-small" onClick={() => void load()}>
        Refresh Messages
      </button>

      <h3 className="capp-h3">Customer review</h3>
      {review ? (
        <div className="capp-doc-row">
          <span>
            {"★".repeat(review.rating)}
            {"☆".repeat(5 - review.rating)} · {timeLabel(review.created_at)}
          </span>
          {review.body ? <p className="capp-note">“{review.body}”</p> : null}
          <span
            className={`capp-chip ${
              review.status === "published"
                ? "capp-chip-green"
                : review.status === "hidden"
                  ? "capp-chip-red"
                  : "capp-chip-gold"
            }`}
          >
            {review.status}
          </span>
          <div className="capp-doc-actions">
            <button
              type="button"
              className="capp-btn-outline capp-btn-small"
              disabled={busy || review.status === "published"}
              onClick={() => void setReviewStatus("published")}
            >
              Publish
            </button>
            <button
              type="button"
              className="capp-btn-outline capp-btn-small"
              disabled={busy || review.status === "hidden"}
              onClick={() => void setReviewStatus("hidden")}
            >
              Hide
            </button>
          </div>
          <p className="capp-hint">
            Publishing here only marks it approved; showing reviews on the public website is a
            separate owner decision.
          </p>
        </div>
      ) : (
        <p className="capp-muted">No review yet — it opens for the customer after the trip.</p>
      )}
      {error ? <Alert kind="error">{error}</Alert> : null}
      {notice ? <Alert kind="success">{notice}</Alert> : null}
    </div>
  );
}

/** Admin overview of the latest reviews across requests. */
export function AdminReviewsOverview() {
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  useEffect(() => {
    void fetchAllReviews()
      .then(setReviews)
      .catch(() => undefined);
  }, []);
  if (!reviews.length) return null;
  const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
  return (
    <section className="capp-card capp-form" aria-label="Latest reviews">
      <h3 className="capp-h3">
        Latest reviews · {avg.toFixed(1)} average ({reviews.length})
      </h3>
      {reviews.slice(0, 5).map((r) => (
        <p className="capp-note" key={r.id}>
          {"★".repeat(r.rating)}
          {"☆".repeat(5 - r.rating)} {r.body ? `“${r.body}”` : ""}{" "}
          <span className="capp-chip capp-chip-gold">{r.status}</span>
        </p>
      ))}
    </section>
  );
}
