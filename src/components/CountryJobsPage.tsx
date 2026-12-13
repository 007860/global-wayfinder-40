// Dedicated per-country jobs landing pages (/jobs/turkey, /jobs/poland,
// /jobs/albania) — exact-match SEO pages for "Turkey/Poland/Albania jobs for
// Pakistani workers". The October 2026 flyer offers are shown as poster-style
// cards (same look as the Umrah package cards) but clearly badged CLOSED,
// with an "Ask on WhatsApp" button instead of a booking button. There is NO
// JobPosting schema: current openings, salary and fees are confirmed on
// WhatsApp before any payment.
import { Link } from "@tanstack/react-router";
import { BadgeCheck, Briefcase, Image as ImageIcon, MessageCircle } from "lucide-react";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { JOB_OFFERS, type JobCountry, type JobOffer } from "@/lib/job-offers";
import { SITE_URL, LOGO_URL, breadcrumbLd, faqLd } from "@/lib/seo";

/**
 * Poster-style job card mirroring the Umrah package cards
 * (white card, border #dfe5eb, navy text, gold accents). Every detail comes
 * verbatim from the October 2026 flyer data in src/lib/job-offers.ts.
 * Status is honest: these openings are CLOSED, so the button asks about
 * current openings on WhatsApp rather than booking a closed offer.
 */
