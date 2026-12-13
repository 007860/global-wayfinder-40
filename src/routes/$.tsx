import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";

export const Route = createFileRoute("/$")({
  // NOTE: do NOT throw notFound() in a loader here — the notFound flow gives
  // the right status but renders an empty SSR body (the lazy
  // notFoundComponent errors during renderToReadableStream), which is worse
  // for SEO than a soft 404. The real 404 status is set in src/server.ts
  // (rewriteSoft404), which rewrites this page's 200 to a 404 by URL.
  component: CatchAllComponent,
  head: () => ({
    meta: [
      { title: "Page Not Found | AL BAHR HORIZON TRAVELS AND CONSULTANTS" },
      {
        name: "description",
        content: "The page you are looking for does not exist.",
      },
      { name: "robots", content: "noindex, follow" },
    ],
  }),
});

function CatchAllComponent() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <TopUtilityStrip />
      <BurgerMenu />
      <main className="grid flex-1 place-items-center px-5 py-16">
        <div className="w-full max-w-md rounded-md border border-border bg-card p-8 text-center shadow-sm">
        <h1 className="text-7xl font-bold text-gold-gradient">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Sorry, the page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-gold-gradient text-[var(--midnight)] px-5 py-2.5 text-sm font-semibold hover:opacity-90 transition-opacity"
          >
            Go Home
          </Link>
          <Link
            to="/blogs"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-sm hover:border-primary hover:bg-secondary transition-colors"
          >
            View Blogs
          </Link>
          <Link
            to="/countries"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-sm hover:border-primary hover:bg-secondary transition-colors"
          >
            Countries
          </Link>
        </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
