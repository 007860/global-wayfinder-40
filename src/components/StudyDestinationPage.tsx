import { useState } from "react";
import { MessageCircle, CheckCircle2, GraduationCap, FileCheck2, ArrowRight, FolderCheck } from "lucide-react";
import { TopUtilityStrip } from "./TopUtilityStrip";
import { BurgerMenu } from "./BurgerMenu";
import { SiteFooter } from "./SiteFooter";
import { LeadForm } from "./LeadForm";
import { Link } from "@tanstack/react-router";
import { STUDY_WHATSAPP, STUDY_DESTINATIONS, getDocuments, type StudyDestination } from "@/lib/study-destinations";

function waLink(d: StudyDestination) {
  const text = `Assalam-o-Alaikum AL BAHR HORIZON TRAVELS AND CONSULTANTS,\n\nI want a FREE eligibility assessment for: ${d.title}.\nProgramme interest: (BS / Master's / PhD)\nLast qualification & CGPA:\n\nPlease guide me on the scholarship process.`;
  return `${STUDY_WHATSAPP}?text=${encodeURIComponent(text)}`;
}

function docsWaLink(d: StudyDestination) {
  const text = `Assalam-o-Alaikum AL BAHR HORIZON TRAVELS AND CONSULTANTS,\n\nI want to check my document eligibility for: ${d.title}.\nLast qualification & CGPA:\nDocuments ready: (degree / transcripts / IELTS or MOI / passport)\n\nPlease review my document checklist.`;
  return `${STUDY_WHATSAPP}?text=${encodeURIComponent(text)}`;
}


