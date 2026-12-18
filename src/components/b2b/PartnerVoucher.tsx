import { useMemo, useState } from "react";
import { Copy, Printer, ReceiptText, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { B2BAgent } from "@/lib/b2b";
import { formatPrice } from "@/lib/b2b";

/* ------------------------------------------------------------------ */
/* Partner voucher / slip — issued under the partner agency's OWN     */
/* company name and contact details (from their approved agent       */
/* profile). Only approved agents reach the dashboard, so pending /  */
/* rejected / suspended accounts never see this. No Al-Bahr rates,   */
/* net prices or supplier details are used or shown here: amounts    */
/* are whatever the partner charges their own client.                */
/* ------------------------------------------------------------------ */

const VOUCHER_TYPES = [
  "Umrah Package",
  "Visit Visa",
  "Air Ticket",
  "Tour Package",
  "Hotel Booking",
  "GAMCA Medical",
  "Other Service",
] as const;

function makeVoucherNo(agencyName: string): string {
  const initials = agencyName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate(),
  ).padStart(2, "0")}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${initials || "VCH"}-${stamp}-${rand}`;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function PartnerVoucher({ agent }: { agent: B2BAgent }) {
  const [voucherNo, setVoucherNo] = useState(() => makeVoucherNo(agent.agency_name));
  const [type, setType] = useState<string>(VOUCHER_TYPES[0]);
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [details, setDetails] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [persons, setPersons] = useState("1");
  const [total, setTotal] = useState("");
  const [advance, setAdvance] = useState("");
  const [notes, setNotes] = useState("");

  const totalNum = Number(total) || 0;
  const advanceNum = Number(advance) || 0;
  const balance = Math.max(totalNum - advanceNum, 0);
  const personsNum = Math.max(Number(persons) || 1, 1);
  const ratePerPerson = totalNum > 0 ? Math.round(totalNum / personsNum) : 0;
  const issueDate = useMemo(
    () =>
      new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
    [],
  );

  const partnerLines = [
    agent.owner_name ? `Owner: ${agent.owner_name}` : null,
    agent.city ? agent.city : null,
    agent.whatsapp ? `WhatsApp: ${agent.whatsapp}` : null,
    agent.email ? agent.email : null,
  ].filter(Boolean) as string[];

  const whatsappText = [
    `*${agent.agency_name}*`,
    `Voucher / Slip No: ${voucherNo}`,
    `Date: ${issueDate}`,
    "",
    `Client: ${clientName || "-"}`,
    clientPhone ? `Phone: ${clientPhone}` : null,
    `Service: ${type}`,
    details ? `Details: ${details}` : null,
    travelDate ? `Travel Date: ${travelDate}` : null,
    `Persons: ${persons || "1"}`,
    "",
    `Total Amount: ${formatPrice(totalNum, "PKR")}`,
    `Advance Received: ${formatPrice(advanceNum, "PKR")}`,
    `Balance Due: ${formatPrice(balance, "PKR")}`,
    notes ? `\nNotes: ${notes}` : null,
    "",
    ...partnerLines,
  ]
    .filter((l) => l !== null)
    .join("\n");

  const copyWhatsApp = async () => {
    try {
      await navigator.clipboard.writeText(whatsappText);
      toast.success("Voucher copied — paste it in WhatsApp");
    } catch {
      toast.error("Copy failed — please copy the preview manually");
    }
  };

  const printVoucher = () => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(
      agent.agency_name,
    )} — Voucher ${esc(voucherNo)}</title>
<style>
  *{box-sizing:border-box} body{font-family:Arial,Helvetica,sans-serif;color:#0a1628;margin:0;padding:28px;background:#fff}
  .sheet{max-width:820px;margin:0 auto}
  .topbar{height:8px;background:linear-gradient(90deg,#0a1628,#b8912f);border-radius:4px}
  .head{display:flex;justify-content:space-between;gap:16px;padding:22px 4px 16px;flex-wrap:wrap}
  .agency{font-family:Georgia,'Times New Roman',serif;font-size:27px;font-weight:700;text-transform:uppercase;line-height:1.2;max-width:55%}
  .partner{font-size:11.5px;line-height:1.75;color:#5b6b7d;text-align:right}
  .partner b{color:#0a1628;font-size:12.5px;letter-spacing:.4px}
  .band{background:#0a1628;color:#fff;padding:22px 26px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;align-items:flex-end}
  .band h1{font-family:Georgia,serif;font-size:31px;color:#e8d5a3;margin:0;text-transform:uppercase;line-height:1.15}
  .band .sub{font-size:13px;opacity:.85;margin-top:5px}
  .band .meta{text-align:right;font-size:12.5px;line-height:1.85}
  .pill{display:inline-block;border:1px solid #b8912f;color:#e8d5a3;border-radius:999px;padding:3px 14px;font-size:10px;letter-spacing:2px;font-weight:700;margin-bottom:7px}
  .card{margin-top:18px;border:1px solid #dfe5eb;border-radius:12px;padding:16px 18px;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap}
  .label{font-size:10px;letter-spacing:1.5px;font-weight:700;color:#8a97a8;text-transform:uppercase;margin-bottom:5px}
  .client{font-size:18px;font-weight:800}
  .muted{font-size:12.5px;color:#5b6b7d;margin-top:3px;line-height:1.6}
  table{width:100%;border-collapse:collapse;font-size:14px;margin-top:18px}
  th{background:#0a1628;color:#e8d5a3;text-align:left;padding:12px;font-size:10.5px;letter-spacing:1.5px;text-transform:uppercase}
  td{padding:13px 12px;border-bottom:1px solid #eef2f6;vertical-align:top}
  .num{text-align:right;white-space:nowrap}
  .totals{margin:18px 0 0 auto;width:330px;max-width:100%;border:1px solid #dfe5eb;border-radius:12px;padding:15px 17px}
  .totals div{display:flex;justify-content:space-between;gap:14px;padding:5px 0;font-size:13.5px}
  .grand{border-top:1px solid #dfe5eb;margin-top:7px;padding-top:11px!important;font-size:17px!important;font-weight:800}
  .notes{margin-top:18px;background:#fdf6e0;border:1px solid #ecd9a0;border-radius:12px;padding:14px 17px;font-size:12.5px;line-height:1.7;white-space:pre-wrap}
  .notes b{color:#876715;letter-spacing:1px;font-size:11px;text-transform:uppercase}
  .foot{margin-top:30px;padding-top:15px;border-top:1px solid #dfe5eb;display:flex;justify-content:space-between;gap:16px;flex-wrap:wrap;font-size:11.5px;color:#5b6b7d;line-height:1.75}
  .sig{text-align:right}.sig b{color:#0a1628;font-size:14px}
  @media print{body{padding:0}}
</style></head><body><div class="sheet">
  <div class="topbar"></div>
  <div class="head">
    <div class="agency">${esc(agent.agency_name)}</div>
    <div class="partner"><b>${esc(agent.agency_name.toUpperCase())}</b><br>${partnerLines.map(esc).join("<br>")}</div>
  </div>
  <div class="band">
    <div><h1>${esc(type)} Voucher</h1><div class="sub">${esc(details || type)}</div></div>
    <div class="meta"><span class="pill">VOUCHER</span><br>Ref: <b style="color:#e8d5a3">${esc(voucherNo)}</b><br>Issued: ${esc(issueDate)}${travelDate ? ` &bull; Travel: ${esc(travelDate)}` : ""}</div>
  </div>
  <div class="card">
    <div><div class="label">Prepared For / Lead Passenger</div><div class="client">${esc(clientName || "-")}</div>${clientPhone ? `<div class="muted">${esc(clientPhone)}</div>` : ""}</div>
    <div style="text-align:right"><div class="label">Travelers</div><div class="client">${esc(persons || "1")} Person${personsNum > 1 ? "s" : ""}</div></div>
  </div>
  <table>
    <tr><th>#</th><th>Category / Service Description</th><th class="num">Qty</th><th class="num">Rate / Person</th><th class="num">Amount</th></tr>
    <tr><td>1</td><td>${esc(type)}${details ? ` — ${esc(details)}` : ""}</td><td class="num">${personsNum}</td><td class="num">${esc(formatPrice(ratePerPerson, "PKR"))}</td><td class="num"><b>${esc(formatPrice(totalNum, "PKR"))}</b></td></tr>
  </table>
  <div class="totals">
    <div><span>Subtotal</span><span>${esc(formatPrice(totalNum, "PKR"))}</span></div>
    <div><span>Advance Received</span><span>${esc(formatPrice(advanceNum, "PKR"))}</span></div>
    <div class="grand"><span>Balance Due</span><span>${esc(formatPrice(balance, "PKR"))}</span></div>
  </div>
  ${notes ? `<div class="notes"><b>Important Remarks &amp; Payment Info</b><br>${esc(notes)}</div>` : ""}
  <div class="foot">
    <span><b style="color:#0a1628">Computer-generated official document</b><br>Thank you for choosing ${esc(agent.agency_name)}.</span>
    <span class="sig"><b>${esc(agent.owner_name || agent.agency_name)}</b><br>Authorised Signature<br><span style="color:#b8912f;font-weight:700">${esc(agent.agency_name)}</span></span>
  </div>
</div></body></html>`;

    const frame = document.createElement("iframe");
    frame.style.position = "fixed";
    frame.style.right = "0";
    frame.style.bottom = "0";
    frame.style.width = "0";
    frame.style.height = "0";
    frame.style.border = "0";
    frame.srcdoc = html;
    frame.onload = () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      window.setTimeout(() => frame.remove(), 60_000);
    };
    document.body.appendChild(frame);
  };

  const reset = () => {
    setVoucherNo(makeVoucherNo(agent.agency_name));
    setClientName("");
    setClientPhone("");
    setDetails("");
    setTravelDate("");
    setPersons("1");
    setTotal("");
    setAdvance("");
    setNotes("");
  };

  return (
    <div className="b2b-partner-voucher">
      <div className="b2b-card">
        <h3 className="b2b-card-title">
          <ReceiptText size={18} aria-hidden="true" /> Partner Voucher
        </h3>
        <p className="b2b-muted b2b-small">
          <strong>{agent.agency_name}</strong>
          {agent.city ? ` · ${agent.city}` : ""}. The partner voucher carries
          your own agency name, not Al-Bahr&apos;s. Fill your client&apos;s
          details and your selling price, then download the voucher PDF or
          copy it for WhatsApp.
        </p>

        <div className="b2b-form-grid b2b-form-grid-2">
          <div className="b2b-field">
            <label className="b2b-label" htmlFor="pv-type">Service</label>
            <select
              id="pv-type"
              className="b2b-select"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              {VOUCHER_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div className="b2b-field">
            <label className="b2b-label" htmlFor="pv-no">Voucher No</label>
            <input
              id="pv-no"
              className="b2b-input"
              value={voucherNo}
              onChange={(e) => setVoucherNo(e.target.value)}
            />
          </div>
          <div className="b2b-field">
            <label className="b2b-label" htmlFor="pv-client">Client Name</label>
            <input
              id="pv-client"
              className="b2b-input"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="e.g. Muhammad Ahmed"
            />
          </div>
          <div className="b2b-field">
            <label className="b2b-label" htmlFor="pv-phone">Client Phone / WhatsApp</label>
            <input
              id="pv-phone"
              className="b2b-input"
              inputMode="tel"
              value={clientPhone}
              onChange={(e) => setClientPhone(e.target.value)}
              placeholder="03xx-xxxxxxx"
            />
          </div>
          <div className="b2b-field">
            <label className="b2b-label" htmlFor="pv-date">Travel Date</label>
            <input
              id="pv-date"
              className="b2b-input"
              type="date"
              value={travelDate}
              onChange={(e) => setTravelDate(e.target.value)}
            />
          </div>
          <div className="b2b-field">
            <label className="b2b-label" htmlFor="pv-persons">Persons</label>
            <input
              id="pv-persons"
              className="b2b-input"
              inputMode="numeric"
              value={persons}
              onChange={(e) => setPersons(e.target.value.replace(/[^0-9]/g, ""))}
            />
          </div>
        </div>

        <div className="b2b-field">
          <label className="b2b-label" htmlFor="pv-details">Service Details</label>
          <textarea
            id="pv-details"
            className="b2b-textarea"
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="e.g. 15 days Umrah, sharing room, Lahore departure…"
          />
        </div>

        <div className="b2b-form-grid b2b-form-grid-2">
          <div className="b2b-field">
            <label className="b2b-label" htmlFor="pv-total">Total Amount (PKR)</label>
            <input
              id="pv-total"
              className="b2b-input"
              inputMode="numeric"
              value={total}
              onChange={(e) => setTotal(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="0"
            />
          </div>
          <div className="b2b-field">
            <label className="b2b-label" htmlFor="pv-advance">Advance Received (PKR)</label>
            <input
              id="pv-advance"
              className="b2b-input"
              inputMode="numeric"
              value={advance}
              onChange={(e) => setAdvance(e.target.value.replace(/[^0-9]/g, ""))}
              placeholder="0"
            />
          </div>
        </div>
        <p className="b2b-pv-balance">
          Balance Due: <strong>{formatPrice(balance, "PKR")}</strong>
        </p>

        <div className="b2b-field">
          <label className="b2b-label" htmlFor="pv-notes">Notes (optional)</label>
          <textarea
            id="pv-notes"
            className="b2b-textarea"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Terms, inclusions, balance payment date…"
          />
        </div>

        <div className="b2b-pv-actions">
          <button type="button" className="b2b-btn b2b-btn-gold" onClick={printVoucher}>
            <Printer size={16} aria-hidden="true" /> Download Voucher PDF
          </button>
          <button type="button" className="b2b-btn b2b-btn-whatsapp" onClick={copyWhatsApp}>
            <Copy size={16} aria-hidden="true" /> Copy for WhatsApp
          </button>
          <button type="button" className="b2b-btn b2b-btn-ghost" onClick={reset}>
            <RotateCcw size={15} aria-hidden="true" /> New Voucher
          </button>
        </div>
      </div>

      {/* Live preview — partner's own branding, sample voucher layout */}
      <div className="b2b-pv-preview" aria-label="Voucher preview">
        <div className="b2b-pv-topbar" />
        <div className="b2b-pv-head">
          <p className="b2b-pv-agency">{agent.agency_name}</p>
          <p className="b2b-pv-partnerline">
            <strong>{agent.agency_name.toUpperCase()}</strong>
            {partnerLines.map((l) => (
              <span key={l}><br />{l}</span>
            ))}
          </p>
        </div>
        <div className="b2b-pv-band">
          <div>
            <p className="b2b-pv-band-title">{type} Voucher</p>
            <p className="b2b-pv-band-sub">{details || type}</p>
          </div>
          <div className="b2b-pv-band-meta">
            <span className="b2b-pv-pill">VOUCHER</span>
            <br />Ref: <strong>{voucherNo}</strong>
            <br />Issued: {issueDate}
            {travelDate ? <> · Travel: {travelDate}</> : null}
          </div>
        </div>
        <div className="b2b-pv-card">
          <div>
            <p className="b2b-pv-label">Prepared For / Lead Passenger</p>
            <p className="b2b-pv-client">{clientName || "-"}</p>
            {clientPhone ? <p className="b2b-pv-muted">{clientPhone}</p> : null}
          </div>
          <div style={{ textAlign: "right" }}>
            <p className="b2b-pv-label">Travelers</p>
            <p className="b2b-pv-client">{persons || "1"} Person{personsNum > 1 ? "s" : ""}</p>
          </div>
        </div>
        <table className="b2b-pv-table">
          <thead>
            <tr><th>#</th><th>Category / Service Description</th><th className="num">Qty</th><th className="num">Rate / Person</th><th className="num">Amount</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>1</td>
              <td>{type}{details ? ` — ${details}` : ""}</td>
              <td className="num">{personsNum}</td>
              <td className="num">{formatPrice(ratePerPerson, "PKR")}</td>
              <td className="num"><strong>{formatPrice(totalNum, "PKR")}</strong></td>
            </tr>
          </tbody>
        </table>
        <div className="b2b-pv-totals">
          <div><span>Subtotal</span><span>{formatPrice(totalNum, "PKR")}</span></div>
          <div><span>Advance Received</span><span>{formatPrice(advanceNum, "PKR")}</span></div>
          <div className="b2b-pv-grand"><span>Balance Due</span><span>{formatPrice(balance, "PKR")}</span></div>
        </div>
        {notes ? <p className="b2b-pv-notes">{notes}</p> : null}
        <div className="b2b-pv-foot">
          <span><strong>Computer-generated official document</strong><br />Thank you for choosing {agent.agency_name}.</span>
          <span className="b2b-pv-sig"><strong>{agent.owner_name || agent.agency_name}</strong><br />Authorised Signature</span>
        </div>
      </div>
    </div>
  );
}
