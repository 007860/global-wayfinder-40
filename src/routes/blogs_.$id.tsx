import { createFileRoute, Link } from "@tanstack/react-router";
import { getBlogById } from "@/lib/listings.functions";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { breadcrumbLd, graphLd, jsonScript, SITE_URL, LOGO_URL } from "@/lib/seo";
import { LEAD_EMAIL, WHATSAPP_URL, WHATSAPP_DISPLAY } from "@/lib/countries";
import { ArrowLeft, Calendar, Mail, MapPin, MessageCircle } from "lucide-react";
import { imageSrcSet, sizedImage } from "@/lib/images";

type BlogSection = { heading: string; body: string; image: string | null };

type BlogRow = {
  id: string;
  title: string;
  query: string;
  country: string | null;
  cover_image: string | null;
  // Raw JSONB from the database — never trust its shape (audit C1: a
  // malformed sections value used to crash the article page). Always
  // render through normalizeSections() below.
  sections: unknown;
  created_at: string;
};

/** Keep only well-formed {heading, body, image?} sections; drop the rest. */
function normalizeSections(raw: unknown): BlogSection[] {
  if (!Array.isArray(raw)) return [];
  const sections: BlogSection[] = [];
  for (const item of raw.slice(0, 100)) {
    if (!item || typeof item !== "object") continue;
    const { heading, body, image } = item as Record<string, unknown>;
    if (typeof heading !== "string" && typeof body !== "string") continue;
    sections.push({
      heading: typeof heading === "string" ? heading : "",
      body: typeof body === "string" ? body : "",
      image: safeImageUrl(image),
    });
  }
  return sections;
}

/** Only http(s) or same-origin image URLs; anything else is dropped. */
function safeImageUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const url = raw.trim();
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? url : null;
  } catch {
    return null;
  }
}

// Underscore = un-nested from /blogs (URL stays /blogs/<id>) so the listing
// route's head/loader never run here — see blogs.tsx (re-audit S1).
export const Route = createFileRoute("/blogs_/$id")({
  component: BlogDetailPage,
  // Server-side load so the article is in the HTML crawlers see — this is
  // what the /blogs list (modal-only, no per-article URL) could not do.
  loader: async ({ params }) => {
    try {
      return { blog: (await getBlogById({ data: params.id })) as BlogRow | null };
    } catch {
      // Degrade to the not-found state (404 + noindex via server.ts) instead
      // of a 500 if the DB/env is unavailable — same pattern as /blogs.
      return { blog: null };
    }
  },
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
    const description = (normalizeSections(blog.sections)[0]?.body || blog.title).slice(0, 160);
    const url = `${SITE_URL}/blogs/${blog.id}`;
    const image = safeImageUrl(blog.cover_image) ?? LOGO_URL;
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
            mainEntityOfPage: { "@type": "WebPage", "@id": url },
            author: { "@type": "Organization", name: "AL BAHR HORIZON TRAVELS AND CONSULTANTS", url: SITE_URL },
            publisher: {
              "@type": "Organization",
              name: "AL BAHR HORIZON TRAVELS AND CONSULTANTS",
              url: SITE_URL,
              logo: { "@type": "ImageObject", url: LOGO_URL },
            },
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
  const sections = blog ? normalizeSections(blog.sections) : [];
  const coverImage = blog ? safeImageUrl(blog.cover_image) : null;
  const publishedDate = blog ? new Date(blog.created_at) : null;

  if (!blog) {
    return (
      <main className="min-h-screen">
        <TopUtilityStrip />
        <BurgerMenu />
        <section className="mx-auto max-w-3xl px-5 py-12 text-center sm:px-8 sm:py-[72px]">
          <h1 className="font-display text-[35px] font-medium leading-[1.16]">Article not found</h1>
          <p className="mt-4 text-muted-foreground">
            This article doesn&apos;t exist or was removed.
          </p>
          <Link
            to="/blogs"
            className="mt-8 inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-gold-gradient px-5 py-3 font-semibold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90"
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

      <article className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        <Link
          to="/blogs"
          className="mb-8 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-gold"
        >
          <ArrowLeft className="size-4" /> Back to Travel Briefs
        </Link>

        {blog.country && (
          <p className="mb-3 text-[9px] font-bold tracking-[1.6px] text-gold">{blog.country.toUpperCase()}</p>
        )}
        <h1 className="font-display text-[35px] font-medium leading-[1.16] sm:text-[44px]">{blog.title}</h1>
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="size-4" />
          {new Date(blog.created_at).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
          {blog.country && (
            <>
              <span className="mx-1">·</span>
              <MapPin className="size-4" />
              {blog.country}
            </>
          )}
        </p>

        {coverImage && (
          <img
            src={sizedImage(coverImage, 1200)}
            srcSet={imageSrcSet(coverImage, [640, 960, 1280])}
            sizes="(min-width: 768px) 768px, 100vw"
            alt={blog.title}
            className="mt-8 aspect-[16/9] w-full rounded-md border border-border object-cover"
            width={1280}
            height={720}
            fetchPriority="high"
            decoding="async"
          />
        )}

        <div className="mt-10 space-y-10">
          {sections.map((s, i) => (
            <section key={i}>
              <h2 className="mb-4 font-display text-2xl text-gold-gradient sm:text-[29px]">
                {s.heading}
              </h2>
              {s.image && (
                <img
                  src={sizedImage(s.image, 960)}
                  srcSet={imageSrcSet(s.image, [640, 960, 1280])}
                  sizes="(min-width: 768px) 768px, 100vw"
                  alt={s.heading}
                  className="mb-4 aspect-[16/9] w-full rounded-md border border-border object-cover"
                  width={1280}
                  height={720}
                  loading="lazy"
                  decoding="async"
                  fetchPriority="low"
                />
              )}
              <p className="text-foreground/90 leading-relaxed whitespace-pre-line">{s.body}</p>
            </section>
          ))}
        </div>

        {/* Talk to a consultant */}
        <section className="mt-14 rounded-md border border-border bg-secondary p-6 sm:p-8">
          <h2 className="font-display text-2xl mb-2">Talk to a consultant</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Questions about this guide? Message us and we will help you with the next step.
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-12 items-center justify-between gap-4 rounded-md bg-gold-gradient px-5 py-3.5 font-semibold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90"
            >
              <span className="flex items-center gap-3">
                <MessageCircle className="size-5" />
                WhatsApp us live
              </span>
              <span className="text-xs tracking-widest opacity-80">{WHATSAPP_DISPLAY}</span>
            </a>
            <a
              href={`mailto:${LEAD_EMAIL}`}
              className="flex min-h-12 items-center justify-between gap-4 rounded-md border border-border bg-card px-5 py-3.5 font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
            >
              <span className="flex items-center gap-3">
                <Mail className="size-5 text-gold" />
                Email our consultants
              </span>
            </a>
          </div>
          <p className="mt-6 text-sm">
            <Link to="/visit-visas" className="font-semibold text-gold hover:underline">
              See all visit visa prices →
            </Link>
          </p>
        </section>
      </article>

      <SiteFooter />
    </main>
  );
}