export function JobOfferCard({ offer }: { offer: JobOffer }) {
  const waText = encodeURIComponent(
    `Assalam-o-Alaikum, I saw the October 2026 opening "${offer.title}" (${offer.country}) on your website. I know that opening is closed — please tell me about current ${offer.country} job openings, salary and fees.`,
  );
  return (
    <article className="flex flex-col rounded-md border border-border bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-1 hover:border-primary">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold tracking-wide text-foreground">
          {offer.flag} {offer.country.toUpperCase()}
        </span>
        <span className="rounded-md bg-accent px-2.5 py-1 text-[10px] font-bold tracking-widest text-gold-deep">
          WORK PERMIT
        </span>
      </div>
      <h3 className="font-display text-[22px] leading-snug text-foreground">{offer.title}</h3>
      <p className="mt-2">
        <span className="inline-flex items-center rounded-md border border-[#ecdc9f] bg-[#fdf8e7] px-2.5 py-1 text-[10px] font-bold tracking-widest text-[#5c4a08]">
          OCTOBER 2026 OPENINGS CLOSED
        </span>
      </p>

      <div className="mt-4 space-y-1.5">
        {offer.roles.map((r) => (
          <p key={r} className="flex items-start gap-2 text-sm text-foreground">
            <Briefcase className="mt-0.5 size-4 shrink-0 text-gold" />
            {r}
          </p>
        ))}
      </div>

      <div className="mt-4 rounded-md bg-secondary px-3 py-2.5">
        <p className="text-[10px] font-bold tracking-widest text-muted-foreground">
          SALARY (OCTOBER 2026 FLYER)
        </p>
        <p className="font-display text-xl tabular-nums text-gold-deep">{offer.salary}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
          Current openings, salary and fees are confirmed on WhatsApp before any payment.
        </p>
      </div>

      {(offer.gender || offer.age) && (
        <p className="mt-3 text-xs text-muted-foreground">
          {[offer.gender, offer.age].filter(Boolean).join(" · ")}
        </p>
      )}
      {offer.paymentPlan && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          Payment plan (flyer): {offer.paymentPlan}
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-border pt-3">
        {offer.benefits.map((b) => (
          <span key={b} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <BadgeCheck className="size-3.5 shrink-0 text-gold" />
            {b}
          </span>
        ))}
      </div>

      {offer.note && (
        <p className="mt-3 rounded-md border border-[#ecdc9f] bg-[#fdf8e7] p-2.5 text-[11px] leading-relaxed text-muted-foreground">
          {offer.note}
        </p>
      )}

      <div className="mt-auto flex flex-col gap-2 pt-4 sm:flex-row">
        <a
          href={`https://wa.me/923434762264?text=${waText}`}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-book inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-md bg-[#25D366] px-4 py-2.5 text-sm font-bold text-[var(--midnight)]"
        >
          <MessageCircle className="size-4 shrink-0" />
          Ask on WhatsApp
        </a>
        <a
          href={offer.flyer}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
        >
          <ImageIcon className="size-4 shrink-0" />
          View Flyer
        </a>
      </div>
    </article>
  );
}

/** Grid of closed October 2026 offer cards; all countries, or one country. */
export function JobOfferCards({ country }: { country?: JobCountry }) {
  const list = country ? JOB_OFFERS.filter((o) => o.country === country) : JOB_OFFERS;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {list.map((o) => (
        <JobOfferCard key={o.id} offer={o} />
      ))}
    </div>
  );
}

type Step = { t: string; x: string };
type Faq = { q: string; a: string };

type CountryPage = {
  path: string;
  breadcrumb: string;
  kicker: string;
  h1: string;
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  intro: string;
  salaryHeading: string;
  salaryText: string;
  rolesHeading: string;
  rolesText: string;
  steps: Step[];
  faqs: Faq[];
};

export const COUNTRY_PAGES: Record<JobCountry, CountryPage> = {
  Turkey: {
    path: "/jobs/turkey",
    breadcrumb: "Turkey Jobs for Pakistani Workers",
    kicker: "TURKEY WORK PERMITS · DIRECT HIRING FROM PAKISTAN · 2026",
    h1: "Turkey Jobs for Pakistani Workers — Work Permit Jobs 2026",
    title: "Turkey Jobs for Pakistani Workers 2026 | Work Permit Process — AL BAHR HORIZON TRAVELS AND CONSULTANTS",
    description:
      "Turkey work permit jobs for Pakistani workers — legal process for garments, packing and general worker roles, arranged from Lahore. Current openings, salary and fees confirmed on WhatsApp.",
    ogTitle: "Turkey Jobs for Pakistani Workers — Legal Work Permits 2026",
    ogDescription:
      "Legal Turkey work permit process for Pakistanis — garments, packing and general worker roles. Current openings, salary and fees confirmed on WhatsApp.",
    intro:
      "AL BAHR HORIZON TRAVELS AND CONSULTANTS arranges legal Turkey work permits for Pakistani workers — garments factory work, packing, sewing machine operators and general labour — guided step by step from our Lahore office. Current openings, salary, benefits and contract are confirmed on WhatsApp before any payment.",
    salaryHeading: "Turkey Job Salary & Benefits for Pakistani Workers",
    salaryText:
      "Salary and benefits depend on the employer and the role, and are confirmed on WhatsApp before any payment. We never quote a figure that is not on the current official offer.",
    rolesHeading: "Turkey Work Permit Roles We Arrange",
    rolesText:
      "Garments factory work · packing workers · sewing machine operators, garment and packing workers, steel press and stock handling · general labour. Benefits depend on the employer's offer and are confirmed on WhatsApp before any payment.",
    steps: [
      {
        t: "1. Message us on WhatsApp",
        x: "Tell us your preferred Turkey role — we confirm the current openings, salary, benefits and contract before any payment.",
      },
      {
        t: "2. Book on WhatsApp or visit the office",
        x: "Tap Book Now to send your booking on WhatsApp (Office 03434762264 or CEO 03257938125), or visit us at 78 E Block, Architect Engineering Housing Society, Lahore.",
      },
      {
        t: "3. Documents & processing",
        x: "Our team guides you through the documents and the step-by-step payment plan for your Turkey role. The full timeline and final fees are confirmed on WhatsApp before any payment.",
      },
      {
        t: "4. Work permit & fly",
        x: "After the Turkey work permit and visa are issued, you travel to your job with the benefits shown on your offer.",
      },
    ],
    faqs: [
      {
        q: "How can I get a Turkey job from Pakistan?",
        a: "Message us on WhatsApp with your preferred Turkey role — your message reaches our office on WhatsApp and our team contacts you. You can also call 03434762264 or visit 78 E Block, Architect Engineering Housing Society, Lahore, Pakistan.",
      },
      {
        q: "What is the Turkey job salary for Pakistani workers?",
        a: "Salary depends on the employer and the role, and is confirmed on WhatsApp before any payment. We never quote a figure that is not on the current official offer.",
      },
      {
        q: "Is there any fee before the Turkey work permit is issued?",
        a: "The exact payment plan and timeline are confirmed on WhatsApp before any payment is taken, so you always know the full plan before you commit.",
      },
      {
        q: "Can ladies apply for Turkey jobs?",
        a: "Yes — some Turkey roles are open to women. Which roles are currently open for women is confirmed on WhatsApp.",
      },
      {
        q: "What documents do I need for a Turkey work permit job?",
        a: "Every role needs a valid passport. The exact document list and processing timeline for your chosen role are confirmed by our team on WhatsApp before any payment.",
      },
    ],
  },
  Poland: {
    path: "/jobs/poland",
    breadcrumb: "Poland Work Permit Jobs for Pakistanis",
    kicker: "POLAND WORK PERMITS · LEGAL JOBS FOR PAKISTANIS · 2026",
    h1: "Poland Work Permit Jobs for Pakistani Workers 2026",
    title: "Poland Work Permit Jobs for Pakistanis 2026 | Legal Process — AL BAHR HORIZON TRAVELS AND CONSULTANTS",
    description:
      "Poland work permit jobs for Pakistani workers — agriculture, restaurant, warehouse packing, construction, plus engineers, IT and bankers. Legal process, arranged from Lahore. Current openings confirmed on WhatsApp.",
    ogTitle: "Poland Work Permit Jobs for Pakistani Workers — Legal Process 2026",
    ogDescription:
      "Agriculture, restaurant, warehouse packing and construction jobs in Poland, plus a professional track for engineers, IT and bankers. Legal work permit arranged from Lahore. Current openings confirmed on WhatsApp.",
    intro:
      "Our Poland work permit programme runs on two tracks: worker roles in agriculture, restaurants, warehouse packing and construction, and a professional track for engineers, IT persons and bankers. Both are legal work permit processes arranged from our Lahore office, and current openings, salary and fees are confirmed on WhatsApp before any payment.",
    salaryHeading: "Poland Work Permit Salary for Pakistanis",
    salaryText:
      "Poland salaries are confirmed on request — the final salary, contract and payment plan for your chosen role are confirmed on WhatsApp before any payment. We never quote a figure that is not on the current official offer.",
    rolesHeading: "Poland Roles We Arrange",
    rolesText:
      "Worker track: agriculture, restaurant work, warehouse packing and construction. Professional track: engineers, IT persons and bankers. Both tracks accept males and females, with benefits depending on the employer's offer.",
    steps: [
      {
        t: "1. Message us on WhatsApp",
        x: "Tell us your preferred Poland role — we confirm the current openings, salary, benefits and payment plan before any payment.",
      },
      {
        t: "2. Book on WhatsApp or visit the office",
        x: "Tap Book Now to send your booking on WhatsApp (Office 03434762264 or CEO 03257938125), or visit us at 78 E Block, Architect Engineering Housing Society, Lahore.",
      },
      {
        t: "3. Documents & processing",
        x: "Our team guides you through the documents and the easy step-by-step payment plan. The full timeline and final fees are confirmed on WhatsApp before any payment.",
      },
      {
        t: "4. Work permit & fly",
        x: "After the Poland work permit and visa are issued, you travel to your job with the benefits shown on your offer.",
      },
    ],
    faqs: [
      {
        q: "Which Poland jobs are open to Pakistani workers?",
        a: "Our Poland work permit covers agriculture, restaurant work, warehouse packing and construction, plus a professional track for engineers, IT persons and bankers. Current openings are confirmed on WhatsApp.",
      },
      {
        q: "What salary will I get in Poland?",
        a: "Poland salaries are confirmed on request — the final figure for your chosen role is confirmed on WhatsApp before any payment, so you always know the exact amount before you commit.",
      },
      {
        q: "Can women apply for the Poland work permit?",
        a: "Yes — the Poland professional work permit accepts both males and females.",
      },
      {
        q: "How does the Poland payment plan work?",
        a: "Our Poland process follows an easy step-by-step payment plan. The exact plan is confirmed on WhatsApp before any payment.",
      },
    ],
  },
  Albania: {
    path: "/jobs/albania",
    breadcrumb: "Albania Jobs for Pakistani Workers",
    kicker: "ALBANIA WORK PERMITS · LEGAL JOBS FOR PAKISTANIS · 2026",
    h1: "Albania Jobs for Pakistani Workers — Work Permit Jobs 2026",
    title: "Albania Jobs for Pakistani Workers 2026 | Work Permit — AL BAHR HORIZON TRAVELS AND CONSULTANTS",
    description:
      "Albania work permit jobs for Pakistanis: parlor and hair camp, cleaner, helper, restaurant, bar & coffee attendant, general worker — legal work permit arranged from Lahore. Current openings, salary and benefits confirmed on WhatsApp.",
    ogTitle: "Albania Jobs for Pakistani Workers — Legal Work Permits 2026",
    ogDescription:
      "Legal Albania work permit process for Pakistanis — parlor and hair camp, cleaner, helper, restaurant, bar and coffee attendant and general worker roles. Current openings, salary and benefits confirmed on WhatsApp.",
    intro:
      "We arrange legal Albania work permits for Pakistani workers — parlor and hair camp jobs, cleaners, helpers, restaurant workers, bar and coffee attendants and general workers — guided step by step from our Lahore office. Current openings, salary, benefits and contract are confirmed on WhatsApp before any payment.",
    salaryHeading: "Albania Job Salary & Benefits for Pakistani Workers",
    salaryText:
      "Salary and benefits depend on the employer and the role, and are confirmed on WhatsApp before any payment. We never quote a figure that is not on the current official offer.",
    rolesHeading: "Albania Roles We Arrange",
    rolesText:
      "Parlor and hair camp jobs · cleaner · helper · restaurant workers · bar and coffee attendant · general worker — all on a legal Albania work permit.",
    steps: [
      {
        t: "1. Message us on WhatsApp",
        x: "Tell us your preferred Albania role — we confirm the current openings, salary and benefits before any payment.",
      },
      {
        t: "2. Book on WhatsApp or visit the office",
        x: "Tap Book Now to send your booking on WhatsApp (Office 03434762264 or CEO 03257938125), or visit us at 78 E Block, Architect Engineering Housing Society, Lahore.",
      },
      {
        t: "3. Documents & processing",
        x: "Our team guides you through the documents and the payment plan for your Albania role. The full timeline and final fees are confirmed on WhatsApp before any payment.",
      },
      {
        t: "4. Work permit & fly",
        x: "After the Albania work permit and visa are issued, you travel with the benefits shown on your offer.",
      },
    ],
    faqs: [
      {
        q: "How much is the Albania salary for Pakistani workers?",
        a: "Salary depends on the employer and the role, and is confirmed on WhatsApp before any payment. We never quote a figure that is not on the current official offer.",
      },
      {
        q: "What jobs are available in Albania for Pakistanis?",
        a: "We arrange parlor and hair camp jobs, cleaner, helper, restaurant workers, bar and coffee attendant and general worker roles — all on a legal Albania work permit. Current openings are confirmed on WhatsApp.",
      },
      {
        q: "What benefits does the Albania work permit include?",
        a: "Benefits depend on the employer and the role — accommodation, food, medical insurance and transport support vary by offer and are confirmed on WhatsApp before any payment.",
      },
      {
        q: "How do I apply for an Albania job from Pakistan?",
        a: "Message us on WhatsApp with your preferred Albania role — your message reaches our office and our team contacts you. You can also call 03434762264 or visit 78 E Block, Architect Engineering Housing Society, Lahore, Pakistan.",
      },
    ],
  },
};

const OTHER: Record<JobCountry, JobCountry> = {
  Turkey: "Poland",
  Poland: "Turkey",
  Albania: "Turkey",
};

/** Route head() payload for a country jobs page. */
export function countryHead(country: JobCountry) {
  const c = COUNTRY_PAGES[country];
  return {
    meta: [
      { title: c.title },
      { name: "description", content: c.description },
      { property: "og:title", content: c.ogTitle },
      { property: "og:description", content: c.ogDescription },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}${c.path}` },
      { property: "og:image", content: LOGO_URL },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: c.ogTitle },
      { name: "twitter:description", content: c.ogDescription },
      { name: "twitter:image", content: LOGO_URL },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}${c.path}` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            breadcrumbLd([
              { name: "Home", path: "/" },
              { name: "Jobs Abroad for Pakistanis", path: "/jobs" },
              { name: c.breadcrumb, path: c.path },
            ]),
            faqLd(c.faqs),
          ],
        }),
      },
    ],
  };
}

