import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { LicenceDisclosure } from "@/components/LicenceDisclosure";
import { JobOfferCards } from "@/components/CountryJobsPage";
import { SITE_URL, LOGO_URL, faqLd } from "@/lib/seo";

export const Route = createFileRoute("/jobs")({
  head: () => ({
    meta: [
      {
        title: "Jobs Abroad for Pakistanis 2027 | Turkey, Saudi, Kuwait & Canada Work Visa | AL BAHR HORIZON",
      },
      {
        name: "description",
        content:
          "Overseas jobs for Pakistanis 2027 — current confirmed demands for Turkey, Saudi Arabia, Kuwait and Canada, plus Europe work-permit process for Poland and Albania, from our Lahore office. Salary and fees confirmed on WhatsApp before payment.",
      },
      {
        property: "og:title",
        content: "Jobs Abroad for Pakistanis 2027 — Turkey, Saudi Arabia, Kuwait & Canada Work Visa",
      },
      {
        property: "og:description",
        content:
          "Current confirmed job demands for Pakistani workers in Turkey, Saudi Arabia, Kuwait and Canada, plus Poland and Albania work-permit process — arranged from Lahore. Salary and fees are confirmed on WhatsApp before any payment.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/jobs` },
      { property: "og:image", content: LOGO_URL },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Jobs Abroad for Pakistanis 2027 — Turkey, Saudi Arabia, Kuwait & Canada Work Visa" },
      {
        name: "twitter:description",
        content:
          "Current confirmed job demands for Pakistani workers in Turkey, Saudi Arabia, Kuwait and Canada, plus Poland and Albania work-permit process — arranged from Lahore. Salary and fees are confirmed on WhatsApp before any payment.",
      },
      { name: "twitter:image", content: LOGO_URL },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/jobs` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
                {
                  "@type": "ListItem",
                  position: 2,
                  name: "Jobs Abroad for Pakistanis",
                  item: `${SITE_URL}/jobs`,
                },
              ],
            },
            faqLd(FAQS),
          ],
        }),
      },
    ],
  }),
  component: JobsPage,
});

function JobsPage() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <TopUtilityStrip />
      <BurgerMenu />
      <section className="border-b border-border bg-mesh px-5 py-12 text-center text-foreground sm:px-8 sm:py-16">
        <p className="text-[9px] font-bold tracking-[1.6px] text-gold">
          OVERSEAS JOBS · WORK PERMITS · 2026-27
        </p>
        <h1 className="mx-auto mt-3 max-w-4xl font-display text-[35px] font-medium leading-[1.16] sm:text-[44px]">
          Jobs Abroad for Pakistanis — <span className="text-gold-gradient">Work Permits</span> in
          Turkey, Poland &amp; Albania
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-[1.85] text-muted-foreground">
          We arrange legal work permits for Pakistani workers in Turkey, Poland and Albania —
          documents, work permit and visa, guided step by step from our Lahore office. Current
          openings, salary and fees are confirmed on WhatsApp before any payment.
        </p>
      </section>
      <ConfirmedDemands />
      <section className="px-5 pb-12 pt-8 text-foreground sm:px-8">
        <div className="mx-auto max-w-3xl rounded-md border border-[#ecdc9f] bg-[#fdf8e7] p-6 text-center shadow-sm">
          <p className="text-sm font-bold text-[#5c4a08]">
            October 2026 openings are now closed
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            The job openings advertised in October 2026 are no longer available. New openings are
            announced on WhatsApp — message us with your preferred country and role and we will
            confirm the current openings, salary and fees before any payment.
          </p>
          <div className="mt-4">
            <a
              href="https://wa.me/923434762264?text=Assalam-o-Alaikum%2C%20I%20want%20to%20ask%20about%20current%20job%20openings%20abroad."
              className="btn-book inline-flex min-h-11 items-center justify-center rounded-md bg-[#25D366] px-5 py-2.5 text-sm font-bold text-[var(--midnight)]"
            >
              Ask About Current Openings on WhatsApp
            </a>
          </div>
        </div>
      </section>
      <section className="px-5 pb-12 text-foreground sm:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="mb-6 text-center">
            <p className="text-[9px] font-bold tracking-[1.6px] text-gold">
              TURKEY · POLAND · ALBANIA — OCTOBER 2026 FLYERS
            </p>
            <h2 className="mt-2 font-display text-[29px] leading-tight text-foreground sm:text-[35px]">
              Job Openings — <span className="text-gold-gradient">October 2026 (Closed)</span>
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              These are the openings we advertised in October 2026, with the salary and benefits
              from each official flyer. They are now closed — tap Ask on WhatsApp on any card and
              we will confirm the current openings, salary and fees before any payment.
            </p>
          </div>
          <JobOfferCards />
        </div>
      </section>
      <JobsContent />
      <LicenceDisclosure />
      <SiteFooter />
    </main>
  );
}

const APPLY_STEPS = [
  {
    title: "1. Message us on WhatsApp",
    text: "Tell us your preferred country and role — Turkey, Poland or Albania. We confirm the current openings, salary and fees before any payment.",
  },
  {
    title: "2. Book on WhatsApp or visit the office",
    text: "Tap Book Now to send your booking on WhatsApp (Office 03434762264 or CEO 03257938125), or visit us at 78 E Block, Architect Engineering Housing Society, Lahore.",
  },
  {
    title: "3. Documents & processing",
    text: "Our team guides you through the documents and step-by-step payment plan. The full timeline and final fees are confirmed on WhatsApp before any payment.",
  },
  {
    title: "4. Visa & fly",
    text: "After the work permit and visa are issued, you travel to your job abroad with the benefits listed on your offer.",
  },
];

const FAQS = [
  {
    q: "Which countries offer work permit jobs for Pakistanis through AL BAHR HORIZON?",
    a: "We arrange legal work permits for Pakistani workers in Turkey, Poland and Albania — garments factory, packing, agriculture, warehouse, construction, restaurant, cleaning, engineering, IT and other roles, depending on current openings.",
  },
  {
    q: "What salary can a Pakistani worker earn abroad?",
    a: "Salary depends on the country, role and employer, and is confirmed on WhatsApp before any payment. We never quote a figure that is not on the current official offer.",
  },
  {
    q: "Is there any fee before the work permit?",
    a: "The exact payment plan and timeline are confirmed on WhatsApp before any payment is taken, so you always know the full plan before you commit.",
  },
  {
    q: "Can women apply for jobs abroad?",
    a: "Yes — some roles are open to women. Which roles are currently open for women is confirmed on WhatsApp.",
  },
  {
    q: "How do I apply for a job abroad from Pakistan?",
    a: "Message us on WhatsApp with your preferred country and role — your message reaches our office and we contact you. You can also call 03434762264 or visit 78 E Block, Architect Engineering Housing Society, Lahore, Pakistan.",
  },
];

function JobsContent() {
  return (
    <section className="px-5 pb-12 text-foreground sm:px-8 sm:pb-[72px]">
      <div className="mx-auto max-w-3xl space-y-10">
        <div>
          <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">
            How to Apply for Jobs Abroad from Pakistan
          </h2>
          <div className="mt-4 space-y-3">
            {APPLY_STEPS.map((s) => (
              <div key={s.title}>
                <p className="font-semibold text-sm">{s.title}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">Turkey Jobs for Pakistani Workers</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Turkey work permits for Pakistani workers — garments factory, packing and general
            worker roles on a legal work permit, arranged from Pakistan. The current openings,
            salary, benefits and contract are confirmed on WhatsApp before any payment.
          </p>
          <Link
            to="/jobs/turkey"
            className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-gold hover:underline"
          >
            See the Turkey work permit process →
          </Link>
        </div>

        <div>
          <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">Poland Work Permit for Pakistanis</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Our Poland work permit covers agriculture, restaurant work, warehouse packing and
            construction — plus a professional track for engineers, IT persons and bankers. The
            current openings, salary, benefits and payment plan are confirmed on WhatsApp before
            any payment.
          </p>
          <Link
            to="/jobs/poland"
            className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-gold hover:underline"
          >
            See the Poland work permit process →
          </Link>
        </div>

        <div>
          <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">Albania Jobs for Pakistani Workers</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Albania work permits for Pakistani workers — parlor and hair camp, cleaner, helper,
            restaurant, bar and coffee attendant and general worker roles on a legal work permit.
            The current openings, salary and benefits are confirmed on WhatsApp before any
            payment.
          </p>
          <Link
            to="/jobs/albania"
            className="mt-3 inline-flex min-h-10 items-center text-sm font-semibold text-gold hover:underline"
          >
            See the Albania work permit process →
          </Link>
        </div>

        <div>
          <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">
            Frequently Asked Questions — Jobs Abroad for Pakistanis
          </h2>
          <div className="mt-4 space-y-5">
            {FAQS.map((f) => (
              <div key={f.q}>
                <p className="font-semibold text-sm">{f.q}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-md border border-border bg-card p-6 text-center shadow-sm">
          <h2 className="font-display text-xl">
            Ready to apply for a job abroad? Talk to us on WhatsApp.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Office 03434762264 · CEO 03257938125 · 78 E Block, Architect Engineering Housing
            Society, Lahore, Pakistan
          </p>
          <div className="mt-4 flex flex-wrap gap-3 justify-center">
            <a
              href="https://wa.me/923434762264"
              className="btn-book inline-flex min-h-11 items-center justify-center rounded-md bg-[#25D366] px-5 py-2.5 text-sm font-bold text-[var(--midnight)]"
            >
              WhatsApp Office
            </a>
            <Link
              to="/contact"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
            >
              Visit Our Lahore Office
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

const CONFIRMED_DEMANDS = [
  {
    flag: "🇹🇷",
    country: "Turkey",
    title: "Turkey Work Visa",
    lines: [
      "No Advance",
      "Work Permit in 3 Days",
      "Submission in 1 Week",
      "Legal & Secure Process · Attractive Salary · Bright Career Opportunities",
    ],
  },
  {
    flag: "🇹🇷",
    country: "Turkey",
    title: "Turkey Jobs — Technicians & Welders",
    lines: [
      "Lathe Machine Technician — 28,000 TRY",
      "Slitting Operator — 23,000–28,000 TRY",
      "Offset Printing Machine Operator — 28,000 TRY",
      "MIG / MAG Welder — 28,000 TRY",
      "Argon Welder — 33,000 TRY",
      "Accommodation + food by company · 6 days/week · 10–12 hours duty · Age 21–42",
      "Send CV, experience certificate and work video on WhatsApp",
    ],
  },
  {
    flag: "🇸🇦",
    country: "Saudi Arabia",
    title: "Saudi Arabia — Shirkah Masdar Al Riyadh (CV Selection)",
    lines: [
      "Salesman — 1800 SAR + overtime/commission (Intermediate + 3 years FMCG experience)",
      "Salesman Driver — 1800 SAR + overtime/commission (Intermediate + Pakistani LTV/HTV licence)",
      "Salesman cum Driver — 1500+300 SAR + overtime/commission (LTV/HTV licence + 3 years FMCG experience)",
      "Order Incharge — salary negotiable (Bachelor in Marketing)",
    ],
  },
  {
    flag: "🇰🇼",
    country: "Kuwait",
    title: "Kuwait — 9 Months Commercial Visa",
    lines: [
      "Masons — 140–170 KD",
      "Painters — 140–170 KD",
      "Assistants / Helpers — 120–140 KD",
      "Accommodation, food, medical, transportation · 10 hours duty & overtime available",
      "Requirements: experience, work video, Police Clearance Certificate, valid passport",
      "Processing time: 20–30 days",
    ],
  },
  {
    flag: "🇸🇦",
    country: "Saudi Arabia",
    title: "Saudi Maintenance Company — Dyna Driver",
    lines: [
      "Salary 1600 SAR + overtime",
      "Duty 10 hours · Age limit 35 years",
      "Naqal Khafeef licence required",
    ],
  },
  {
    flag: "🇹🇷",
    country: "Turkey",
    title: "Turkey Work + Azad Visa",
    lines: [
      "Work Permit (with job): factory / industrial jobs, various sectors, attractive salary packages, legal work permit, residence card (TRC)",
      "Azad Visa: multiple entry, tourism & business visit, family visit, flexible stay options",
      "Processing time as per category · Apply now — subject to eligibility",
    ],
  },
  {
    flag: "🇨🇦",
    country: "Canada",
    title: "Canada Work Permit — LMIA Approved",
    lines: [
      "LMIA Approved · High Visa Ratio",
      "Legal & trusted process · Professional guidance · Complete support",
    ],
  },
];

function ConfirmedDemands() {
  return (
    <section className="px-5 pb-12 pt-8 text-foreground sm:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-6 text-center">
          <p className="text-[9px] font-bold tracking-[1.6px] text-gold">
            CURRENT CONFIRMED DEMANDS · 2026-27
          </p>
          <h2 className="mt-2 font-display text-[29px] leading-tight text-foreground sm:text-[35px]">
            Confirmed Job Demands — <span className="text-gold-gradient">Apply Now</span>
          </h2>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Turkey, Saudi Arabia, Kuwait and Canada demands below are confirmed. Salary and terms
            are as shown on each demand — message us on WhatsApp to apply and confirm full details
            before any payment.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {CONFIRMED_DEMANDS.map((d) => (
            <article
              key={d.title}
              className="flex flex-col rounded-md border border-border bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-primary"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold tracking-wide text-foreground">
                  {d.flag} {d.country.toUpperCase()}
                </span>
                <span className="rounded-md bg-accent px-2.5 py-1 text-[10px] font-bold tracking-widest text-gold-deep">
                  CONFIRMED DEMAND
                </span>
              </div>
              <h3 className="font-display text-[22px] leading-snug text-foreground">{d.title}</h3>
              <div className="mt-3 space-y-1.5">
                {d.lines.map((l) => (
                  <p key={l} className="text-sm leading-relaxed text-foreground">
                    • {l}
                  </p>
                ))}
              </div>
              <div className="mt-auto pt-4">
                <a
                  href={`https://wa.me/923434762264?text=${encodeURIComponent(
                    `Assalam-o-Alaikum, I want to apply for "${d.title}" (${d.country}) from your website. Please share complete details.`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-book inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-[#25D366] px-4 py-2.5 text-sm font-bold text-[var(--midnight)]"
                >
                  Apply on WhatsApp
                </a>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Call: 0325-7938125 | 0317-1797348 · WhatsApp: 0343-4762264 · www.albahrtravels.com · 78
          E Block, Architect Engineering Housing Society, Lahore, Pakistan
        </p>
      </div>
    </section>
  );
}
