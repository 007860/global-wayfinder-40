import { createFileRoute } from "@tanstack/react-router";
import { BurgerMenu } from "@/components/BurgerMenu";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { SiteFooter } from "@/components/SiteFooter";
import { WHATSAPP_BASE, MEDICAL_EMAIL } from "@/lib/countries";
import { SITE_URL, LOGO_URL, breadcrumbLd, faqLd, jsonScript } from "@/lib/seo";

const URL = `${SITE_URL}/medical-appointments`;
const TITLE = "GAMCA / Wafid Medical Appointment in Lahore, Pakistan | AL BAHR HORIZON";
const DESC =
  "Gulf medical (GAMCA / Wafid) appointment booking for Saudi Arabia, UAE, Qatar, Kuwait, Oman and Bahrain. Document checklist and WhatsApp help from our Lahore office.";

const COUNTRIES = ["Saudi Arabia", "United Arab Emirates", "Qatar", "Kuwait", "Oman", "Bahrain"];
const DOCS = [
  "Original passport (valid at least 6 months)",
  "Passport copy and recent photographs",
  "CNIC copy",
  "Destination country and visa type / profession",
];
const STEPS = [
  "Send passport details on WhatsApp",
  "We book your appointment through the official Wafid system",
  "You receive your appointment slip and medical centre details",
  "Attend the medical centre on the given date",
];

const MEDICAL_FAQS = [
  {
    q: "What is a GAMCA / Wafid medical appointment?",
    a: "A medical fitness appointment required for Gulf work and residence visas, booked through the official Wafid system for Saudi Arabia, UAE, Qatar, Kuwait, Oman and Bahrain.",
  },
  {
    q: "Which documents do I need for a GAMCA medical appointment?",
    a: "An original passport valid at least 6 months, a passport copy and recent photographs, a CNIC copy, and your destination country and visa type or profession.",
  },
  {
    q: "Can I choose my GAMCA medical centre?",
    a: "The medical centre is assigned through the official Wafid system. We book your appointment and share your appointment slip and centre details.",
  },
  {
    q: "How much does a GAMCA / Wafid medical appointment cost?",
    a: "The rate is confirmed on request — the final quote is shared on WhatsApp before any payment.",
  },
  {
    q: "How do I book a GAMCA medical appointment from Pakistan?",
    a: "Send your passport details on WhatsApp at +92 343 4762264 and we book your appointment through the official Wafid system.",
  },
];

export const Route = createFileRoute("/medical-appointments")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: URL },
      { property: "og:image", content: LOGO_URL },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESC },
      { name: "twitter:image", content: LOGO_URL },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: jsonScript(
      breadcrumbLd([
        { name: "Home", path: "/" },
        { name: "GAMCA / Wafid Medical Appointments", path: "/medical-appointments" },
      ]),
      faqLd(MEDICAL_FAQS),
    ),
  }),
  component: MedicalPage,
});

function MedicalPage() {
  const msg = encodeURIComponent("Assalam o Alaikum, I need a GAMCA / Wafid medical appointment.");
  return (
    <div className="min-h-screen bg-background">
      <TopUtilityStrip />
      <BurgerMenu />
      <main>
        <section className="bg-mesh border-b border-white/10">
          <div className="mx-auto max-w-7xl px-6 pt-12 pb-14">
          <h1 className="font-display text-4xl sm:text-6xl leading-tight text-foreground">GAMCA / Wafid <span className="text-gold-gradient">Medical Appointments</span></h1>
          <p className="mt-5 max-w-3xl text-base sm:text-lg text-muted-foreground leading-relaxed">
            Gulf medical appointment booking for workers and visitors travelling to the GCC. We book only through
            the official system — no one can promise a medical result or visa approval.
          </p>
          </div>
        </section>
        <div className="mx-auto max-w-7xl px-6 py-14 space-y-12">
        <section>
          <h2 className="font-display text-3xl sm:text-4xl text-foreground">Countries <span className="text-gold-gradient">covered</span></h2>
          <ul className="mt-6 flex flex-wrap gap-3">
            {COUNTRIES.map((c) => (
              <li key={c} className="rounded-full border border-gold/40 bg-white/5 px-5 py-2.5 text-sm font-semibold text-foreground">{c}</li>
            ))}
          </ul>
        </section>
        <section className="grid gap-5 md:grid-cols-2">
          <div className="glass rounded-2xl p-6">
            <h2 className="font-display text-2xl text-foreground">Documents needed</h2>
            <ul className="mt-4 list-disc pl-5 text-muted-foreground leading-relaxed space-y-2 marker:text-gold">{DOCS.map((d) => <li key={d}>{d}</li>)}</ul>
          </div>
          <div className="glass rounded-2xl p-6">
            <h2 className="font-display text-2xl text-foreground">How it works</h2>
            <ol className="mt-4 list-decimal pl-5 text-muted-foreground leading-relaxed space-y-2 marker:text-gold marker:font-bold">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
          </div>
        </section>
        <section>
          <h2 className="font-display text-3xl sm:text-4xl text-foreground">Frequently asked <span className="text-gold-gradient">questions</span></h2>
          <div className="mt-8 grid gap-5 max-w-4xl">
            {MEDICAL_FAQS.map((f) => (
              <div key={f.q} className="rounded-2xl border border-white/10 bg-white/5 p-6">
                <p className="font-display text-lg text-foreground">{f.q}</p>
                <p className="text-sm sm:text-base text-muted-foreground leading-relaxed mt-2">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-2xl border border-gold/40 bg-midnight-light/60 p-6 sm:p-8">
          <h2 className="font-display text-2xl text-foreground">Fees</h2>
          <p className="mt-2 text-muted-foreground">Rate on request — final quote on WhatsApp before any payment.</p>
          <p className="mt-2 text-muted-foreground">
            For medical appointments you can also email{" "}
            <a href={`mailto:${MEDICAL_EMAIL}`} className="text-gold hover:underline break-all">{MEDICAL_EMAIL}</a>.
          </p>
          <a href={`${WHATSAPP_BASE}?text=${msg}`} target="_blank" rel="noopener noreferrer"
            className="btn-book mt-5 inline-flex items-center gap-2 rounded-full bg-[#25D366] text-midnight px-7 py-3.5 font-bold shadow-elev">
            Book on WhatsApp
          </a>
        </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
