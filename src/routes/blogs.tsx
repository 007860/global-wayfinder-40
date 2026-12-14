import { createFileRoute, Link, Outlet, useMatch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { getBlogs } from "@/lib/listings.functions";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { breadcrumbLd, graphLd, jsonScript, SITE_URL, LOGO_URL } from "@/lib/seo";
import { ArrowLeft, Calendar, MapPin } from "lucide-react";

export const Route = createFileRoute("/blogs")({
  component: BlogsPage,
  // Server-side load so the briefs are in the HTML crawlers see. Previously
  // the page fetched them client-side only and search engines saw an empty
  // list ("No briefs yet").
  loader: async () => {
    try {
      return { blogs: (await getBlogs()) as unknown as BlogRow[] };
    } catch {
      return { blogs: [] as BlogRow[] };
    }
  },
  // On /blogs/$id the article route sets its own title/canonical; returning
  // the listing head there too would emit a second canonical pointing at
  // /blogs and tell Google every article is a duplicate of the listing.
  head: ({ match }) =>
    match?.pathname && match.pathname !== "/blogs"
      ? {}
      : {
    meta: [
      { title: "Travel Intelligence Blogs for Pakistani Travellers | AL BAHR HORIZON" },
      {
        name: "description",
        content:
          "Visa, embassy, and travel intelligence briefs for Pakistani travellers. Updated live by AL BAHR HORIZON TRAVELS AND CONSULTANTS.",
      },
      { property: "og:title", content: "Travel Intelligence Blogs — AL BAHR HORIZON" },
      {
        property: "og:description",
        content:
          "Live visa, embassy and Gulf medical briefs from AL BAHR HORIZON — practical updates for Pakistani travellers heading to the Gulf and Europe.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${SITE_URL}/blogs` },
      { property: "og:image", content: LOGO_URL },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Travel Intelligence Blogs — AL BAHR HORIZON" },
      {
        name: "twitter:description",
        content:
          "Live visa, embassy and Gulf medical briefs from AL BAHR HORIZON — practical updates for Pakistani travellers heading to the Gulf and Europe.",
      },
      { name: "twitter:image", content: LOGO_URL },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/blogs` }],
    // jsonScript escapes <, >, & so DB-driven strings can never break
    // out of the JSON-LD <script> element (audit C1).
    scripts: jsonScript(
      graphLd(
        {
          "@type": "CollectionPage",
          name: "Travel Intelligence Blogs",
          description:
            "Visa, embassy and travel intelligence briefs by AL BAHR HORIZON TRAVELS AND CONSULTANTS.",
          url: `${SITE_URL}/blogs`,
        },
        breadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Travel Briefs", path: "/blogs" },
        ]),
      ),
    ),
      },
});

type BlogRow = {
  id: string;
  title: string;
  query: string;
  country: string | null;
  cover_image: string | null;
  // Raw JSONB; the list page never renders it (detail page validates).
  sections: unknown;
  created_at: string;
};

function BlogsPage() {
  // /blogs/$id is a CHILD route of /blogs, so this parent component still
  // renders when an article is open. Without an <Outlet /> the child never
  // shows: the URL and tab title change but the list stays on screen.
  // Render the child (article detail) instead of the list in that case.
  const detailMatch = useMatch({ from: "/blogs/$id", shouldThrow: false });
  const { blogs: initialBlogs } = Route.useLoaderData();
  const [blogs, setBlogs] = useState<BlogRow[]>(initialBlogs ?? []);
  const [loading, setLoading] = useState(!(initialBlogs && initialBlogs.length > 0));
  const [loadError, setLoadError] = useState(false);

  // Fallback: if the server load returned nothing, fetch client-side as before.
  useEffect(() => {
    if (initialBlogs && initialBlogs.length > 0) return;
    (async () => {
      try {
        const { data, error } = await supabase
          .from("blogs")
          .select("id,title,query,country,cover_image,sections,created_at")
          .order("created_at", { ascending: false })
          .limit(500);
        if (error) throw error;
        setBlogs((data as unknown as BlogRow[]) ?? []);
      } catch {
        // Env missing / network failure: error state instead of spinning
        // on "Loading…" or falsely claiming there are no briefs.
        setLoadError(true);
      } finally {
        setLoading(false);
      }
    })();
  }, [initialBlogs]);

  if (detailMatch) return <Outlet />;

  return (
    <main className="min-h-screen">
      <TopUtilityStrip />
      <BurgerMenu />

      <section className="mx-auto max-w-[1280px] px-5 pb-12 pt-12 sm:px-8 sm:pt-16">
        <Link
          to="/"
          className="mb-8 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-gold"
        >
          <ArrowLeft className="size-4" /> Back to home
        </Link>
        <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">INTELLIGENCE LIBRARY</p>
        <h1 className="font-display text-[35px] font-medium leading-[1.16] sm:text-[44px]">
          Recent <span className="text-gold-gradient">Global Travel</span> Intelligence Blogs
        </h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          Live-generated visa & travel briefs. Click any card to read.
        </p>
      </section>

      <section className="mx-auto max-w-[1280px] px-5 pb-12 sm:px-8 sm:pb-[72px]">
        {loading ? (
          <p className="text-muted-foreground" role="status">Loading…</p>
        ) : loadError && blogs.length === 0 ? (
          <div className="rounded-md border border-border bg-card p-12 text-center shadow-sm" role="alert">
            <p className="text-muted-foreground">
              Travel briefs could not be loaded right now. Please check your connection and try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
            >
              Try again
            </button>
          </div>
        ) : blogs.length === 0 ? (
          <div className="rounded-md border border-border bg-card p-12 text-center shadow-sm">
            <p className="text-muted-foreground">
              No briefs yet — check back soon for fresh travel and visa intelligence updates.
            </p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {blogs.map((b) => (
              <Link
                key={b.id}
                to="/blogs/$id"
                params={{ id: b.id }}
                className="group overflow-hidden rounded-md border border-border bg-card text-left shadow-sm transition-all hover:-translate-y-1 hover:border-primary"
              >
                {b.cover_image && (
                  <div className="aspect-[16/10] overflow-hidden bg-secondary">
                    <img
                      src={b.cover_image}
                      alt={b.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      loading="lazy"
                      decoding="async"
                      width={1600}
                      height={1000}
                    />
                  </div>
                )}
                <div className="p-5">
                  <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
                    {b.country && (
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3 text-gold" /> {b.country}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Calendar className="size-3" />
                      {new Date(b.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
                    </span>
                  </div>
                  <h2 className="font-display text-xl group-hover:text-gold-gradient">
                    {b.title}
                  </h2>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <SiteFooter />
    </main>
  );
}

