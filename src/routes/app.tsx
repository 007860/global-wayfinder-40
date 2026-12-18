import { createFileRoute } from "@tanstack/react-router";
import { UnifiedApp } from "@/components/app/UnifiedApp";
import { SITE_URL, LOGO_URL } from "@/lib/seo";
import { MAKKAH_HD_IMAGE } from "@/lib/makkah-image";

const TITLE = "Al-Bahr App | Umrah, Visas, Tickets & More";
const DESC =
  "One app for Al-Bahr Horizon Travels customers and B2B agents: Umrah, visit visas, air tickets, GAMCA, jobs abroad, Study in Germany and tours.";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/app` },
      { property: "og:image", content: LOGO_URL },
    ],
    links: [
      { rel: "canonical", href: `${SITE_URL}/app` },
      { rel: "preload", as: "image", href: MAKKAH_HD_IMAGE },
      { rel: "preload", as: "image", href: "/logo.png" },
    ],
  }),
  // UnifiedApp renders the Makkah splash screen on the server and the
  // same screen first on the client (role/admin recognition runs in
  // effects after mount), so there is no hydration mismatch and the
  // installed app opens straight onto the welcome screen.
  component: UnifiedApp,
});
