import { createFileRoute, Link } from "@tanstack/react-router";
import { UmrahEngine } from "@/components/UmrahEngine";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { LicenceDisclosure } from "@/components/LicenceDisclosure";
import { getUmrahPackages } from "@/lib/listings.functions";
import { toUmrahPkg } from "@/lib/listings";
import { SITE_URL, LOGO_URL, breadcrumbLd, faqLd, jsonScript } from "@/lib/seo";

const URL = `${SITE_URL}/umrah-packages`;

type Pkg = ReturnType<typeof toUmrahPkg>;

// Copy is derived from the live package list so counts/prices can never go
// stale as groups expire; with no live groups it falls back to evergreen
// wording with no numbers at all.
function summarize(packages: Pkg[]) {
  const cities = [...new Set(packages.map((x) => x.departureCity).filter(Boolean))];
  const airlines = [...new Set(packages.map((x) => x.airline).filter(Boolean))];
  const sharing = packages.map((x) => x.prices.sharing).filter((n) => n > 0);
  const nights = [...new Set(packages.map((x) => x.totalNights).filter((n): n is number => !!n))].sort((a, b) => a - b);
  const month = packages.find((x) => x.monthLabel)?.monthLabel ?? "";
  return {
    count: packages.length,
    cities,
    airlines,
    nights,
    month,
    minSharing: sharing.length ? Math.min(...sharing) : null,
  };
}
type Summary = ReturnType<typeof summarize>;
const cityList = (s: Summary) => (s.cities.length ? s.cities.join(" & ") : "Lahore & Karachi");
const fmt = (n: number) => `PKR ${n.toLocaleString("en-US")}`;

function titleFor(s: Summary) {
  return `Umrah Packages from ${cityList(s)} 2026-27${s.month ? ` | ${s.month}` : ""} | Prices & Hotels | AL BAHR HORIZON`;
}
function descFor(s: Summary) {
  const base = `${s.month ? `${s.month} ` : ""}Umrah groups from ${cityList(s)} with named Makkah & Madinah hotels, distance from Haram and PKR prices for sharing, quad, triple and double rooms.`;
  return s.minSharing
    ? `${base} Sharing from ${fmt(s.minSharing)} — book on WhatsApp.`
    : `${base} Latest departures and prices on WhatsApp.`;
}
function faqsFor(s: Summary) {
  return [
    {
      q: "How much does an Umrah package cost from Pakistan?",
      a: `Prices depend on the Makkah and Madinah hotels, distance from the Haram, room occupancy and departure date.${s.minSharing ? ` Current groups are priced from ${fmt(s.minSharing)} sharing.` : ""} Every package shows sharing, quad, triple and double rates, and the final quote is confirmed on WhatsApp before any payment.`,
    },
    {
      q: "Which cities do Umrah departures leave from?",
      a: `${s.count ? `Current groups (${s.count} listed) depart from ${cityList(s)}.` : `Groups depart from ${cityList(s)}.`} If you are travelling from Islamabad, Bahawalnagar, Sahiwal, Pakpattan or Marla Chowk, message us on WhatsApp and we will arrange your travel with the same packages.`,
    },
    {
      q: "How long are the Umrah packages?",
      a: s.nights.length
        ? `Current groups are ${s.nights.join(", ")} nights, with Makkah and Madinah stays shown on every package. A custom package builder also lets you choose your hotels, duration and room type.`
        : "Group durations vary by departure, with Makkah and Madinah stays shown on every package. A custom package builder also lets you choose your hotels, duration and room type.",
    },
    {
      q: "What is included in an Umrah package?",
      a: "Umrah visa, return air ticket, Makkah and Madinah hotel accommodation, transport in Saudi Arabia, and ziarat guidance.",
    },
    {
      q: "How do I book an Umrah package?",
      a: "Choose a package and tap Book Now, or message us on WhatsApp at +92 343 4762264. Your booking is confirmed with a written quotation before any payment.",
    },
    {
      q: "What are the cheapest economy Umrah packages from Lahore?",
      a: "Economy sharing rooms with shuttle-service hotels are usually the lowest-priced option. Compare the hotel distance from the Haram, nights, airline and sharing price on each package, then confirm the final written quote on WhatsApp before paying.",
    },
    {
      q: "Do you offer Ramadan Umrah packages?",
      a: "Ramadan Umrah departures are announced when confirmed groups are available. Message us on WhatsApp for the latest Ramadan dates, hotels and prices; nothing is confirmed until you receive a written quotation.",
    },
    {
      q: "Are the departure dates on this page fixed?",
      a: "Only upcoming departures are listed — booking for each group closes 48 hours before departure, and departed groups are removed automatically. New dates are added regularly; ask on WhatsApp for the latest departures.",
    },
  ];
}

