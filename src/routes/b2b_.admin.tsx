import { createFileRoute } from "@tanstack/react-router";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { B2BAdmin } from "@/components/b2b/B2BAdmin";
import { useB2BAppMode } from "@/components/b2b/appMode";
import { SITE_URL } from "@/lib/seo";

const TITLE = "B2B Admin Panel | AL BAHR HORIZON TRAVELS AND CONSULTANTS";

export const Route = createFileRoute("/b2b_/admin")({
  head: () => ({
    meta: [
      { title: TITLE },
      {
        name: "description",
        content:
          "Admin panel for the AL BAHR HORIZON B2B Partner Portal — partner approvals, daily rates and requirement quotes.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: TITLE },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/b2b/admin` },
    ],
  }),
  component: B2BAdminPage,
});

function B2BAdminPage() {
  const appMode = useB2BAppMode();

  // Installed-app (PWA) view (re-audit B3): admin stays inside the app
  // shell — no website header/footer, no page scroll. Push deep-links
  // to /b2b/admin?tab=requests land here too.
  if (appMode) return <B2BAdmin appMode />;

  return (
    <main>
      {/* .b2b-site-chrome is hidden instantly by CSS in standalone
          display-mode, so the installed app never flashes the website
          header/footer before the app-mode hook runs. */}
      <div className="b2b-site-chrome">
        <TopUtilityStrip />
        <BurgerMenu />
      </div>
      <B2BAdmin />
      <div className="b2b-site-chrome">
        <SiteFooter />
      </div>
    </main>
  );
}