export function CountryJobsPage({ country }: { country: JobCountry }) {
  const c = COUNTRY_PAGES[country];
  const sibling = OTHER[country];
  const s = COUNTRY_PAGES[sibling];
  const third = (Object.keys(COUNTRY_PAGES) as JobCountry[]).find((k) => k !== country && k !== sibling)!;
  const t = COUNTRY_PAGES[third];
  return (
    <main className="min-h-screen bg-background text-foreground">
      <TopUtilityStrip />
      <BurgerMenu />
      <section className="border-b border-border bg-mesh px-5 py-12 text-center text-foreground sm:px-8 sm:py-16">
        <p className="text-[9px] font-bold tracking-[1.6px] text-gold">{c.kicker}</p>
        <h1 className="mx-auto mt-3 max-w-4xl font-display text-[35px] font-medium leading-[1.16] sm:text-[44px]">{c.h1}</h1>
        <p className="mx-auto mt-4 max-w-2xl text-sm leading-[1.85] text-muted-foreground">{c.intro}</p>
      </section>
      <section className="px-5 pb-12 pt-8 text-foreground sm:px-8">
        <div className="mx-auto max-w-3xl rounded-md border border-[#ecdc9f] bg-[#fdf8e7] p-6 text-center shadow-sm">
          <p className="text-sm font-bold text-[#5c4a08]">
            October 2026 openings are now closed
          </p>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            The job openings advertised in October 2026 are no longer available. New openings are
            announced on WhatsApp — message us with your preferred role and we will confirm the
            current openings, salary and fees before any payment.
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
              {country.toUpperCase()} WORK PERMITS · OCTOBER 2026 FLYERS
            </p>
            <h2 className="mt-2 font-display text-[29px] leading-tight text-foreground sm:text-[35px]">
              {country} Job Openings — <span className="text-gold-gradient">October 2026 (Closed)</span>
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              These are the {country} openings we advertised in October 2026. They are now closed —
              tap Ask on WhatsApp on any card and we will confirm the current openings, salary and
              fees before any payment.
            </p>
          </div>
          <JobOfferCards country={country} />
        </div>
      </section>
      <section className="px-5 pb-12 text-foreground sm:px-8 sm:pb-[72px]">
        <div className="mx-auto max-w-3xl space-y-10">
          <div>
            <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">{c.salaryHeading}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{c.salaryText}</p>
          </div>
          <div>
            <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">{c.rolesHeading}</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{c.rolesText}</p>
          </div>
          <div>
            <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">How to Apply — Step by Step</h2>
            <div className="mt-4 space-y-3">
              {c.steps.map((step) => (
                <div key={step.t}>
                  <p className="font-semibold text-sm">{step.t}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{step.x}</p>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h2 className="font-display text-[29px] leading-tight text-foreground sm:text-[35px]">Frequently Asked Questions</h2>
            <div className="mt-4 space-y-5">
              {c.faqs.map((f) => (
                <div key={f.q}>
                  <p className="font-semibold text-sm">{f.q}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-md border border-border bg-card p-6 text-center shadow-sm">
            <h2 className="font-display text-xl">Ready to apply? Talk to us on WhatsApp.</h2>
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
            <p className="mt-5 text-sm text-muted-foreground">
              Also explore:{" "}
              <Link to={s.path} className="font-semibold text-gold hover:underline">
                {s.breadcrumb} →
              </Link>{" "}
              ·{" "}
              <Link to={t.path} className="font-semibold text-gold hover:underline">
                {t.breadcrumb} →
              </Link>{" "}
              ·{" "}
              <Link to="/jobs" className="font-semibold text-gold hover:underline">
                All jobs abroad →
              </Link>
            </p>
          </div>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
