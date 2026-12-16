import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { B2BPortal } from "@/components/b2b/B2BPortal";
import { InstallAppPrompt } from "@/components/b2b/InstallAppPrompt";
import { useB2BAppMode } from "@/components/b2b/appMode";
import { BrandLogo } from "@/components/BrandLogo";
import { B2B_OFFICE_ADDRESS, B2B_WHATSAPP_DISPLAY, B2B_WHATSAPP_LINK } from "@/lib/b2b";
import { SITE_URL, LOGO_URL, breadcrumbLd, jsonScript } from "@/lib/seo";

const URL = `${SITE_URL}/b2b`;
const TITLE = "B2B Partner Portal | AL BAHR HORIZON TRAVELS AND CONSULTANTS";
const DESC =
  "Official B2B Partner Portal of AL BAHR HORIZON TRAVELS AND CONSULTANTS (PVT.) LTD., Lahore. Approved travel agency partners sign in for daily visit-visa, air-ticket, Umrah and GAMCA rates and send requirements to our B2B desk.";

export const Route = createFileRoute("/b2b")({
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
        { name: "B2B Partner Portal", path: "/b2b" },
      ]),
    ),
  }),
  component: B2BPage,
});

function B2BPage() {
  const appMode = useB2BAppMode();
  // M20: the portal itself is auth-driven and client-only, so SSR used to
  // ship nothing but "Loading B2B Partner Portal…". Render a meaningful
  // static shell on the server (and until hydration), then swap in the
  // live portal after mount. Initial client render matches the SSR shell,
  // so there is no hydration mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Installed-app (PWA) view: no website chrome at all — the portal
  // renders its own fixed app shell with bottom navigation.
  if (appMode) return <B2BPortal appMode />;

  return (
    <main>
      {/* .b2b-site-chrome is hidden instantly by CSS in standalone
          display-mode, so the installed app never flashes the website
          header/footer before the app-mode hook runs. */}
      <div className="b2b-site-chrome">
        <TopUtilityStrip />
        <BurgerMenu />
      </div>
      {mounted ? <B2BPortal /> : <B2BShell />}
      <InstallAppPrompt />
      <div className="b2b-site-chrome">
        <SiteFooter />
      </div>
    </main>
  );
}

function B2BShell() {
  return (
    <div className="b2b-wrap" aria-busy="true">
      <section className="b2b-hero">
        <div className="b2b-hero-inner">
          <div className="b2b-hero-copy">
            <div className="b2b-logo-plate">
              <BrandLogo />
            </div>
            <p className="b2b-eyebrow">AL BAHR HORIZON TRAVELS &amp; CONSULTANTS (PVT.) LTD.</p>
            <h1 className="b2b-hero-title">B2B Partner Portal</h1>
            <p className="b2b-hero-sub">
              The official partner desk for travel agencies across Pakistan.
              Approved partners see our daily B2B rates and send ticketing,
              visit-visa, Umrah and GAMCA requirements directly to our Lahore
              team — no need to ask for rates again and again.
            </p>
            <ul className="b2b-trust-row">
              <li><span>SECP-registered Private Limited Company</span></li>
              <li><span>{B2B_OFFICE_ADDRESS}</span></li>
              <li>
                <span>
                  WhatsApp desk:{" "}
                  <a href={B2B_WHATSAPP_LINK} target="_blank" rel="noopener noreferrer">
                    {B2B_WHATSAPP_DISPLAY}
                  </a>
                </span>
              </li>
            </ul>
          </div>
          <div className="b2b-auth-card" role="status">
            <h2 className="b2b-card-title">Partner sign-in</h2>
            <p className="b2b-muted">
              Loading the secure partner sign-in… If this does not appear,
              please enable JavaScript or message our B2B desk on WhatsApp{" "}
              {B2B_WHATSAPP_DISPLAY}.
            </p>
          </div>
        </div>
      </section>
      <section className="b2b-section" aria-labelledby="b2b-shell-benefits">
        <h2 id="b2b-shell-benefits" className="b2b-section-title">
          What approved partners get
        </h2>
        <div className="b2b-benefits">
          <article className="b2b-benefit-card">
            <h3>Daily Rates Board</h3>
            <p>Visit-visa, air-ticket, Umrah package and GAMCA rates updated by our office — visible the moment you sign in.</p>
          </article>
          <article className="b2b-benefit-card">
            <h3>Requirement Desk</h3>
            <p>Send your client&apos;s requirement in one form. Our team quotes back inside the portal, so every case stays tracked.</p>
          </article>
          <article className="b2b-benefit-card">
            <h3>How it works</h3>
            <p>Register your agency, our Lahore team verifies and approves your account, then daily rates and the requirement desk unlock.</p>
          </article>
          <article className="b2b-benefit-card">
            <h3>Questions before registering?</h3>
            <p>
              Talk to our B2B desk on WhatsApp {B2B_WHATSAPP_DISPLAY} — or visit
              our office at {B2B_OFFICE_ADDRESS}.
            </p>
          </article>
        </div>
      </section>
    </div>
  );
}
