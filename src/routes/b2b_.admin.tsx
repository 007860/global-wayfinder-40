import { createFileRoute } from "@tanstack/react-router";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { B2BAdmin } from "@/components/b2b/B2BAdmin";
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
  return (
    <main>
      <TopUtilityStrip />
      <BurgerMenu />
      <B2BAdmin />
      <SiteFooter />
    </main>
  );
}
