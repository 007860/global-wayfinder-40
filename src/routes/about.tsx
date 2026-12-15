import { createFileRoute, Link } from "@tanstack/react-router";
import { breadcrumbLd, jsonScript } from "@/lib/seo";
import { SITE_URL, LOGO_URL } from "@/lib/seo";
import { Mail, MessageCircle, Plane, Stethoscope, FileCheck2 } from "lucide-react";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { LEAD_EMAIL, WHATSAPP_URL, WHATSAPP_DISPLAY, BRAND_NAME } from "@/lib/countries";
import ceoPortrait from "@/assets/portrait-ceo.jpg";
import directorPortrait from "@/assets/portrait-director.jpg";


export const Route = createFileRoute("/about")({
  component: AboutPage,
  head: () => {
    return {
      meta: [
        { title: "About Us — Leadership & Mission | AL BAHR HORIZON TRAVELS AND CONSULTANTS" },
        {
          name: "description",
          content:
            "Meet the leadership of AL BAHR HORIZON TRAVELS AND CONSULTANTS — a Lahore-based premium consultancy engineering seamless global mobility from Lahore.",
        },
        { property: "og:title", content: "About AL BAHR HORIZON TRAVELS AND CONSULTANTS" },
        {
          property: "og:description",
          content:
            "Leadership, mission, and operational integrity — the story behind AL BAHR HORIZON TRAVELS AND CONSULTANTS.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: `${SITE_URL}/about` },
        { property: "og:image", content: LOGO_URL },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: "About AL BAHR HORIZON TRAVELS AND CONSULTANTS" },
        {
          name: "twitter:description",
          content:
            "Leadership, mission, and operational integrity — the story behind AL BAHR HORIZON TRAVELS AND CONSULTANTS.",
        },
        { name: "twitter:image", content: LOGO_URL },
      ],
      links: [{ rel: "canonical", href: `${SITE_URL}/about` }],
      scripts: jsonScript(
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "About Us", path: "/about" },
        ]),
      ),
    };
  },
});

type Exec = {
  name: string;
  title: string;
  message: string;
  photo: string;
  eyebrow: string;
};

const EXECUTIVES: Exec[] = [
  {
    eyebrow: "01 — Chief Executive Officer",
    name: "MUBASHIR ALI",
    title: "CEO, AL BAHR HORIZON TRAVELS AND CONSULTANTS",
    photo: ceoPortrait,
    message:
      "At AL BAHR HORIZON, we don't just facilitate travel; we engineer seamless global mobility. Our mission is to bridge the gap between premium Pakistani talent and global horizons with clear written quotations, careful document preparation, and personal guidance at every step.",
  },
  {
    eyebrow: "02 — Director",
    name: "MUHAMMAD KHAN",
    title: "Director, AL BAHR HORIZON TRAVELS AND CONSULTANTS",
    photo: directorPortrait,
    message:
      "Director and founding subscriber of AL BAHR HORIZON TRAVELS AND CONSULTANTS (Private) Limited — one of the company's two first directors, guiding it alongside the Chief Executive from its Lahore office.",
  },
];


