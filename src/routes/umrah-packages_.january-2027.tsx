import { createFileRoute } from "@tanstack/react-router";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { LicenceDisclosure } from "@/components/LicenceDisclosure";
import { SITE_URL, LOGO_URL, breadcrumbLd, faqLd, jsonScript } from "@/lib/seo";

const URL = `${SITE_URL}/umrah-packages/january-2027`;
const TITLE =
  "January 2027 Umrah Packages from Lahore | 21 Days, Airblue Direct — Al Bahr Horizon Travels";
const DESC =
  "12 Jan–1 Feb 2027, 20 nights (12 Makkah + 8 Madinah), Airblue direct Lahore–Jeddah, 20kg + 7kg. Shuttle Sharing PKR 269,999, 700–800m PKR 289,999, 500–600m PKR 301,999 per person. WhatsApp +92 343 4762264.";

const RANGES = [
  {
    range: "Shuttle (Economy)",
    hotels: "Rawafed Al Asimah, Makkah (shuttle) + Manazil Al Marjaan, Madinah (shuttle)",
    sharing: "269,999",
    quad: "277,999",
    triple: "289,999",
    double: "316,999",
  },
  {
    range: "700–800m from Haram",
    hotels: "Al Masar Ajyad, Makkah (750–800m) + Diyar Safa, Madinah (700–750m)",
    sharing: "289,999",
    quad: "303,999",
    triple: "323,999",
    double: "368,999",
  },
  {
    range: "500–600m from Haram",
    hotels: "Al Juhani Ajyad, Makkah (500–550m) + Zahra Taiba 6, Madinah (500–600m)",
    sharing: "301,999",
    quad: "318,999",
    triple: "344,999",
    double: "398,999",
  },
];

const FAQS = [
  {
    q: "What are the January 2027 Umrah package dates from Lahore?",
    a: "This group departs Lahore on 12 January 2027 and returns on 1 February 2027 — 21 days, 20 nights (12 nights in Makkah and 8 nights in Madinah) on Airblue direct flights.",
  },
  {
    q: "How much does the January 2027 Umrah package cost?",
    a: "Per person: shuttle hotels Sharing PKR 269,999, Quad PKR 277,999, Triple PKR 289,999, Double PKR 316,999. Hotels 700–800m from the Haram start at PKR 289,999 sharing, and hotels 500–600m from the Haram start at PKR 301,999 sharing. Rates and availability can change — confirm on WhatsApp before booking.",
  },
  {
    q: "What is included in the January 2027 Umrah package?",
    a: "Umrah visa and insurance, return Airblue flights with 20kg checked baggage plus 7kg hand carry, Makkah and Madinah hotels, and Saudi transport. Bookings made by 7 January 2027 also include free Ziyarat in Makkah and Madinah under the New Year Offer.",
  },
  {
    q: "How do I book the January 2027 Umrah package?",
    a: "Message us on WhatsApp at +92 343 4762264. Your booking is confirmed with a written quotation before any payment.",
  },
];

export const Route = createFileRoute("/umrah-packages_/january-2027")({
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
        { name: "Umrah Packages", path: "/umrah-packages" },
        { name: "January 2027 Umrah", path: "/umrah-packages/january-2027" },
      ]),
      faqLd(FAQS),
    ),
  }),
  component: JanuaryUmrahPage,
});

