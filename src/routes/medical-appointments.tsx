import { createFileRoute, Link } from "@tanstack/react-router";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { LicenceDisclosure } from "@/components/LicenceDisclosure";
import { WHATSAPP_BASE, MEDICAL_EMAIL } from "@/lib/countries";
import { SITE_URL, LOGO_URL, breadcrumbLd, faqLd, jsonScript } from "@/lib/seo";

const URL = `${SITE_URL}/medical-appointments`;
const TITLE = "GAMCA Medical Token & Wafid Appointment Lahore 2027 | AL BAHR HORIZON";
const DESC =
  "GAMCA medical token and Wafid slip booking in Pakistan 2027 — Gulf medical appointments for Saudi Arabia, UAE, Qatar, Kuwait, Oman and Bahrain. Document checklist and WhatsApp help from our Lahore office.";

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
        <section className="border-b border-border bg-mesh">
          <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-16">
            <p className="mb-4 text-[9px] font-bold tracking-[1.6px] text-gold">GULF MEDICAL · GAMCA / WAFID</p>
            <h1 className="max-w-4xl font-display text-[35px] font-medium leading-[1.16] text-foreground sm:text-[44px]">GAMCA / Wafid Medical Appointments</h1>
            <p className="mt-6 max-w-3xl text-sm leading-[1.85] text-muted-foreground sm:text-base">
            Gulf medical appointment booking for workers and visitors travelling to the GCC. We book only through
              the official system — no one can promise a medical result or visa approval.
            </p>
          </div>
        </section>
        <div className="mx-auto max-w-[1280px] space-y-10 px-5 py-12 sm:px-8 sm:py-[72px]">
        <section>
          <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">Countries covered</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {COUNTRIES.map((c) => (
              <li key={c} className="inline-flex min-h-10 items-center rounded-md border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground shadow-sm">{c}</li>
            ))}
          </ul>
        </section>
        <section className="grid gap-5 md:grid-cols-2">
          <div className="rounded-md border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">Documents needed</h2>
            <ul className="mt-3 list-disc pl-5 text-muted-foreground space-y-1">{DOCS.map((d) => <li key={d}>{d}</li>)}</ul>
          </div>
          <div className="rounded-md border border-border bg-card p-6 shadow-sm">
            <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">How it works</h2>
            <ol className="mt-3 list-decimal pl-5 text-muted-foreground space-y-1">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
          </div>
        </section>
        <section>
          <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">Frequently asked questions</h2>
          <div className="mt-4 space-y-5">
            {MEDICAL_FAQS.map((f) => (
              <div key={f.q}>
                <p className="font-semibold text-sm text-foreground">{f.q}</p>
                <p className="text-sm text-muted-foreground mt-1">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-md border border-border bg-card p-6 shadow-sm sm:p-8">
          <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">Fees</h2>
          <p className="mt-2 text-muted-foreground">Rate on request — final quote on WhatsApp before any payment.</p>
          <p className="mt-2 text-muted-foreground">
            For medical appointments you can also email{" "}
            <a href={`mailto:${MEDICAL_EMAIL}`} className="font-semibold text-gold underline">{MEDICAL_EMAIL}</a>.
          </p>
          <a href={`${WHATSAPP_BASE}?text=${msg}`} target="_blank" rel="noopener noreferrer"
            className="btn-book mt-5 inline-flex min-h-11 items-center justify-center rounded-md bg-[#25D366] px-5 py-3 font-bold text-[var(--midnight)]">
            Book on WhatsApp
          </a>
          <p className="mt-4 text-sm text-muted-foreground">
            Read our{" "}
            <Link to="/blogs" className="font-semibold text-gold hover:underline">travel briefs</Link>{" "}
            for Gulf medical and visa guides for Pakistani travellers.
          </p>
        </section>
        </div>
      </main>
      <LicenceDisclosure />
      <SiteFooter />
    </div>
  );
}
