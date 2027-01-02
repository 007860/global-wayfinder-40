import { createFileRoute } from "@tanstack/react-router";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { Hero } from "@/components/Hero";
import { SiteFooter } from "@/components/SiteFooter";
import { PortalSections } from "@/components/PortalSections";
import { SITE_URL, LOGO_URL, faqLd, jsonScript } from "@/lib/seo";

const TITLE = "Umrah Packages Lahore 2027 | Travel Consultancy, Visas & Jobs Abroad | AL BAHR HORIZON";
const DESC =
  "January & Ramadan 2027 Umrah packages from Lahore, visit visa rates, GAMCA/Wafid medical appointments, overseas jobs abroad and study in Germany — Lahore travel consultancy. WhatsApp +92 343 4762264.";

const HOME_FAQS = [
  {
    q: "What services does AL BAHR HORIZON TRAVELS AND CONSULTANTS offer?",
    a: "Umrah packages, global visit visas, international air ticketing, GAMCA/Wafid medical appointments, jobs abroad and study abroad guidance — from our Lahore office.",
  },
  {
    q: "Where is the AL BAHR HORIZON office located?",
    a: "78 E Block, Architect Engineering Housing Society, Lahore, Pakistan 54600. Open Monday–Friday 10 AM–7 PM and Saturday 10 AM–5 PM; closed on Sunday.",
  },
  {
    q: "How do I book or get a price?",
    a: "Message us on WhatsApp at +92 343 4762264. Every booking is confirmed with a written quotation on WhatsApp before any payment.",
  },
  {
    q: "How do I choose the best Umrah consultancy in Lahore?",
    a: "Compare the named Makkah and Madinah hotels, distance from the Haram, airline, nights and sharing, quad, triple and double prices in writing before paying. AL BAHR HORIZON shows these details on its Umrah packages and confirms every booking with a written quotation on WhatsApp. Hajj packages are not currently offered.",
  },
  {
    q: "Which cities in Pakistan do you serve?",
    a: "We serve travellers across Pakistan, with a focus on Lahore, Islamabad, Bahawalnagar, Marla Chowk, Sahiwal and Pakpattan.",
  },
];

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: TITLE },
      {
        name: "description",
        content: DESC,
      },
      { property: "og:title", content: TITLE },
      {
        property: "og:description",
        content: DESC,
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/` },
      { property: "og:image", content: LOGO_URL },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESC },
      { name: "twitter:image", content: LOGO_URL },
    ],
    // No manual hero preload: the framework already preloads the
    // fetchPriority="high" hero <img>, and the manual tag duplicated it
    // (re-audit P3 — 4 image preloads competed on the home page).
    links: [{ rel: "canonical", href: `${SITE_URL}/` }],
    scripts: jsonScript(faqLd(HOME_FAQS)),
  }),
});

function Index() { return <main><TopUtilityStrip/><BurgerMenu/><Hero/><PortalSections/><SiteFooter/></main>; }