function JanuaryUmrahPage() {
  return (
    <div className="min-h-screen bg-background">
      <TopUtilityStrip />
      <BurgerMenu />
      <main>
        <section className="border-b border-control bg-mesh">
          <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-16">
            <p className="mb-4 text-[9px] font-bold tracking-[1.6px] text-gold">
              JANUARY 2027 · UMRAH FROM LAHORE
            </p>
            <h1 className="max-w-4xl font-display text-[35px] font-medium leading-[1.16] text-foreground sm:text-[44px]">
              January 2027 Umrah Packages from Lahore — 21 Days
            </h1>
            <p className="mt-6 max-w-3xl text-sm leading-[1.85] text-muted-foreground sm:text-base">
              20 nights (12 nights Makkah + 8 nights Madinah) on Airblue direct flights from
              Lahore, with named hotels, distance from the Haram and full PKR prices per person —
              sharing from PKR 269,999.
            </p>
            <div className="mt-6 max-w-3xl rounded-lg border border-gold/40 bg-background/60 px-5 py-4">
              <p className="text-sm font-bold text-foreground sm:text-base">
                New Year Offer 2027: FREE Ziyarat (Makkah + Madinah)
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                On January Umrah package bookings made by 7 January 2027 only.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-[1280px] px-5 py-10 sm:px-8 sm:py-14">
          <h2 className="font-display text-[24px] font-medium text-foreground sm:text-[30px]">
            Flight Details — Airblue Direct
          </h2>
          <ul className="mt-5 max-w-3xl space-y-2 text-sm leading-[1.85] text-muted-foreground sm:text-base">
            <li>
              <strong className="text-foreground">12 Jan 2027:</strong> PA 470 Lahore 23:00 →
              Jeddah 03:15 (13 Jan)
            </li>
            <li>
              <strong className="text-foreground">01 Feb 2027:</strong> PA 471 Jeddah 04:30 →
              Lahore 11:35
            </li>
            <li>
              <strong className="text-foreground">Baggage:</strong> 20kg checked + 7kg hand carry
            </li>
            <li>
              <strong className="text-foreground">Stay:</strong> Makkah 12 nights + Madinah 8
              nights
            </li>
          </ul>

          <h2 className="mt-12 font-display text-[24px] font-medium text-foreground sm:text-[30px]">
            Package Rates (PKR per person)
          </h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-control text-muted-foreground">
                  <th className="py-3 pr-4 font-semibold">Hotel range</th>
                  <th className="py-3 pr-4 font-semibold">Hotels</th>
                  <th className="py-3 pr-4 font-semibold">Sharing</th>
                  <th className="py-3 pr-4 font-semibold">Quad</th>
                  <th className="py-3 pr-4 font-semibold">Triple</th>
                  <th className="py-3 font-semibold">Double</th>
                </tr>
              </thead>
              <tbody>
                {RANGES.map((r) => (
                  <tr key={r.range} className="border-b border-control/60">
                    <td className="py-4 pr-4 font-semibold text-foreground">{r.range}</td>
                    <td className="py-4 pr-4 text-muted-foreground">{r.hotels}</td>
                    <td className="py-4 pr-4 font-semibold text-foreground">{r.sharing}</td>
                    <td className="py-4 pr-4 text-muted-foreground">{r.quad}</td>
                    <td className="py-4 pr-4 text-muted-foreground">{r.triple}</td>
                    <td className="py-4 text-muted-foreground">{r.double}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-6 max-w-3xl text-sm leading-[1.85] text-muted-foreground sm:text-base">
            Includes: Visa &amp; insurance, return flights, hotels, Saudi transport. Rates and
            availability can change — confirm before booking. Every booking is confirmed with a
            written quotation on WhatsApp before any payment.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="https://wa.me/923434762264?text=Assalam-o-Alaikum%2C%20January%202027%20Umrah%20package%20(12%20Jan%E2%80%931%20Feb)%20ki%20booking%20details%20chahiye."
              className="inline-flex items-center rounded-full bg-foreground px-6 py-3 text-sm font-semibold text-background hover:opacity-90"
            >
              Book on WhatsApp: +92 343 4762264
            </a>
            <a
              href="/umrah-packages"
              className="inline-flex items-center rounded-full border border-control px-6 py-3 text-sm font-semibold text-foreground hover:underline"
            >
              All Umrah Packages
            </a>
          </div>

          <h2 className="mt-12 font-display text-[24px] font-medium text-foreground sm:text-[30px]">
            Frequently Asked Questions
          </h2>
          <div className="mt-5 max-w-3xl space-y-5">
            {FAQS.map((f) => (
              <div key={f.q}>
                <h3 className="text-sm font-bold text-foreground sm:text-base">{f.q}</h3>
                <p className="mt-1 text-sm leading-[1.85] text-muted-foreground">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <LicenceDisclosure />
      <SiteFooter />
    </div>
  );
}
