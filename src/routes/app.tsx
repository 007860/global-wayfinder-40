import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CustomerApp } from "@/components/customer/CustomerApp";
import { SITE_URL, LOGO_URL } from "@/lib/seo";

const TITLE = "Al-Bahr Customer App | Umrah, Visas, Tickets & More";

export const Route = createFileRoute("/app")({
  head: () => ({
    meta: [
      { title: TITLE },
      {
        name: "description",
        content:
          "Send your Umrah, visit visa, air ticket, GAMCA, jobs abroad or Study in Germany request to Al-Bahr Horizon Travels and receive a clear quote in the app.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: TITLE },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/app` },
      { property: "og:image", content: LOGO_URL },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/app` }],
  }),
  component: CustomerAppPage,
});

function CustomerAppPage() {
  // Auth-driven, client-only shell (same pattern as /b2b): static shell
  // on the server, live app after mount — no hydration mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) {
    return (
      <div className="capp-shell">
        <main className="capp-main">
          <p className="capp-muted capp-center">Loading Al-Bahr Customer App…</p>
        </main>
      </div>
    );
  }
  return <CustomerApp />;
}
