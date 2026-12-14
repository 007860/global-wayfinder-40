import { createFileRoute } from "@tanstack/react-router";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { B2BPortal } from "@/components/b2b/B2BPortal";
import { useB2BAppMode } from "@/components/b2b/appMode";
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
      <B2BPortal />
      <div className="b2b-site-chrome">
        <SiteFooter />
      </div>
    </main>
  );
}
