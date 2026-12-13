import { createFileRoute, Link } from "@tanstack/react-router";
import { getBlogById } from "@/lib/listings.functions";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { breadcrumbLd, graphLd, jsonScript, SITE_URL, LOGO_URL } from "@/lib/seo";
import { LEAD_EMAIL, WHATSAPP_URL, WHATSAPP_DISPLAY } from "@/lib/countries";
import { ArrowLeft, Calendar, Mail, MapPin, MessageCircle } from "lucide-react";

type BlogRow = {
  id: string;
  title: string;
  query: string;
  country: string | null;
  cover_image: string | null;
  sections: { heading: string; body: string; image?: string | null }[];
  created_at: string;
};

export const Route = createFileRoute("/blogs/$id")({
  component: BlogDetailPage,
  // Server-side load so the article is in the HTML crawlers see — this is
  // what the /blogs list (modal-only, no per-article URL) could not do.
  loader: async ({ params }) => ({ blog: (await getBlogById({ data: params.id })) as BlogRow | null }),
  head: ({ loaderData }) => {
    const blog = (loaderData as { blog: BlogRow | null } | undefined)?.blog ?? null;
    if (!blog) {
      return {
        meta: [
          { title: "Article Not Found | AL BAHR HORIZON TRAVELS AND CONSULTANTS" },
          { name: "robots", content: "noindex, follow" },
        ],
      };
    }
    const description = (blog.sections[0]?.body ?? blog.title).slice(0, 160);
    const url = `${SITE_URL}/blogs/${blog.id}`;
    const image = blog.cover_image ?? LOGO_URL;
    return {
      meta: [
        { title: `${blog.title} | AL BAHR HORIZON` },
        { name: "description", content: description },
        { property: "og:title", content: blog.title },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { property: "og:image", content: image },
        { property: "article:published_time", content: blog.created_at },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: blog.title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: jsonScript(
        graphLd(
          {
            "@type": "Article",
            headline: blog.title,
            description,
            image,
            datePublished: blog.created_at,
            author: { "@type": "Organization", name: "AL BAHR HORIZON TRAVELS AND CONSULTANTS", url: SITE_URL },
            publisher: { "@type": "Organization", name: "AL BAHR HORIZON TRAVELS AND CONSULTANTS", url: SITE_URL },
          },
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Travel Briefs", path: "/blogs" },
            { name: blog.title, path: `/blogs/${blog.id}` },
          ]),
        ),
      ),
    };
  },
});

function BlogDetailPage() {
  const { blog } = Route.useLoaderData();

  if (!blog) {
    return (
      <main className="min-h-screen">
        <TopUtilityStrip />
        <BurgerMenu />
        <section className="max-w-3xl mx-auto px-6 pt-12 pb-20 text-center">
          <h1 className="font-display text-4xl">Article not found</h1>
          <p className="mt-4 text-muted-foreground">
            This article doesn&apos;t exist or was removed.
          </p>
          <Link
            to="/blogs"
            className="inline-flex items-center gap-2 mt-8 rounded-full bg-gold-gradient text-midnight px-5 py-3 font-semibold shadow-gold hover:opacity-95 transition-opacity"
          >
            <ArrowLeft className="size-4" /> Back to Travel Briefs
          </Link>
        </section>
        <SiteFooter />
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      <TopUtilityStrip />
      <BurgerMenu />

      <article className="max-w-3xl mx-auto px-6 pt-12 pb-16">
        <Link
          to="/blogs"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-gold mb-8"
        >
          <ArrowLeft className="size-4" /> Back to Travel Briefs
        </Link>

        {blog.country && (
          <p className="text-xs tracking-[0.3em] text-gold mb-3">{blog.country.toUpperCase()}</p>
        )}
        <h1 className="font-display text-4xl sm:text-5xl leading-tight">{blog.title}</h1>
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="size-4" />
          {new Date(blog.created_at).toLocaleDateString()}
          {blog.country && (
            <>
              <span className="mx-1">·</span>
              <MapPin className="size-4" />
              {blog.country}
            </>
          )}
        </p>

        {blog.cover_image && (
          <img
            src={blog.cover_image}
            alt={blog.title}
            className="mt-8 w-full aspect-[16/9] object-cover rounded-2xl border border-white/10"
          />
        )}

        <div className="mt-10 space-y-10">
          {blog.sections.map((s, i) => (
            <section key={i}>
              <h2 className="font-display text-2xl sm:text-3xl text-gold-gradient mb-4">
                {s.heading}
              </h2>
              {s.image && (
                <img
                  src={s.image}
                  alt={s.heading}
                  className="rounded-xl mb-4 w-full aspect-[16/9] object-cover"
                  loading="lazy"
                />
              )}
              <p className="text-base text-foreground/90 leading-8 whitespace-pre-line break-words">{s.body}</p>
            </section>
          ))}
        </div>

        {/* Talk to a consultant */}
        <section className="mt-14 rounded-2xl border border-gold/40 bg-midnight-light/60 p-6 sm:p-8">
          <h2 className="font-display text-2xl mb-2">Talk to a consultant</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Questions about this guide? Message us and we will help you with the next step.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-book flex items-center justify-between gap-4 rounded-2xl bg-[#25D366] text-midnight px-5 py-4 font-semibold shadow-elev"
            >
              <span className="flex items-center gap-3">
                <MessageCircle className="size-5" />
                WhatsApp us live
              </span>
              <span className="text-xs tracking-widest opacity-80">{WHATSAPP_DISPLAY}</span>
            </a>
            <a
              href={`mailto:${LEAD_EMAIL}`}
              className="flex items-center justify-between gap-4 rounded-2xl border border-gold/40 px-5 py-4 font-medium hover:bg-gold/10 transition-colors"
            >
              <span className="flex items-center gap-3">
                <Mail className="size-5 text-gold" />
                Email our consultants
              </span>
            </a>
          </div>
          <p className="mt-6 text-sm">
            <Link to="/visit-visas" className="text-gold hover:underline">
              See all visit visa prices →
            </Link>
          </p>
        </section>
      </article>

      <SiteFooter />
    </main>
  );
}
