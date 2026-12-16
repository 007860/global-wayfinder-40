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
    body: "When you enquire about a visa, Umrah package, ticket, hotel, job, study programme or other service, we collect only the details needed to help you: your name, phone/WhatsApp number, email address, city, and the travel details you share (such as destination, travel dates, passport number and expiry, and visa details). For some services we may also ask for copies of your CNIC, passport bio page, photographs, bank statement or other supporting documents — usually sent by you on WhatsApp or email. B2B partner agents additionally provide agency details and business documents (for example NTN or licence copies) when they register. We do not collect payment card details through this website.",
  },
  {
    heading: "Passport photos and MRZ check on this website",
    body: "If a form on this website asks you to choose a passport bio-page photo, the photo is only previewed and checked in your own browser — it is not uploaded to our server by that form, and our consultant will ask for the copy on WhatsApp if it is needed. The optional MRZ (machine-readable zone) check also runs in your browser: it verifies the ICAO check digits to confirm the passport format, and the result (not the photo) may be included with your enquiry. This is not a NADRA or government database check.",
  },
  {
    heading: "How we use your information",
    body: "We use your information to answer your enquiry, prepare quotations, make bookings and applications with airlines, hotels, embassies, operators and other providers on your behalf, and to keep you updated about your application or booking. We do not sell, rent or share your personal information for marketing by other companies. We only share details with the providers that need them to fulfil the service you asked for, and partner/operator details are shared with you in the written quotation before payment.",
  },
  {
    heading: "Service providers that process your data for us",
    body: "This website is hosted on Vercel. Enquiry and B2B portal data (such as lead records, partner accounts, rates and requests) is stored in a Supabase database. When you submit a form, the details are emailed to our office inbox through Google Gmail (delivered via the Lovable connector gateway), so the email — including any passport number you entered — is stored in that Gmail mailbox. Homepage and B2B inquiry details (name, phone, city, service and destination) may also be forwarded to Make (make.com), an automation service we use to route leads, when that forwarding is switched on. These providers process data only to run these services for us and under their own privacy policies.",
  },
  {
    heading: "WhatsApp and email messages",
    body: "Most of our customers reach us on WhatsApp. Messages and document copies you send us on WhatsApp are handled under WhatsApp's (Meta's) own privacy policy as well as this one, and we use them only for your enquiry and booking. Our business email is albahrtravelconsultants@gmail.com. Please do not send passwords or one-time codes to us by any channel.",
  },
  {
    heading: "Cookies, local storage and analytics",
    body: "This website uses basic visit counting and the storage needed to keep B2B partner users signed in. We do not use advertising trackers. You can block cookies in your browser settings; public pages will still work, though B2B sign-in may not.",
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
