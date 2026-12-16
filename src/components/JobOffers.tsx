import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Image as ImageIcon,
  MessageCircle,
  X,
  BadgeCheck,
  Briefcase,
  Banknote,
  Users,
  Cake,
  FileCheck2,
  Phone,
  Home,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { submitLead } from "@/lib/leads.functions";
import {
  TurnstileWidget,
  turnstileEnabled,
  TURNSTILE_REQUIRED_MESSAGE,
} from "./Turnstile";
import { JOB_OFFERS, JOB_COUNTRIES, type JobOffer, type JobCountry } from "@/lib/job-offers";

export function JobOffers({ fixedCountry }: { fixedCountry?: JobCountry }) {
  const [country, setCountry] = useState<JobCountry | "all">(fixedCountry ?? "all");
  const [booking, setBooking] = useState<JobOffer | null>(null);
  const [flyer, setFlyer] = useState<JobOffer | null>(null);

  const list = useMemo(
    () => JOB_OFFERS.filter((o) => country === "all" || o.country === country),
    [country],
  );

  return (
    <section
      className={
        fixedCountry
          ? "relative bg-secondary text-foreground px-4 sm:px-8 pb-12"
          : "relative bg-secondary text-foreground px-4 sm:px-8 py-12"
      }
    >
      {!fixedCountry && (
        <>
          <div className="text-center mb-6">
            <p className="text-[9px] font-bold tracking-[1.6px] text-gold">WORK PERMITS · ABROAD JOBS</p>
            <h2 className="mt-2 font-display text-[29px] leading-tight sm:text-[35px]">
              Job Offers &amp; <span className="text-gold">Work Permits</span>
            </h2>
            <p className="text-sm text-muted-foreground mt-2 max-w-xl mx-auto">
              Legal work permit jobs in Turkey, Poland and Albania — food, accommodation and medical
              included as per flyer. Book below and our team contacts you.
            </p>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2 mb-6 justify-start sm:justify-center">
            {JOB_COUNTRIES.map((c) => (
              <button
                key={c.key}
                onClick={() => setCountry(c.key)}
                className={`min-h-11 shrink-0 rounded-md border px-5 py-2.5 text-sm font-semibold transition-colors ${
                  country === c.key
                    ? "border-primary bg-primary text-[var(--midnight)] shadow-gold"
                    : "border-border bg-card text-foreground shadow-sm hover:border-primary hover:bg-background"
                }`}
              >
                {c.flag} {c.label}
              </button>
            ))}
          </div>
        </>
      )}

      <div className="grid md:grid-cols-2 gap-4 max-w-5xl mx-auto">
        {list.map((o) => (
          <article
            id={o.id}
            key={o.id}
            className="scroll-mt-24 rounded-md border border-border bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-primary"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-semibold tracking-wide">
                {o.flag} {o.country.toUpperCase()}
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] tracking-widest rounded-full bg-accent text-gold px-2.5 py-1">
                <FileCheck2 className="size-3" /> WORK PERMIT
              </span>
            </div>
            <h3 className="font-display text-xl text-gold">{o.title}</h3>

            <div className="mt-3 space-y-1.5">
              {o.roles.map((r) => (
                <p key={r} className="flex items-start gap-2 text-sm text-foreground">
                  <Briefcase className="size-4 text-gold mt-0.5 shrink-0" />
                  {r}
                </p>
              ))}
            </div>

            <p className="mt-3 flex items-center gap-2 text-sm">
              <Banknote className="size-4 text-gold shrink-0" />
              <span className="text-muted-foreground text-xs">Salary (flyer):</span>
              <span className="font-semibold text-gold">{o.salary}</span>
            </p>
            {(o.age || o.gender) && (
              <p className="mt-1.5 flex items-center gap-2 text-xs text-muted-foreground">
                {o.age ? (
                  <Cake className="size-4 text-gold shrink-0" />
                ) : (
                  <Users className="size-4 text-gold shrink-0" />
                )}
                {[o.gender, o.age].filter(Boolean).join(" · ")}
              </p>
            )}
            {o.paymentPlan && (
              <p className="mt-1.5 text-xs text-muted-foreground">💳 {o.paymentPlan}</p>
            )}

            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1">
              {o.benefits.map((b) => (
                <span key={b} className="inline-flex items-center gap-1 text-[10px] text-muted-foreground">
                  <BadgeCheck className="size-3 text-gold" />
                  {b}
                </span>
              ))}
            </div>

            {o.note && (
              <p className="mt-3 rounded-md border border-[#ecdc9f] bg-[#fdf8e7] p-2.5 text-[11px] text-muted-foreground">
                ⚠️ {o.note}
              </p>
            )}

            <div className="mt-4 pt-3 border-t border-border flex items-center justify-between">
              <span className="text-[10px] tracking-widest text-muted-foreground">HIRING FROM PAKISTAN</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setFlyer(o)}
                  className="inline-flex min-h-10 items-center gap-1 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
                >
                  <ImageIcon className="size-3.5" /> View Flyer
                </button>
                <button
                  type="button"
                  onClick={() => setBooking(o)}
                  className="btn-book inline-flex min-h-10 items-center gap-1 rounded-md bg-[#25D366] px-3 py-1.5 text-xs font-bold text-[var(--midnight)]"
                >
                  <MessageCircle className="size-3.5" /> Book Now
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <p className="mt-8 text-center text-[11px] text-muted-foreground max-w-2xl mx-auto">
        Details above are from our earlier flyers and may no longer be open. Current openings,
        final fees and payment terms, contract and processing time are confirmed in writing on
        WhatsApp before any payment. Work-permit and visa decisions rest with the employer and
        the authorities and are not guaranteed.
      </p>

      {flyer && <FlyerModal o={flyer} onClose={() => setFlyer(null)} onBook={() => { setFlyer(null); setBooking(flyer); }} />}
      {booking && <BookingModal o={booking} onClose={() => setBooking(null)} />}
    </section>
  );
}

function FlyerModal({ o, onClose, onBook }: { o: JobOffer; onClose: () => void; onBook: () => void }) {
  return (
    <div className="fixed inset-0 z-[95] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[rgba(11,37,69,0.55)] backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-md border border-border bg-card text-foreground shadow-elev">
        <button onClick={onClose} aria-label="Close flyer" className="absolute right-2 top-2 z-10 flex size-11 items-center justify-center rounded-md border border-border bg-card text-foreground shadow-sm">
          <X className="size-5" />
        </button>
        <img src={o.flyer} alt={`${o.title} — official AL BAHR HORIZON flyer`} className="w-full h-auto" />
        <div className="p-4">
          <button onClick={onBook} className="btn-book inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-[#25D366] py-2.5 font-bold text-[var(--midnight)]">
            <MessageCircle className="size-4" /> Book this offer
          </button>
          <p className="text-center text-[11px] text-muted-foreground mt-2">03434762264 · 03257938125</p>
        </div>
      </div>
    </div>
  );
}

function BookingModal({ o, onClose }: { o: JobOffer; onClose: () => void }) {
  const submitLeadFn = useServerFn(submitLead);
  const [f, setF] = useState({ name: "", phone: "", city: "", age: "", experience: "", email: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const [to, setTo] = useState("923434762264");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.name.trim() || !f.phone.trim() || !f.city.trim()) {
      return toast.error("Please fill name, WhatsApp number and city.");
    }
    if (turnstileEnabled && !turnstileToken) {
      return toast.error(TURNSTILE_REQUIRED_MESSAGE);
    }
    setSending(true);
    setSendError(null);
    const parts = f.name.trim().split(/\s+/);
    let delivered = false;
    try {
      const res = await submitLeadFn({
        data: {
          first_name: parts[0],
          last_name: parts.slice(1).join(" ") || "-",
          email: f.email.trim(),
          phone: f.phone.trim(),
          target_country: `${o.country} — ${o.title}`,
          source_type: "job_offer_booking",
          service_key: "jobs",
          turnstile_token: turnstileToken,
          turnstile_action: "job-booking" as const,
          extras: [
            { label: "Job Offer", value: o.title },
            { label: "Roles", value: o.roles.join(", ") },
            { label: "Salary (flyer)", value: o.salary },
            { label: "City", value: f.city.trim() },
            { label: "Age", value: f.age.trim() },
            { label: "Experience / Qualification", value: f.experience.trim() },
          ],
        },
      });
      delivered = res.ok;
    } catch (err) {
      console.error("[jobs] lead save failed", err);
    }
    const msg = `Assalam-o-Alaikum AL BAHR HORIZON TRAVELS AND CONSULTANTS!\n\nMain Website Se Job Offer Book Karna Chahta Hoon:\n\n📌 JOB DETAILS:\n- Country: ${o.country}\n- Offer: ${o.title}\n- Roles: ${o.roles.join(", ")}\n- Salary (flyer): ${o.salary}\n\n👤 APPLICANT INFO:\n- Name: ${f.name}\n- Phone: ${f.phone}\n- City: ${f.city}\n- Age: ${f.age || "Not given"}\n- Experience / Qualification: ${f.experience || "Not given"}\n\nKripya Mujhse Jald Rabta Karein.`;
    const waUrl = `https://wa.me/${to}?text=${encodeURIComponent(msg)}`;
    const opened = window.open(waUrl, "_blank", "noopener,noreferrer");
    setSending(false);
    setTurnstileReset((n) => n + 1); // token is single-use
    // Honest result (re-audit F4): success only when the office copy was
    // confirmed saved/emailed AND WhatsApp opened. Otherwise keep the
    // modal open with an error and a WhatsApp fallback link.
    if (delivered && opened) {
      toast.success("Booking saved — WhatsApp khul gaya hai, please press send there.");
      onClose();
    } else if (!opened) {
      setSendError(
        delivered
          ? "Your booking was saved with our office, but WhatsApp could not open automatically. Please also send it on WhatsApp using the button below."
          : "Sorry — your booking could not be saved and WhatsApp could not open, so we have NOT received it. Please send it on WhatsApp using the button below.",
      );
      toast.error("WhatsApp did not open — please use the button below.");
    } else {
      setSendError(
        "WhatsApp khul gaya hai — please press send there. Your booking reaches us only when you send that WhatsApp message, so do not close it without sending.",
      );
      toast.error("Office copy not saved — please send the WhatsApp message.");
    }
  };

  const inp = "min-h-11 w-full rounded-md border border-input bg-background px-3 py-2.5 text-base text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-ring/30";
  return (
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-[rgba(11,37,69,0.55)]" onClick={onClose} />
      <form onSubmit={submit} className="relative max-h-[92vh] w-full overflow-y-auto rounded-t-md border border-border bg-card p-6 text-foreground shadow-elev sm:max-w-md sm:rounded-md">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-md border border-border bg-card text-foreground shadow-sm">
          <X className="size-5" />
        </button>
        <p className="text-[9px] font-bold tracking-[1.6px] text-gold">CONFIRM JOB BOOKING</p>
        <h3 className="font-display text-xl mt-1">
          {o.flag} {o.title}
        </h3>
        <p className="text-xs text-muted-foreground mt-1">
          {o.salary} · {o.country}
        </p>
        <div className="grid gap-3 mt-5">
          <input className={inp} placeholder="Full Name *" value={f.name} onChange={set("name")} required maxLength={80} />
          <input className={inp} placeholder="WhatsApp Number *" value={f.phone} onChange={set("phone")} required maxLength={20} inputMode="tel" />
          <input className={inp} placeholder="City / Location *" value={f.city} onChange={set("city")} required maxLength={60} />
          <div className="grid grid-cols-2 gap-3">
            <input className={inp} type="number" min={18} max={65} value={f.age} onChange={set("age")} aria-label="Your age" placeholder="Age" />
            <input className={inp} placeholder="Experience / Qualification" value={f.experience} onChange={set("experience")} maxLength={120} />
          </div>
          <input className={inp} type="email" placeholder="Email (optional)" value={f.email} onChange={set("email")} maxLength={160} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
          {[
            ["923434762264", "Office 03434762264"],
            ["923257938125", "CEO 03257938125"],
          ].map(([n, l]) => (
            <button
              key={n}
              type="button"
              onClick={() => setTo(n)}
              className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border px-2 py-2 font-semibold transition-colors ${
                to === n ? "border-primary bg-accent text-foreground" : "border-border bg-card text-muted-foreground hover:border-primary hover:text-foreground"
              }`}
            >
              <Phone className="size-3" /> {l}
            </button>
          ))}
        </div>
        <TurnstileWidget
          action="job-booking"
          onToken={setTurnstileToken}
          resetSignal={turnstileReset}
          className="mt-3"
        />
        <button
          type="submit"
          disabled={sending}
          className="btn-book mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-md bg-[#25D366] py-3 font-bold text-[var(--midnight)] disabled:opacity-50"
        >
          <MessageCircle className="size-5" />
          {sending ? "Sending…" : "Confirm & Send on WhatsApp"}
        </button>
        {sendError && (
          <div role="alert" className="mt-3 rounded-md border border-red-300 bg-red-50 px-3 py-2.5 text-xs text-red-700">
            <p>{sendError}</p>
            <a
              href={`https://wa.me/${to}?text=${encodeURIComponent(
                `Assalam-o-Alaikum AL BAHR HORIZON TRAVELS AND CONSULTANTS! Main job offer book karna chahta hoon: ${o.country} — ${o.title}. Name: ${f.name}, Phone: ${f.phone}, City: ${f.city}.`,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex min-h-11 items-center justify-center rounded-md bg-[#25D366] px-4 py-2 font-bold text-[var(--midnight)]"
            >
              Send on WhatsApp
            </a>
          </div>
        )}
        <p className="mt-3 flex items-start gap-1.5 text-[10px] text-muted-foreground">
          <Home className="size-3.5 mt-0.5 shrink-0" />
          We save a copy with our office and open WhatsApp to the number you picked — your
          booking is complete only when you press send in WhatsApp.
        </p>
      </form>
    </div>
  );
}