export function StudyDestinationPage({ destination: d }: { destination: StudyDestination }) {
  const [done, setDone] = useState(false);
  const docs = getDocuments(d.slug);


  return (
    <main className="min-h-screen">
      <TopUtilityStrip />
      <BurgerMenu />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border bg-mesh">
        <div className="relative mx-auto max-w-[1280px] px-5 py-12 text-center sm:px-8 sm:py-16">
          <div className="mb-8 inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-xs font-semibold tracking-wider text-foreground shadow-sm">
            <span className="text-lg leading-none">{d.flag}</span>
            <span className="text-foreground/90">STUDY ABROAD — {d.country.toUpperCase()}</span>
            <span className="text-muted-foreground">•</span>
            <span className="text-gold font-semibold">AL BAHR HORIZON EDUCATION DESK</span>
          </div>

          <h1 className="mx-auto max-w-4xl font-display text-[35px] font-medium leading-[1.16] sm:text-[44px]">
            {d.heroHeadline}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-sm leading-[1.85] text-muted-foreground sm:text-base">{d.heroSub}</p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <a
              href={waLink(d)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-gold-gradient px-6 py-3 text-sm font-bold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90"
            >
              <MessageCircle className="size-5" />
              Get Free Eligibility Assessment
            </a>
            <a
              href="#inquiry"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
            >
              Quick Inquiry Form <ArrowRight className="size-4" />
            </a>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px]" aria-labelledby="benefits-heading">
        <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">01 — KEY BENEFITS</p>
        <h2 id="benefits-heading" className="font-display text-[29px] leading-tight sm:text-[35px]">
          Why <span className="text-gold-gradient">{d.title.replace("Study in ", "")}</span> is worth your application
        </h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {d.benefits.map((b) => (
            <div key={b.title} className="rounded-md border border-border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-primary">
              <GraduationCap className="size-6 text-gold" />
              <h3 className="mt-4 font-display text-xl">{b.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{b.detail}</p>
            </div>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Please note: scholarships are competitive and are not guaranteed. The benefits above
          apply only if a scholarship is awarded, and admission, scholarship and visa decisions
          rest with the university, the awarding body and the embassy respectively.
        </p>
      </section>

      {/* Requirements */}
      <section
        className="border-y border-border bg-secondary"
        aria-labelledby="requirements-heading"
      >
        <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px]">
          <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">02 — ADMISSION &amp; VISA REQUIREMENTS</p>
          <h2 id="requirements-heading" className="font-display text-[29px] leading-tight sm:text-[35px]">
            Eligibility <span className="text-gold-gradient">checklist</span>
          </h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {d.requirements.map((r) => (
              <li key={r} className="flex items-start gap-3 rounded-md border border-border bg-card p-5 shadow-sm">
                <CheckCircle2 className="size-5 text-gold shrink-0 mt-0.5" />
                <span className="text-sm sm:text-base text-foreground/90">{r}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Process */}
      <section className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px]" aria-labelledby="process-heading">
        <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">03 — STEP-BY-STEP APPLICATION PROCESS</p>
        <h2 id="process-heading" className="font-display text-[29px] leading-tight sm:text-[35px]">
          Your <span className="text-gold-gradient">{d.country}</span> roadmap
        </h2>
        <ol className="mt-10 space-y-4">
          {d.process.map((step, i) => (
            <li key={step} className="flex items-start gap-5 rounded-md border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold-gradient font-bold text-[var(--midnight)]">
                {i + 1}
              </span>
              <div>
                <h3 className="font-display text-lg sm:text-xl">{step}</h3>
                <p className="mt-1 text-sm text-muted-foreground flex items-center gap-2">
                  <FileCheck2 className="size-4 text-gold" /> Handled with senior consultant review at our Lahore branch.
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Required Documents Checklist */}
      {docs.length > 0 && (
        <section
          id="documents"
          className="border-y border-border bg-secondary"
          aria-labelledby="documents-heading"
        >
          <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px]">
            <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">04 — REQUIRED DOCUMENTS CHECKLIST</p>
            <h2 id="documents-heading" className="font-display text-[29px] leading-tight sm:text-[35px]">
              {d.country} <span className="text-gold-gradient">document &amp; visa file</span> checklist
            </h2>
            <p className="mt-4 max-w-2xl text-muted-foreground">
              Prepare these documents before your application. Our Lahore desk verifies every file
              before submission.
            </p>

            <div className="mt-10 grid gap-5 sm:grid-cols-2">
              {docs.map((g) => (
                <div key={g.group} className="rounded-md border border-border bg-card p-6 shadow-sm">
                  <h3 className="font-display text-xl flex items-center gap-2">
                    <FolderCheck className="size-5 text-gold shrink-0" />
                    {g.group}
                  </h3>
                  <ul className="mt-4 space-y-3">
                    {g.items.map((item) => (
                      <li key={item} className="flex items-start gap-3">
                        <CheckCircle2 className="size-4 text-gold shrink-0 mt-1" />
                        <span className="text-sm text-foreground/90 leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div className="mt-10 flex justify-center">
              <a
                href={docsWaLink(d)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-gold-gradient px-6 py-3 text-center text-sm font-bold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90"
              >
                <MessageCircle className="size-5 shrink-0" />
                Check Your Document Eligibility on WhatsApp
              </a>
            </div>
          </div>
        </section>
      )}



      {/* Inquiry + WhatsApp CTA */}
      <section id="inquiry" className="border-t border-border bg-secondary" aria-labelledby="inquiry-heading">
        <div className="mx-auto grid max-w-[1280px] gap-12 px-5 py-12 sm:px-8 sm:py-[72px] lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">{docs.length > 0 ? "05" : "04"} — GET STARTED</p>
            <h2 id="inquiry-heading" className="font-display text-[29px] leading-tight sm:text-[35px]">
              Get your <span className="text-gold-gradient">free eligibility assessment</span>
            </h2>
            <p className="mt-4 text-muted-foreground">
              Send us your academic details and our {d.country} desk will confirm your scholarship
              eligibility, intake deadlines, and document list — free of charge.
            </p>
            <a
              href={waLink(d)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-gold-gradient px-6 py-3 font-bold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90"
            >
              <MessageCircle className="size-5" />
              WhatsApp: Get Free Eligibility Assessment
            </a>
          </div>

          <div className="rounded-md border border-border bg-card p-6 shadow-sm sm:p-8">
            {done ? (
              <div className="text-center py-10">
                <CheckCircle2 className="size-10 text-gold mx-auto" />
                <h3 className="mt-4 font-display text-2xl">Inquiry received</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  Our {d.country} desk will contact you shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setDone(false)}
                  className="mt-6 inline-flex min-h-10 items-center text-sm font-semibold text-gold hover:underline"
                >
                  Submit another inquiry
                </button>
              </div>
            ) : (
              <>
                <h3 className="font-display text-2xl mb-1">Quick Inquiry</h3>
                <p className="text-sm text-muted-foreground mb-6">{d.title} — scholarship counselling</p>
                <LeadForm
                  subject={`${d.title} — Free Eligibility Assessment`}
                  sourceType={`study_${d.slug.replace(/-/g, "_")}`}
                  requirePassport={false}
                  onDone={() => setDone(true)}
                />
              </>
            )}
          </div>
        </div>
      </section>

      {/* Other study destinations — keeps every study page reachable */}
      <section className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8" aria-labelledby="other-study-heading">
        <h2 id="other-study-heading" className="font-display text-2xl mb-5">
          Explore other study destinations
        </h2>
        <div className="flex flex-wrap gap-3">
          {STUDY_DESTINATIONS.filter((x) => x.slug !== d.slug).map((x) => (
            <Link
              key={x.slug}
              to={x.route as "/study-in-germany"}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-border bg-card px-4 py-2.5 text-sm font-semibold shadow-sm transition-colors hover:border-primary hover:bg-secondary"
            >
              <span aria-hidden>{x.flag}</span> {x.title}
            </Link>
          ))}
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
