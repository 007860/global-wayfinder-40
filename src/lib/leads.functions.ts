import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const ExtraSchema = z.object({
  label: z.string().trim().min(1).max(80),
  value: z.string().trim().max(400).default(""),
});

const LeadSchema = z.object({
  first_name: z.string().trim().min(1).max(80),
  last_name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(160).or(z.literal("")).optional().default(""),
  phone: z.string().trim().min(5).max(40),
  residence_country: z.string().trim().max(120).optional().default(""),
  passport_number: z.string().trim().max(40).optional().default(""),
  passport_expiry: z.string().trim().max(20).optional().default(""),
  visa_number: z.string().trim().max(40).optional().default(""),
  visa_expiry: z.string().trim().max(20).optional().default(""),
  message: z.string().trim().max(2000).optional().default(""),
  target_country: z.string().trim().min(1).max(160),
  source_type: z.string().trim().min(1).max(60),
  service_key: z.string().trim().max(20).optional().default(""),
  extras: z.array(ExtraSchema).max(30).optional().default([]),
  // Honeypot (audit M3): hidden form field humans never see or fill.
  // A non-empty value means a bot — the submission is silently dropped.
  company_website: z.string().trim().max(200).optional().default(""),
  // Cloudflare Turnstile token (single-use). Verified in the handler
  // when both Turnstile env keys are configured; ignored (graceful
  // off) otherwise. See src/lib/turnstile.server.ts.
  turnstile_token: z.string().trim().max(2048).optional().default(""),
  turnstile_action: z.enum(["lead", "job-booking"]).optional().default("lead"),
});

type Lead = z.infer<typeof LeadSchema>;

// ---------------------------------------------------------------------------
// Abuse brakes for the public lead endpoints (audit M3). In-memory sliding
// window per client IP: deliberately simple (no new infra) — it resets on
// deploy/cold start and is per-instance, so it blunts floods and spam
// bursts rather than guaranteeing a hard cap. Honeypot fields on the
// forms catch the dumb bots; this catches volume.
// ---------------------------------------------------------------------------
const rateLimitBuckets = new Map<string, number[]>();

async function clientIp(): Promise<string> {
  try {
    const { getRequest } = await import("@tanstack/react-start/server");
    const headers = getRequest().headers;
    // Vercel sets x-forwarded-for / x-real-ip; take the first hop only.
    const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    return forwarded || headers.get("x-real-ip") || "unknown";
  } catch {
    return "unknown";
  }
}

/** True when `key` is within `limit` hits per `windowMs`; records the hit. */
function withinRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const cutoff = now - windowMs;
  const hits = (rateLimitBuckets.get(key) ?? []).filter((t) => t > cutoff);
  if (hits.length >= limit) {
    rateLimitBuckets.set(key, hits);
    return false;
  }
  hits.push(now);
  rateLimitBuckets.set(key, hits);
  // Bound memory: drop the oldest buckets if the map grows unboundedly.
  if (rateLimitBuckets.size > 5000) {
    for (const oldest of rateLimitBuckets.keys()) {
      rateLimitBuckets.delete(oldest);
      if (rateLimitBuckets.size <= 4000) break;
    }
  }
  return true;
}

const LEAD_EMAIL = "al.bahr.medical.appointments@gmail.com";
// Office inbox for Resend lead notifications (audit 20 Dec 2026: the
// Gmail-connector keys are not set in Vercel, so lead email was being
// skipped; RESEND_API_KEY already exists for auth OTP mail).
const OFFICE_EMAIL = "albahrtravelconsultants@gmail.com";
const RESEND_API_URL = "https://api.resend.com/emails";
const RESEND_FROM = "Al Bahr Horizon Travels <no-reply@albahrtravels.com>";
const GMAIL_GATEWAY = "https://connector-gateway.lovable.dev/google_mail/gmail/v1";

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!),
  );
}

