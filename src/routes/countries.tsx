import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, X } from "lucide-react";
import { COUNTRIES } from "@/lib/countries";
import { SERVICES, type ServiceKey } from "@/components/ServicePills";
import { LeadForm } from "@/components/LeadForm";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { breadcrumbLd, SITE_URL, LOGO_URL } from "@/lib/seo";

export const Route = createFileRoute("/countries")({
  component: CountriesPage,
  head: () => ({
    meta: [
      { title: "Countries — AL BAHR HORIZON | Choose destination & service" },
      {
        name: "description",
        content:
          "Pick a destination and request a service — visa, flight, hotel or medical appointment. Availability depends on the country and service; our Lahore consultants reply during office hours.",
      },
      { property: "og:title", content: "Countries We Serve — AL BAHR HORIZON" },
      {
        property: "og:description",
        content:
          "Pick your destination country and service — visa appointments, flights, hotels or Gulf medical fitness — and our Lahore consultants will contact you.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/countries` },
      { property: "og:image", content: LOGO_URL },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Countries We Serve — AL BAHR HORIZON" },
      {
        name: "twitter:description",
        content:
          "Pick your destination country and service — visa appointments, flights, hotels or Gulf medical fitness — and our Lahore consultants will contact you.",
      },
      { name: "twitter:image", content: LOGO_URL },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/countries` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              name: "Countries We Serve",
              description:
                "Directory of destination countries served by AL BAHR HORIZON TRAVELS AND CONSULTANTS for visa, flight, hotel and medical appointment services.",
              url: `${SITE_URL}/countries`,
            },
            breadcrumbLd([
              { name: "Home", path: "/" },
              { name: "Visa Services & Destinations", path: "/countries" },
            ]),
          ],
        }),
      },
    ],
  }),
});

type Service = { key: ServiceKey; label: string };

function CountriesPage() {
  const [country, setCountry] = useState<string | null>(null);
  const [service, setService] = useState<Service | null>(null);

  return (
    <main className="min-h-screen">
      <TopUtilityStrip />
      <BurgerMenu />

      <section className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-16">
        <Link to="/" className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-gold">
          <ArrowLeft className="size-4" /> Back to home
        </Link>
        <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">DESTINATIONS</p>
        <h1 className="max-w-3xl font-display text-[35px] font-medium leading-[1.16] sm:text-[44px]">
          Choose your <span className="text-gold-gradient">country</span> — we handle the rest.
        </h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Tap any destination to request a service there — availability depends on the
          country and service. Pick a service and submit your details — our consultants
          will get in touch during office hours (Mon–Fri 10 AM–7 PM, Sat 10 AM–5 PM).
        </p>

        <div className="mt-12 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {COUNTRIES.map((c) => (
            <button
              key={c.code}
              onClick={() => {
                setCountry(c.name);
                setService(null);
              }}
              className="group min-h-11 rounded-md border border-border bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:bg-secondary"
            >
              <div className="text-4xl mb-3">{c.flag}</div>
              <div className="font-medium group-hover:text-gold">{c.name}</div>
              <div className="text-xs text-muted-foreground mt-1">View services →</div>
            </button>
          ))}
        </div>
      </section>

      <SiteFooter />

      {/* Step 2: services for the chosen country */}
      {country && !service && (
        <Overlay onClose={() => setCountry(null)}>
          <p className="mb-2 text-[9px] font-bold tracking-[1.6px] text-gold">STEP 2 OF 3</p>
          <h2 className="mb-2 font-display text-[29px] leading-tight sm:text-[35px]">
            Services for <span className="text-gold-gradient">{country}</span>
          </h2>
          <p className="text-muted-foreground text-sm mb-8">Pick the service you need.</p>
          <div className="grid sm:grid-cols-2 gap-3">
            {SERVICES.filter((s) => s.key !== "umrah").map(({ key, icon: Icon, label }) => (

              <button
                key={key}
                onClick={() => setService({ key, label })}
                className="group min-h-11 rounded-md border border-border bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:bg-secondary flex items-center gap-4"
              >
                <Icon className="size-6 text-gold" strokeWidth={2.2} />
                <div>
                  <div className="font-medium group-hover:text-gold">{label}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">Open request form →</div>
                </div>
              </button>
            ))}
          </div>
        </Overlay>
      )}

      {/* Step 3: lead form */}
      {country && service && (
        <Overlay onClose={() => { setService(null); setCountry(null); }}>
          <LeadForm
            subject={`${service.label} — ${country}`}
            sourceType={`countries_page_${service.key}`}
            serviceKey={service.key as Exclude<ServiceKey, "umrah">}
            requirePassport={service.key !== "visa"}
            onBack={() => setService(null)}
            backLabel="Change service"
            onDone={() => { setService(null); setCountry(null); }}
          />
        </Overlay>
      )}
    </main>
  );
}

function Overlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[rgba(11,37,69,0.55)] backdrop-blur-sm" onClick={onClose} />
      <div className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-md border border-border bg-card p-6 text-foreground shadow-elev sm:p-10">
        <button
          aria-label="Close"
          onClick={onClose}
          className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-md border border-border bg-card text-foreground shadow-sm transition-colors hover:bg-secondary"
        >
          <X className="size-5" />
        </button>
        {children}
      </div>
    </div>
  );
}
