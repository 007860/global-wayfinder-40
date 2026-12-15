import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  FileText,
  GraduationCap,
  MapPin,
  MessageCircle,
  Plane,
  Stethoscope,
  Ticket,
} from "lucide-react";
import { TopUtilityStrip } from "./TopUtilityStrip";
import { BurgerMenu } from "./BurgerMenu";
import { SiteFooter } from "./SiteFooter";
import { BRANCH_ADDRESS, WHATSAPP_URL } from "@/lib/countries";
import { CITIES, type FocusCity } from "@/lib/cities";

const SERVICE_ICONS = [Plane, FileText, Ticket, Stethoscope, Briefcase, GraduationCap];

function waLink(city: FocusCity) {
  const text = `Assalam-o-Alaikum AL BAHR HORIZON TRAVELS AND CONSULTANTS,\n\nI am travelling from ${city.city} and would like to enquire about your Umrah packages and travel services.\n\nPlease share the latest prices and departure dates.`;
  return `https://wa.me/923434762264?text=${encodeURIComponent(text)}`;
}


function ServiceCardLink({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
  if (href.startsWith("http")) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link to={href} className={className}>
      {children}
    </Link>
  );
}

export function CityLandingPage({ city: c }: { city: FocusCity }) {
  const others = CITIES.filter((x) => x.slug !== c.slug);
  return (
    <main className="min-h-screen">
      <TopUtilityStrip />
      <BurgerMenu />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border bg-mesh">
        <div className="relative mx-auto max-w-[1280px] px-5 py-12 text-center sm:px-8 sm:py-16">
          <div className="mb-8 inline-flex min-h-10 items-center gap-2 rounded-md border border-border bg-card px-4 py-2 text-xs font-semibold tracking-wider text-foreground shadow-sm">
            <MapPin className="size-4 text-gold" />
            <span className="text-foreground/90">TRAVEL AGENT — {c.city.toUpperCase()}, PAKISTAN</span>
            <span className="text-muted-foreground">•</span>
            <span className="text-gold font-semibold">AL BAHR HORIZON</span>
          </div>

          <h1 className="mx-auto max-w-4xl font-display text-[35px] font-medium leading-[1.16] sm:text-[44px]">
            {c.heroHeadline}
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-sm leading-[1.85] text-muted-foreground sm:text-base">{c.heroSub}</p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <a
              href={waLink(c)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-gold-gradient px-6 py-3 text-sm font-bold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90"
            >
              <MessageCircle className="size-5" />
              WhatsApp: +92 343 4762264
            </a>
            <Link
              to="/umrah-packages"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
            >
              View December Umrah Packages <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Intro */}
      <section className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px]">
        {c.intro.map((p) => (
          <p key={p.slice(0, 24)} className="mt-4 first:mt-0 text-base sm:text-lg text-foreground/90 leading-relaxed max-w-4xl">
            {p}
          </p>
        ))}
      </section>

      {/* City-specific planning (re-audit S2: pages were 97–98% identical) */}
      <section className="mx-auto max-w-[1280px] px-5 pb-12 sm:px-8 sm:pb-[72px]" aria-labelledby="focus-heading">
        <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">PLANNING FROM {c.city.toUpperCase()}</p>
        <h2 id="focus-heading" className="font-display text-[29px] leading-tight sm:text-[35px]">
          {c.focusTitle}
        </h2>
        {c.focusBody.map((p) => (
          <p key={p.slice(0, 24)} className="mt-4 text-base text-foreground/90 leading-relaxed max-w-4xl">
            {p}
          </p>
        ))}
        <div className="mt-8 rounded-md border border-border bg-card p-6 shadow-sm max-w-4xl">
          <h3 className="font-display text-xl">{c.checklistTitle}</h3>
          <ul className="mt-4 space-y-3">
            {c.checklist.map((item) => (
              <li key={item.slice(0, 24)} className="flex items-start gap-3 text-sm sm:text-base text-muted-foreground leading-relaxed">
                <CheckCircle2 className="size-5 text-gold shrink-0 mt-0.5" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Services */}
      <section className="mx-auto max-w-[1280px] px-5 pb-12 sm:px-8 sm:pb-[72px]" aria-labelledby="services-heading">
        <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">SERVICES IN {c.city.toUpperCase()}</p>
        <h2 id="services-heading" className="font-display text-[29px] leading-tight sm:text-[35px]">
          Everything you need, <span className="text-gold-gradient">in one place</span>
        </h2>
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {c.services.map((s, i) => {
            const Icon = SERVICE_ICONS[i % SERVICE_ICONS.length];
            return (
              <ServiceCardLink
                key={s.title}
                href={s.href}
                className="rounded-md border border-border bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:border-primary"
              >
                <Icon className="size-6 text-gold" />
                <h3 className="mt-4 font-display text-xl">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.detail}</p>
                <span className="mt-4 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-gold">
                  Learn more <ArrowRight className="size-4" />
                </span>
              </ServiceCardLink>
            );
          })}
        </div>
      </section>

      {/* December Umrah note */}
      <section className="border-y border-border bg-secondary" aria-labelledby="december-heading">
        <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px]">
          <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">DECEMBER 2026 UMRAH</p>
          <h2 id="december-heading" className="font-display text-[29px] leading-tight sm:text-[35px]">
            December Umrah groups <span className="text-gold-gradient">for {c.city}</span>
          </h2>
          <p className="mt-4 max-w-3xl text-foreground/90 leading-relaxed">{c.decemberNote}</p>
          <Link
            to="/umrah-packages"
            className="mt-8 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-gold-gradient px-6 py-3 text-sm font-bold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90"
          >
            <Plane className="size-5" />
            See all December Umrah packages
          </Link>
        </div>
      </section>

      {/* How to book */}
      <section className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px]" aria-labelledby="booking-heading">
        <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">HOW TO BOOK</p>
        <h2 id="booking-heading" className="font-display text-[29px] leading-tight sm:text-[35px]">
          Book from {c.city} in <span className="text-gold-gradient">three steps</span>
        </h2>
        <ol className="mt-10 space-y-4">
          {c.steps.map((step, i) => (
            <li key={step.title} className="flex items-start gap-5 rounded-md border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold-gradient font-bold text-[var(--midnight)]">
                {i + 1}
              </span>
              <div>
                <h3 className="font-display text-lg sm:text-xl">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{step.detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* FAQ */}
      <section className="border-y border-border bg-secondary" aria-labelledby="faq-heading">
        <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px]">
          <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">FREQUENTLY ASKED QUESTIONS</p>
          <h2 id="faq-heading" className="font-display text-[29px] leading-tight sm:text-[35px]">
            Questions from <span className="text-gold-gradient">{c.city}</span>
          </h2>
          <div className="mt-10 space-y-6 max-w-4xl">
            {c.faqs.map((f) => (
              <div key={f.q} className="rounded-md border border-border bg-card p-6 shadow-sm">
                <h3 className="font-display text-lg sm:text-xl flex items-start gap-2">
                  <CheckCircle2 className="size-5 text-gold shrink-0 mt-0.5" />
                  {f.q}
                </h3>
                <p className="mt-2 text-sm sm:text-base text-muted-foreground leading-relaxed">{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Other cities + contact */}
      <section className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px]">
        <h2 className="font-display text-[29px] leading-tight sm:text-[35px]">
          Also serving <span className="text-gold-gradient">travellers across Pakistan</span>
        </h2>
        <div className="mt-8 flex flex-wrap gap-3">
          {others.map((o) => (
            <Link
              key={o.slug}
              to={o.route}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
            >
              <MapPin className="size-4 text-gold" /> Umrah from {o.city}
            </Link>
          ))}
        </div>
        <div className="mt-12 rounded-md border border-border bg-card p-6 shadow-sm sm:p-8">
          <h3 className="font-display text-2xl">Visit or contact our Lahore office</h3>
          <p className="mt-2 text-muted-foreground">{BRANCH_ADDRESS}</p>
          <p className="mt-1 text-muted-foreground">
            Monday–Friday 10 AM–7 PM, Saturday 10 AM–5 PM, Sunday closed.
          </p>
          <div className="mt-6 flex flex-wrap gap-4">
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-gold-gradient px-6 py-3 text-sm font-bold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90"
            >
              <MessageCircle className="size-4" /> WhatsApp: +92 343 4762264
            </a>
            <Link
              to="/contact"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
            >
              Contact us <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