export const Route = createFileRoute("/umrah-packages")({
  // Server-side load so the verified packages are in the HTML crawlers see
  // (previously the engine fetched them client-side and search engines saw
  // the empty "Loading packages…" state). Same pattern as /blogs.
  loader: async () => ({ packages: (await getUmrahPackages()).map(toUmrahPkg) }),
  head: ({ loaderData }) => {
    const s = summarize((loaderData as { packages: Pkg[] } | undefined)?.packages ?? []);
    const TITLE = titleFor(s);
    const DESC = descFor(s);
    return {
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
      ]),
      faqLd(faqsFor(s)),
    ),
    };
  },
  component: UmrahPage,
});

function UmrahPage() {
  const { packages } = Route.useLoaderData();
  const s = summarize(packages);
  return (
    <div className="min-h-screen bg-background">
      <TopUtilityStrip />
      <BurgerMenu />
      <main>
        <section className="border-b border-control bg-mesh">
          <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 sm:py-16">
            <p className="mb-4 text-[9px] font-bold tracking-[1.6px] text-gold">UMRAH PACKAGES · PAKISTAN</p>
            <h1 className="max-w-4xl font-display text-[35px] font-medium leading-[1.16] text-foreground sm:text-[44px]">Umrah Packages from {cityList(s)}</h1>
        <p className="mt-6 max-w-3xl text-sm leading-[1.85] text-muted-foreground sm:text-base">
          {s.count
            ? `${s.month ? `${s.month} ` : ""}groups depart from ${cityList(s)} (${s.count} currently listed)${s.airlines.length ? ` on ${s.airlines.join(" and ")}` : ""} — with named hotels, distance from the Haram and full PKR prices per person${s.minSharing ? `, sharing from ${fmt(s.minSharing)}` : ""}.`
            : `Groups depart from ${cityList(s)} — with named hotels, distance from the Haram and full PKR prices per person. Message us on WhatsApp for the latest departures and prices.`}{" "}
          Every booking is confirmed with a written quotation on WhatsApp before any payment.
        </p>
        <p className="mt-3 max-w-3xl text-sm text-muted-foreground">
          Only upcoming departures are listed — booking closes 48 hours before each departure, and departed groups are removed automatically.
          New dates are added regularly; message us on WhatsApp for the latest departures.
        </p>
        <p className="mt-4 max-w-3xl text-sm text-muted-foreground">
          January departure:{" "}
          <a href="/umrah-packages/january-2027" className="font-semibold text-gold hover:underline">
            January 2027 Umrah Packages from Lahore (12 Jan–1 Feb, sharing from PKR 269,999)
          </a>
        </p>
        <p className="mt-4 max-w-3xl text-sm text-muted-foreground">
          Travelling from another city?{" "}
          <Link to="/umrah-from-lahore" className="font-semibold text-gold hover:underline">Umrah from Lahore</Link>
          {" · "}
          <Link to="/umrah-from-islamabad" className="font-semibold text-gold hover:underline">Umrah from Islamabad</Link>
          {" · "}
          <Link to="/umrah-from-bahawalnagar" className="font-semibold text-gold hover:underline">Umrah from Bahawalnagar</Link>
          {" · "}
          <Link to="/umrah-from-marla-chowk" className="font-semibold text-gold hover:underline">Umrah from Marla Chowk</Link>
          {" · "}
          <Link to="/umrah-from-sahiwal" className="font-semibold text-gold hover:underline">Umrah from Sahiwal</Link>
          {" · "}
          <Link to="/umrah-from-pakpattan" className="font-semibold text-gold hover:underline">Umrah from Pakpattan</Link>
            </p>
        <p className="mt-4 max-w-3xl text-sm text-muted-foreground">
          Planning your trip? Read our{" "}
          <Link to="/blogs" className="font-semibold text-gold hover:underline">travel briefs</Link>{" "}
          for visa and destination guides for Pakistani travellers.
        </p>
          </div>
        </section>
        <UmrahEngine packages={packages} />
      </main>
      <LicenceDisclosure />
      <SiteFooter />
    </div>
  );
}
