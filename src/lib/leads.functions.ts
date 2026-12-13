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
});

type Lead = z.infer<typeof LeadSchema>;

const LEAD_EMAIL = "al.bahr.medical.appointments@gmail.com";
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

async function sendLeadEmail(lead: Lead) {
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

const ALLOWED_COUNTERS = ["total_traffic"] as const;

export const logVisit = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({ counter_name: z.enum(ALLOWED_COUNTERS) })
      .parse(input),
  )
  .handler(async ({ data }) => {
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
    if (error) {
      console.error("[leads] insert error", error);
      // Don't block — still email so we never lose the lead.
    }
    await supabaseAdmin.rpc("increment_counter", {
      counter_name: "consultations_booked",
    });
    const email = await sendLeadEmail(data);
    return { ok: true, email };
  });