function AboutPage() {
  return (
    <main className="min-h-screen">
      <TopUtilityStrip />
      <BurgerMenu />

      {/* Header */}
      <section className="border-b border-border bg-mesh">
        <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-16">
          <p className="mb-4 text-[9px] font-bold tracking-[1.6px] text-gold">ABOUT US · LAHORE, PAKISTAN</p>
          <h1 className="max-w-3xl font-display text-[35px] font-medium leading-[1.16] sm:text-[44px]">
            The people behind{" "}
            <span className="text-gold-gradient">{BRAND_NAME}</span>.
          </h1>
          <p className="mt-6 text-muted-foreground max-w-2xl leading-relaxed">
            AL-BAHR HORIZON TRAVELS &amp; CONSULTANTS (PRIVATE) LIMITED is a
            SECP-registered Private Limited Company based in Lahore, quietly engineering
            global mobility for Pakistan&apos;s most discerning travellers, patients, and
            professionals — one carefully prepared application at a time.
          </p>
        </div>
      </section>

      {/* Executive editorial cards */}
      <section className="mx-auto max-w-[1280px] space-y-16 px-5 py-12 sm:px-8 sm:py-[72px]">
        {EXECUTIVES.map((exec, i) => (
          <article
            key={exec.name}
            className={`grid md:grid-cols-12 gap-10 md:gap-14 items-center ${
              i % 2 === 1 ? "md:[&>*:first-child]:order-2" : ""
            }`}
          >
            {/* Portrait */}
            <div className="md:col-span-5">
              <div className="relative mx-auto max-w-sm">
                <div className="absolute -inset-2 rounded-md bg-gold-gradient opacity-20 blur-2xl" />
                <div className="relative overflow-hidden rounded-md border border-border bg-card shadow-elev">
                  <img
                    src={exec.photo}
                    alt={`${exec.name} — ${exec.title} at AL BAHR HORIZON TRAVELS AND CONSULTANTS`}
                    aria-label={`${exec.name} — ${exec.title} at AL BAHR HORIZON TRAVELS AND CONSULTANTS`}
                    width={816}
                    height={816}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-auto aspect-square object-cover"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[rgba(11,37,69,0.45)] to-transparent" />
                </div>
              </div>
            </div>

            {/* Message */}
            <div className="md:col-span-7">
              <p className="mb-4 text-[9px] font-bold tracking-[1.6px] text-gold">{exec.eyebrow}</p>
              <h2 className="font-display text-[29px] leading-tight sm:text-[35px]">
                {exec.name}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground tracking-wide">
                {exec.title}
              </p>
              <div className="mt-6 h-px w-16 bg-gold-gradient" />
              <blockquote className="mt-6 text-lg sm:text-xl leading-relaxed text-foreground/90 font-display italic">
                “{exec.message}”
              </blockquote>
            </div>
          </article>
        ))}
      </section>

      {/* Bottom actionable links */}
      <section className="border-t border-border bg-secondary">
        <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px]">
          <p className="mb-6 text-[9px] font-bold tracking-[1.6px] text-gold">CONTINUE · QUICK ACCESS</p>
          <div className="grid md:grid-cols-2 gap-10">
            {/* Service quick links */}
            <div>
              <h3 className="font-display text-2xl mb-5">Our Services</h3>
              <ul className="space-y-3">
                <ServiceLink
                  href="https://wa.me/923434762264?text=Assalam-o-Alaikum%2C%20I%20want%20to%20book%20an%20air%20ticket.%20Please%20share%20the%20best%20fare."
                  icon={<Plane className="size-4" />}
                  label="Air Ticket Booking"
                />
                <ServiceLink
                  to="/visit-visas"
                  icon={<FileCheck2 className="size-4" />}
                  label="Visa Appointments"
                />
                <ServiceLink
                  to="/medical-appointments"
                  icon={<Stethoscope className="size-4" />}
                  label="Medical Appointments (Gulf)"
                />
              </ul>
            </div>

            {/* Direct contact CTAs */}
            <div>
              <h3 className="font-display text-2xl mb-5">Talk to a consultant</h3>
              <div className="flex flex-col gap-3">
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-h-12 items-center justify-between gap-4 rounded-md bg-gold-gradient px-5 py-3.5 font-semibold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90"
                >
                  <span className="flex items-center gap-3">
                    <MessageCircle className="size-5" />
                    WhatsApp us live
                  </span>
                  <span className="text-xs tracking-widest opacity-80">
                    {WHATSAPP_DISPLAY}
                  </span>
                </a>
                <a
                  href={`mailto:${LEAD_EMAIL}`}
                  className="group flex min-h-12 items-center justify-between gap-4 rounded-md border border-border bg-card px-5 py-3.5 font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
                >
                  <span className="flex items-center gap-3 text-foreground">
                    <Mail className="size-5 text-gold" />
                    Email our consultants
                  </span>
                  <span className="text-xs tracking-widest text-muted-foreground break-all">
                    {LEAD_EMAIL}
                  </span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}

function ServiceLink({
  to,
  href,
  icon,
  label,
}: {
  to?: string;
  href?: string;
  icon: React.ReactNode;
  label: string;
}) {
  const className =
    "group flex min-h-11 items-center gap-3 rounded-md border border-border bg-card px-4 py-3 text-sm font-semibold text-foreground shadow-sm transition-all hover:border-primary hover:bg-secondary";
  const inner = (
    <>

        <span className="text-gold">{icon}</span>
        <span className="flex-1">{label}</span>
        <span className="text-gold opacity-0 group-hover:opacity-100 transition-opacity">
          →
        </span>
    </>
  );
  return (
    <li>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className={className}>
          {inner}
        </a>
      ) : (
        <Link to={to ?? "/"} className={className}>
          {inner}
        </Link>
      )}
    </li>
  );
}
