import { createFileRoute, Link } from "@tanstack/react-router";
import {
  MapPin,
  Phone,
  Mail,
  MessageCircle,
  Clock,
  ArrowLeft,
  ExternalLink,
} from "lucide-react";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { SocialIcons } from "@/components/SocialIcons";
import { breadcrumbLd } from "@/lib/seo";
import { SITE_URL, LOGO_URL, SOCIAL_URLS } from "@/lib/seo";
import {
  BRANCH_ADDRESS,
  BRAND_NAME,
  LEAD_EMAIL,
  WHATSAPP_URL,
  WHATSAPP_DISPLAY,
} from "@/lib/countries";

const PHONE_HREF = "tel:+923434762264";
const PHONE_DISPLAY = "0343 4762264";
const MAP_QUERY = encodeURIComponent(
  "78 E Block, Architect Engineering Housing Society, Lahore, Pakistan",
);
const MAP_EMBED_URL = `https://maps.google.com/maps?q=${MAP_QUERY}&t=&z=16&ie=UTF8&iwloc=&output=embed`;
const MAP_EXTERNAL_URL = `https://www.google.com/maps/search/?api=1&query=${MAP_QUERY}`;

const OPENING_HOURS = [
  { day: "Monday", hours: "10:00 AM – 7:00 PM" },
  { day: "Tuesday", hours: "10:00 AM – 7:00 PM" },
  { day: "Wednesday", hours: "10:00 AM – 7:00 PM" },
  { day: "Thursday", hours: "10:00 AM – 7:00 PM" },
  { day: "Friday", hours: "10:00 AM – 7:00 PM" },
  { day: "Saturday", hours: "10:00 AM – 5:00 PM" },
  { day: "Sunday", hours: "Closed" },
];

const LOCAL_BUSINESS_LD = {
  "@context": "https://schema.org",
  "@type": ["TravelAgency", "LocalBusiness"],
  name: BRAND_NAME,
  description:
    "Lahore-based premium travel and visa consultancy serving Pakistani travellers with embassy-grade visa appointments, Gulf medical bookings, flight reservations, hotel reservations and study-abroad guidance.",
  url: `${SITE_URL}/contact`,
  telephone: "+92 343 4762264",
  email: LEAD_EMAIL,
  logo: LOGO_URL,
  image: LOGO_URL,
  address: {
    "@type": "PostalAddress",
    streetAddress: "78 E Block, Architect Engineering Housing Society",
    addressLocality: "Lahore",
    addressRegion: "Punjab",
    postalCode: "54600",
    addressCountry: "PK",
  },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "10:00",
      closes: "19:00",
    },
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: "Saturday",
      opens: "10:00",
      closes: "17:00",
    },
  ],
  areaServed: [
    "Lahore, Pakistan",
    "Islamabad, Pakistan",
    "Bahawalnagar, Pakistan",
    "Marla Chowk, Pakistan",
    "Sahiwal, Pakistan",
    "Pakpattan, Pakistan",
    "Pakistan",
  ],
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: "+92 343 4762264",
      email: LEAD_EMAIL,
      areaServed: "PK",
      availableLanguage: ["en", "ur"],
      url: WHATSAPP_URL,
    },
  ],
  sameAs: [
    SOCIAL_URLS.facebook,
    SOCIAL_URLS.instagram,
    SOCIAL_URLS.tiktok,
    SOCIAL_URLS.linkedin,
    SOCIAL_URLS.youtube,
    WHATSAPP_URL,
  ],
  priceRange: "$$",
};