function base64Url(buf: Buffer | string) {
  const b = typeof buf === "string" ? Buffer.from(buf, "utf-8") : buf;
  return b.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64(buf: Buffer | string) {
  const b = typeof buf === "string" ? Buffer.from(buf, "utf-8") : buf;
  return b.toString("base64");
}

function dash(v: string | undefined | null) {
  return v && String(v).trim() ? String(v) : "—";
}

function serviceLabel(key: string) {
  switch (key) {
    case "medical": return "Medical Appointment Booking";
    case "visa": return "Visa Appointment Booking";
    case "flight": return "Air Ticket Booking";
    case "hotel": return "Hotel Booking";
    case "jobs": return "Jobs Abroad & Work Permit";
    default: return "General Enquiry";
  }
}

function buildLeadFile(lead: Lead) {
  const ts = new Date().toUTCString();
  const lines = [
    "Al-Bahr Travels & Consultants — Lead Submission",
    "================================================",
    `Submitted              : ${ts}`,
    `Service Type           : ${serviceLabel(lead.service_key || "")}`,
    `Source                 : ${lead.source_type}`,
    `Booking Target         : ${lead.target_country}`,
    "",
    "Client Details",
    "--------------",
    `Client Name            : ${lead.first_name} ${lead.last_name}`,
    `Client Email           : ${lead.email}`,
    `Phone Number           : ${lead.phone}`,
    `Current Residence      : ${dash(lead.residence_country)}`,
    `Passport Number        : ${dash(lead.passport_number)}`,
    `Passport Expiry Date   : ${dash(lead.passport_expiry)}`,
    `Visa Number            : ${dash(lead.visa_number)}`,
    `Visa Expiry Date       : ${dash(lead.visa_expiry)}`,
  ];

  if (lead.extras.length) {
    lines.push("", `${serviceLabel(lead.service_key || "")} — Specifics`, "------------------------------------");
    const pad = Math.min(28, Math.max(...lead.extras.map((e) => e.label.length)));
    for (const ex of lead.extras) {
      lines.push(`${ex.label.padEnd(pad)} : ${dash(ex.value)}`);
    }
  }

  lines.push(
    "",
    "Client Message / Request",
    "------------------------",
    dash(lead.message),
    "",
    "— End of file —",
  );
  return lines.join("\r\n");
}

async function sendLeadEmailViaGmail(lead: Lead) {
  const lovableKey = process.env.LOVABLE_API_KEY;
  const gmailKey = process.env.GOOGLE_MAIL_API_KEY;
  if (!lovableKey || !gmailKey) {
    console.warn("[leads] Gmail connector not configured — skipping email");
    return { sent: false, reason: "no_connector" as const };
  }

  const svc = serviceLabel(lead.service_key || "");
  const sanitizeHeader = (v: string) => v.replace(/[\r\n]+/g, " ").trim();
  const sanitizeFilename = (v: string) => v.replace(/[\r\n"\\]+/g, "_");
  const subject = sanitizeHeader(`New ${svc} Lead — ${lead.target_country}`);
  const fileName = sanitizeFilename(`lead_${lead.last_name}_${Date.now()}.txt`).replace(/\s+/g, "_");
  const fileText = buildLeadFile(lead);

  const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 0;color:#647184;width:42%">${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`;

  const extraRows = lead.extras.map((e) => row(e.label, dash(e.value))).join("");

  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;background:#f7f8fa;color:#0b2545;padding:24px">
    <div style="max-width:640px;margin:auto;background:#ffffff;border:1px solid #dfe5eb;border-top:3px solid #d4af37;border-radius:6px;padding:28px">
      <p style="color:#876715;letter-spacing:3px;font-size:11px;margin:0 0 4px">AL-BAHR TRAVELS — NEW LEAD</p>
      <h2 style="color:#0b2545;margin:0 0 16px">${escapeHtml(svc)}</h2>
      <p style="color:#647184;margin:0 0 16px">Full details attached as <b>${escapeHtml(fileName)}</b>.</p>

      <h3 style="color:#876715;font-size:13px;letter-spacing:2px;margin:18px 0 8px;text-transform:uppercase">Client</h3>
      <table style="width:100%;border-collapse:collapse;color:#0b2545;font-size:14px">
        ${row("Client Name", `${lead.first_name} ${lead.last_name}`)}
        ${row("Client Email", lead.email)}
        ${row("Phone Number", lead.phone)}
        ${row("Current Residence", dash(lead.residence_country))}
        ${row("Booking Target", lead.target_country)}
      </table>

      <h3 style="color:#876715;font-size:13px;letter-spacing:2px;margin:18px 0 8px;text-transform:uppercase">Travel Documents</h3>
      <table style="width:100%;border-collapse:collapse;color:#0b2545;font-size:14px">
        ${row("Passport Number", dash(lead.passport_number))}
        ${row("Passport Expiry", dash(lead.passport_expiry))}
        ${row("Visa Number", dash(lead.visa_number))}
        ${row("Visa Expiry", dash(lead.visa_expiry))}
      </table>

      ${extraRows ? `
      <h3 style="color:#876715;font-size:13px;letter-spacing:2px;margin:18px 0 8px;text-transform:uppercase">${escapeHtml(svc)} — Specifics</h3>
      <table style="width:100%;border-collapse:collapse;color:#0b2545;font-size:14px">${extraRows}</table>
      ` : ""}

      <h3 style="color:#876715;font-size:13px;letter-spacing:2px;margin:18px 0 8px;text-transform:uppercase">Message</h3>
      <div style="padding:14px;background:#edf1f5;border-radius:6px;border:1px solid #dfe5eb;white-space:pre-wrap;color:#0b2545;font-size:14px">${escapeHtml(dash(lead.message))}</div>

      <p style="color:#647184;font-size:11px;margin-top:18px">Source: ${escapeHtml(lead.source_type)} · Submitted: ${new Date().toUTCString()}</p>
    </div></body></html>`;

  const boundary = `=_albahr_${Date.now().toString(36)}`;
  const mime = [
    `To: ${LEAD_EMAIL}`,
    ...(lead.email ? [`Reply-To: ${lead.email}`] : []),
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: 7bit",
    "",
    html,
    "",
    `--${boundary}`,
    `Content-Type: text/plain; name="${fileName}"`,
    "Content-Transfer-Encoding: base64",
    `Content-Disposition: attachment; filename="${fileName}"`,
    "",
    base64(fileText),
    "",
    `--${boundary}--`,
    "",
  ].join("\r\n");

  try {
    const res = await fetch(`${GMAIL_GATEWAY}/users/me/messages/send`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": gmailKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw: base64Url(mime) }),
    });
    if (!res.ok) {
      const txt = await res.text();
      console.error("[leads] Gmail send failed", res.status, txt);
      return { sent: false, reason: "send_failed" as const };
    }
    return { sent: true };
  } catch (e) {
    console.error("[leads] Gmail exception", e);
    return { sent: false, reason: "exception" as const };
  }
}

/**
 * Primary lead notification: Resend, using the RESEND_API_KEY already
 * configured for auth OTP mail. Fail-soft by design — any failure is
 * logged (status only, never lead PII) and reported as sent:false so
 * the caller still returns the database-save result; a lead is never
 * lost because email failed. Falls back to the old Gmail connector
 * path when Resend is not configured or the send fails.
 */
async function sendLeadEmail(lead: Lead) {
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    const svc = serviceLabel(lead.service_key || "");
    const subject = `New ${svc} Lead — ${lead.target_country}`.replace(/[\r\n]+/g, " ").trim();
    const fileName = `lead_${lead.last_name}_${Date.now()}.txt`
      .replace(/[\r\n"\\]+/g, "_")
      .replace(/\s+/g, "_");
    const text = buildLeadFile(lead);
    try {
      const res = await fetch(RESEND_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: RESEND_FROM,
          to: [OFFICE_EMAIL],
          ...(lead.email ? { reply_to: lead.email } : {}),
          subject,
          text,
          attachments: [{ filename: fileName, content: base64(text) }],
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) return { sent: true, via: "resend" as const };
      console.error("[leads] Resend send failed", { status: res.status });
    } catch {
      console.error("[leads] Resend send unreachable");
    }
    // Fall through to Gmail connector if it happens to be configured.
  } else {
    console.warn("[leads] RESEND_API_KEY not configured — trying Gmail connector");
  }
  const gmail = await sendLeadEmailViaGmail(lead);
  return { ...gmail, via: "gmail" as const };
}

/** Office notification for WhatsApp-inquiry leads (fail-soft). */
async function sendInquiryEmail(data: {
  name: string; phone: string; email: string; city: string; service: string;
  destination: string; agency: string; b2b: boolean;
}): Promise<boolean> {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) return false;
  const lines = [
    data.b2b ? "New B2B partnership inquiry (website)" : "New free visa consultation inquiry (website)",
    "",
    `Name        : ${data.name}`,
    `WhatsApp    : ${data.phone}`,
    `Email       : ${dash(data.email)}`,
    `City        : ${dash(data.city)}`,
    `Destination : ${dash(data.destination)}`,
    `Service     : ${dash(data.service)}`,
    ...(data.agency ? [`Agency      : ${data.agency}`] : []),
    "",
    "The visitor was also sent to WhatsApp to message the team directly.",
  ];
  try {
    const res = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [OFFICE_EMAIL],
        // Reply goes to the client, not no-reply@ (30 Dec 2026 fix).
        ...(data.email ? { reply_to: data.email } : {}),
        subject: (data.b2b
          ? "New B2B partnership inquiry — website"
          : `New visa consultation inquiry — ${dash(data.destination)}`
        ).replace(/[\r\n]+/g, " "),
        text: lines.join("\n"),
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) console.error("[leads] inquiry Resend send failed", { status: res.status });
    return res.ok;
  } catch {
    console.error("[leads] inquiry Resend send unreachable");
    return false;
  }
}

const ALLOWED_COUNTERS = ["total_traffic"] as const;

export const logVisit = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({ counter_name: z.enum(ALLOWED_COUNTERS) })
      .parse(input),
  )
  .handler(async ({ data }) => {
    // Counter inflation brake: a real browser logs one visit per session.
    if (!withinRateLimit(`logVisit:${await clientIp()}`, 20, 10 * 60 * 1000)) {
      return { ok: false as const };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: value, error } = await supabaseAdmin.rpc("increment_counter", {
      counter_name: data.counter_name,
    });
    if (error) {
      console.error("[counters] increment error", error);
      return { ok: false as const };
    }
    return { ok: true as const, value: Number(value ?? 0) };
  });

export const submitLead = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => LeadSchema.parse(input))
  .handler(async ({ data }) => {
    // Honeypot tripped: pretend success so the bot learns nothing, but
    // store nothing and send no email.
    if (data.company_website) {
      return { ok: true, email: { sent: false, reason: "honeypot" as const } };
    }
    const ip = await clientIp();
    if (!withinRateLimit(`submitLead:${ip}`, 10, 10 * 60 * 1000)) {
      throw new Error(
        "Too many submissions from this connection. Please wait a few minutes, or message us on WhatsApp instead.",
      );
    }
    // Turnstile (no-op until both env keys are set): verify before
    // anything is stored or emailed.
    const { verifyTurnstileToken } = await import("./turnstile.server");
    const captcha = await verifyTurnstileToken(data.turnstile_token, {
      action: data.turnstile_action,
      remoteIp: ip,
    });
    if (!captcha.ok) {
      throw new Error(
        "Security check failed or expired. Please complete it again and resubmit — or message us on WhatsApp instead.",
      );
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // country_leads only persists a subset; full record goes via email.
    const dbRow = {
      first_name: data.first_name,
      last_name: data.last_name,
      phone: data.phone,
      passport_number: data.passport_number || "",
      target_country: data.target_country,
      source_type: data.source_type,
    };
    const { error } = await supabaseAdmin.from("country_leads").insert(dbRow);
    const saved = !error;
    if (error) {
      console.error("[leads] insert error", error);
      // Don't block — still email so we never lose the lead.
    }
    await supabaseAdmin.rpc("increment_counter", {
      counter_name: "consultations_booked",
    });
    const email = await sendLeadEmail(data);
    // Honest result (re-audit F4): ok only when delivery is confirmed —
    // the lead was saved to the database and/or the email was sent.
    // Clients must show an error + WhatsApp fallback when ok is false.
    const ok = saved || email.sent;
    if (!ok) {
      console.error("[leads] lead NOT delivered (db insert and email both failed)", {
        source_type: data.source_type,
        target_country: data.target_country,
      });
    }
    return { ok, saved, email };
  });

// ---------------------------------------------------------------------------
// Homepage / B2B WhatsApp-inquiry lead forwarding (audit M3).
// The Make.com webhook URL used to be hardcoded in the client bundle — a
// public bearer secret anyone could POST spam/PII to. It now lives only
// in the server env var MAKE_WEBHOOK_URL. If the var is unset this is a
// graceful no-op (the visitor's WhatsApp flow is unaffected).
// OWNER ACTION: the old URL shipped in the public bundle and git history,
// so rotate it in Make (new webhook URL), then set MAKE_WEBHOOK_URL in
// Vercel env. Until then, Make forwarding stays off.
// ---------------------------------------------------------------------------
const InquirySchema = z.object({
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().min(5).max(40),
  // Optional; when given it becomes the office email's Reply-To so
  // replying reaches the client instead of bouncing off no-reply@.
  email: z.string().trim().email().max(160).or(z.literal("")).optional().default(""),
  city: z.string().trim().max(120).optional().default(""),
  service: z.string().trim().max(120).optional().default(""),
  destination: z.string().trim().max(120).optional().default(""),
  agency: z.string().trim().max(160).optional().default(""),
  b2b: z.boolean().optional().default(false),
  // Honeypot: hidden field humans never fill (see LeadSchema).
  company_website: z.string().trim().max(200).optional().default(""),
  // Turnstile token for the server copy (the visitor's own WhatsApp
  // message cannot be gated server-side). Verified below when
  // Turnstile is configured; ignored otherwise.
  turnstile_token: z.string().trim().max(2048).optional().default(""),
});

export const submitInquiryLead = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => InquirySchema.parse(input))
  .handler(async ({ data }) => {
    // Honeypot: pretend success so the bot learns nothing.
    if (data.company_website) return { ok: true, forwarded: false };
    const ip = await clientIp();
    if (!withinRateLimit(`inquiry:${ip}`, 10, 10 * 60 * 1000)) {
      console.error("[leads] inquiry forward skipped: rate limited");
      return { ok: false, forwarded: false };
    }
    const { verifyTurnstileToken } = await import("./turnstile.server");
    const captcha = await verifyTurnstileToken(data.turnstile_token, {
      action: "whatsapp-inquiry",
      remoteIp: ip,
    });
    if (!captcha.ok) {
      console.error("[leads] inquiry forward skipped: turnstile failed");
      return { ok: false, forwarded: false };
    }
    // Office email via Resend is the primary copy of this lead
    // (fail-soft); the Make webhook below is an optional extra.
    const emailed = await sendInquiryEmail(data);
    const webhookUrl = process.env.MAKE_WEBHOOK_URL;
    if (!webhookUrl || !webhookUrl.startsWith("https://")) {
      if (!emailed) {
        console.error("[leads] inquiry not delivered: no Resend key and MAKE_WEBHOOK_URL not configured");
      }
      return { ok: emailed, forwarded: emailed, emailed };
    }
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.name,
          city: data.city,
          service: data.service,
          phone: data.phone,
          email: data.email,
          destination: data.destination,
          agency: data.agency,
          b2b: data.b2b,
          source: "website_whatsapp_inquiry",
        }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) console.error("[leads] Make webhook forward failed", res.status);
      return { ok: emailed || res.ok, forwarded: emailed || res.ok, emailed };
    } catch (e) {
      console.error("[leads] Make webhook forward failed", e);
      return { ok: emailed, forwarded: emailed, emailed };
    }
  });
