import { createFileRoute, Link } from "@tanstack/react-router";
import { breadcrumbLd, jsonScript, SITE_URL, LOGO_URL } from "@/lib/seo";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { LEAD_EMAIL, WHATSAPP_URL, WHATSAPP_DISPLAY, BRAND_NAME } from "@/lib/countries";

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
  head: () => {
    return {
      meta: [
        { title: "Privacy Policy | AL BAHR HORIZON TRAVELS AND CONSULTANTS" },
        {
          name: "description",
          content:
            "How AL BAHR HORIZON TRAVELS AND CONSULTANTS collects, uses and protects your personal information when you enquire about visas, Umrah packages, tickets and other travel services.",
        },
        { property: "og:title", content: "Privacy Policy — AL BAHR HORIZON TRAVELS AND CONSULTANTS" },
        {
          property: "og:description",
          content:
            "What we collect, how we use it, and your rights — the privacy policy of AL BAHR HORIZON TRAVELS AND CONSULTANTS, Lahore.",
        },
        { property: "og:type", content: "website" },
        { property: "og:url", content: `${SITE_URL}/privacy` },
        { property: "og:image", content: LOGO_URL },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: "Privacy Policy — AL BAHR HORIZON TRAVELS AND CONSULTANTS" },
        {
          name: "twitter:description",
          content:
            "What we collect, how we use it, and your rights — the privacy policy of AL BAHR HORIZON TRAVELS AND CONSULTANTS, Lahore.",
        },
        { name: "twitter:image", content: LOGO_URL },
      ],
      links: [{ rel: "canonical", href: `${SITE_URL}/privacy` }],
      scripts: jsonScript(
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Privacy Policy", path: "/privacy" },
        ]),
      ),
    };
  },
});

const SECTIONS: { heading: string; body: string }[] = [
  {
    heading: "What we collect",
    body: "When you enquire about a visa, Umrah or Hajj package, ticket, hotel or other service, we collect only the details needed to help you: your name, phone number, email address, and the travel details you share with us (such as destination, travel dates and passport information). If you contact us through a form on this website, by email, or by WhatsApp, we receive the information you send in that message. We do not collect payment card details through this website.",
  },
  {
    heading: "How we use your information",
    body: "We use your information to answer your enquiry, prepare quotations, make bookings with airlines, hotels and embassies on your behalf, and to keep you updated about your application or booking. We do not sell, rent or share your personal information for marketing by other companies. We only share details with the airlines, hotels, embassies and service providers that need them to fulfil the service you asked for.",
  },
  {
    heading: "WhatsApp and email messages",
    body: "Most of our customers reach us on WhatsApp. Messages you send us on WhatsApp are handled under WhatsApp's own privacy policy as well as this one, and we use them only for your enquiry and booking. Our business email is albahrtravelconsultants@gmail.com. Please do not send passwords or one-time codes to us by any channel.",
  },
  {
    heading: "Cookies and analytics",
    body: "This website may use cookies and basic analytics to understand how visitors use the site — for example, which pages are visited most — so we can improve it. Analytics data is collected in aggregate form and does not identify you personally. You can block cookies in your browser settings; the site will still work.",
  },
  {
    heading: "Third-party links",
    body: "Our website links to third-party websites, including embassies, airlines, hotel providers and social media pages. Those sites have their own privacy policies, and we are not responsible for how they handle your information once you leave our site.",
  },
  {
    heading: "How long we keep your information",
    body: "We keep your information only as long as it is needed for your enquiry or booking, and for our business and legal records after that. When it is no longer needed, it is deleted or anonymised.",
  },
  {
    heading: "Your rights",
    body: "You can ask us at any time for a copy of the personal information we hold about you, ask us to correct it, or ask us to delete it. To do so, email us at albahrtravelconsultants@gmail.com or message us on WhatsApp at +92 343 4762264. We will respond as soon as we reasonably can.",
  },
  {
    heading: "Children's information",
    body: "Our travel services for children (for example, Umrah travel with family) are arranged by a parent or guardian. We do not knowingly collect personal information directly from children.",
  },
  {
    heading: "Changes to this policy",
    body: "We may update this policy from time to time, for example when we add a new service. The updated version will be published on this page with a new 'last updated' date below.",
  },
];

function PrivacyPage() {
  return (
    <main className="min-h-screen">
      <TopUtilityStrip />
      <BurgerMenu />

      {/* Header */}
      <section className="border-b border-border bg-mesh">
        <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
          <p className="mb-4 text-[9px] font-bold tracking-[1.6px] text-gold">PRIVACY POLICY · LAST UPDATED DECEMBER 2026</p>
          <h1 className="font-display text-[35px] font-medium leading-[1.16] sm:text-[44px]">
            Privacy <span className="text-gold-gradient">Policy</span>
          </h1>
          <p className="mt-6 text-muted-foreground max-w-2xl leading-relaxed">
            {BRAND_NAME} — how we collect, use and protect your personal information when
            you enquire about visas, Umrah packages, tickets and other travel services.
          </p>
        </div>
      </section>

      {/* Policy sections */}
      <section className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-[72px]">
        <div className="space-y-10">
          {SECTIONS.map((s) => (
            <div key={s.heading}>
              <h2 className="font-display text-2xl text-gold-gradient mb-3">{s.heading}</h2>
              <p className="text-foreground/90 leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 rounded-md border border-border bg-secondary p-6 sm:p-8">
          <h2 className="font-display text-2xl mb-2">Questions about this policy?</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Contact us — we will be happy to explain anything in plain words.
          </p>
          <div className="flex flex-col gap-3 text-sm">
            <a href={`mailto:${LEAD_EMAIL}`} className="font-semibold text-gold hover:underline">
              {LEAD_EMAIL}
            </a>
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-gold hover:underline"
            >
              WhatsApp {WHATSAPP_DISPLAY}
            </a>
            <p className="text-muted-foreground">
              78 E Block, Architect Engineering Housing Society, Lahore, Pakistan
            </p>
          </div>
          <p className="mt-6 text-sm">
            <Link to="/contact" className="font-semibold text-gold hover:underline">
              Visit our Contact page →
            </Link>
          </p>
        </div>
      </section>

      <SiteFooter />
    </main>
  );
}