export const Route = createFileRoute("/contact")({
  component: ContactPage,
  head: () => ({
    meta: [
      { title: "Contact Us — Lahore Branch | AL BAHR HORIZON TRAVELS AND CONSULTANTS" },
      {
        name: "description",
        content:
          "Visit or call AL BAHR HORIZON TRAVELS AND CONSULTANTS in Lahore. Branch address, map, business hours, WhatsApp, phone and email for visa, medical, flight and hotel bookings.",
      },
      { property: "og:title", content: "Contact AL BAHR HORIZON TRAVELS AND CONSULTANTS — Lahore" },
      {
        property: "og:description",
        content:
          "Branch address, map, hours and contact details for AL BAHR HORIZON TRAVELS AND CONSULTANTS in Lahore.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/contact` },
      { property: "og:image", content: LOGO_URL },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Contact AL BAHR HORIZON TRAVELS AND CONSULTANTS — Lahore" },
      {
        name: "twitter:description",
        content:
          "Branch address, map, hours and contact details for AL BAHR HORIZON TRAVELS AND CONSULTANTS in Lahore.",
      },
      { name: "twitter:image", content: LOGO_URL },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/contact` }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            LOCAL_BUSINESS_LD,
            breadcrumbLd([
              { name: "Home", path: "/" },
              { name: "Contact Us", path: "/contact" },
            ]),
          ],
        }),
      },
    ],
  }),
});

function ContactPage() {
  return (
    <main className="min-h-screen">
      <TopUtilityStrip />
      <BurgerMenu />

      {/* Header */}
      <section className="border-b border-border bg-mesh">
        <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-16">
          <Link
            to="/"
            className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-gold transition-colors hover:text-gold-deep"
          >
            <ArrowLeft className="size-4" />
            Back to home
          </Link>
          <p className="mb-4 text-[9px] font-bold tracking-[1.6px] text-gold">GET IN TOUCH</p>
          <h1 className="max-w-3xl font-display text-[35px] font-medium leading-[1.16] sm:text-[44px]">
            Visit our <span className="text-gold-gradient">Lahore branch</span>.
          </h1>
          <p className="mt-6 text-muted-foreground max-w-2xl leading-relaxed">
            Speak with a consultant in person, by phone, WhatsApp or email. We handle
            visa appointments, Gulf medical bookings, flights, hotels and study-abroad
            guidance from our Lahore desk.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px] lg:py-24">
        <div className="grid lg:grid-cols-5 gap-10 lg:gap-14">
          {/* Contact details */}
          <div className="lg:col-span-2 space-y-6">
            <div className="rounded-md border border-border bg-card p-6 shadow-sm">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-accent">
                  <MapPin className="size-5 text-gold" />
                </div>
                <div>
                  <h2 className="font-display text-xl">Branch Address</h2>
                  <p className="mt-1 text-muted-foreground leading-relaxed">{BRANCH_ADDRESS}</p>
                  <a
                    href={MAP_EXTERNAL_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-3 inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-gold transition-colors hover:text-gold-deep"
                  >
                    Open in Google Maps
                    <ExternalLink className="size-3.5" />
                  </a>
                </div>
              </div>
            </div>

            <div className="rounded-md border border-border bg-card p-6 shadow-sm">
              <div className="flex items-start gap-4">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-md bg-accent">
                  <Clock className="size-5 text-gold" />
                </div>
                <div className="flex-1">
                  <h2 className="font-display text-xl">Business Hours</h2>
                  <ul className="mt-3 space-y-2 text-sm">
                    {OPENING_HOURS.map((row) => (
                      <li
                        key={row.day}
                        className="flex justify-between gap-4 text-muted-foreground"
                      >
                        <span className="text-foreground font-medium">{row.day}</span>
                        <span>{row.hours}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="rounded-md border border-border bg-card p-6 shadow-sm">
              <h2 className="font-display text-xl mb-4">Direct Contacts</h2>
              <div className="space-y-3">
                <a
                  href={PHONE_HREF}
                  className="flex items-center gap-3 text-foreground hover:text-gold transition-colors"
                >
                  <Phone className="size-4 text-gold shrink-0" />
                  <span className="text-sm">{PHONE_DISPLAY}</span>
                </a>
                <a
                  href="tel:+923257938125"
                  className="flex items-center gap-3 text-foreground hover:text-gold transition-colors"
                >
                  <Phone className="size-4 text-gold shrink-0" />
                  <span className="text-sm">CEO: +92 325 7938125</span>
                </a>
                <a
                  href={WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 text-foreground hover:text-gold transition-colors"
                >
                  <MessageCircle className="size-4 text-gold shrink-0" />
                  <span className="text-sm">WhatsApp {WHATSAPP_DISPLAY}</span>
                </a>
                <a
                  href={`mailto:${LEAD_EMAIL}`}
                  className="flex items-center gap-3 text-foreground hover:text-gold transition-colors break-all"
                >
                  <Mail className="size-4 text-gold shrink-0" />
                  <span className="text-sm">{LEAD_EMAIL}</span>
                </a>
              </div>
            </div>

            <div className="rounded-md border border-border bg-card p-6 shadow-sm">
              <h2 className="font-display text-xl mb-4">Follow Us</h2>
              <SocialIcons />
            </div>
          </div>

          {/* Map */}
          <div className="lg:col-span-3">
            <div className="overflow-hidden rounded-md border border-border bg-card shadow-sm">
              <div className="aspect-[4/3] w-full relative">
                <iframe
                  title="AL BAHR HORIZON TRAVELS AND CONSULTANTS Lahore branch location"
                  src={MAP_EMBED_URL}
                  className="absolute inset-0 w-full h-full border-0"
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              <div className="border-t border-border p-5">
                <p className="text-sm text-muted-foreground">
                  Find us at{" "}
                  <span className="text-foreground font-medium">{BRANCH_ADDRESS}</span>. Parking
                  is available near the society gate; the office is on the main commercial strip.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA band */}
      <section className="border-t border-border bg-secondary">
        <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-[72px] text-center">
          <p className="mb-4 text-[9px] font-bold tracking-[1.6px] text-gold">READY TO TRAVEL?</p>
          <h2 className="mb-6 font-display text-[29px] leading-tight sm:text-[35px]">
            Start a conversation on <span className="text-gold-gradient">WhatsApp</span>
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto mb-8">
            Our Lahore desk replies during business hours. Share your destination and travel goals
            and a consultant will guide you through the next steps.
          </p>
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-gold-gradient px-6 py-3 font-semibold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90"
          >
            <MessageCircle className="size-5" />
            Message us on WhatsApp
          </a>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
