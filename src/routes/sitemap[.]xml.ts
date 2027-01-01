import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { getBlogs } from "@/lib/listings.functions";

const BASE_URL = "https://www.albahrtravels.com";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const entries: { path: string; changefreq: string; priority: string; lastmod?: string }[] = [
          { path: "/", changefreq: "weekly", priority: "1.0" },
          { path: "/umrah-packages", changefreq: "weekly", priority: "0.9" },
          { path: "/umrah-packages/january-2027", changefreq: "weekly", priority: "0.9" },
          { path: "/umrah-from-lahore", changefreq: "weekly", priority: "0.8" },
          { path: "/umrah-from-islamabad", changefreq: "weekly", priority: "0.8" },
          { path: "/umrah-from-bahawalnagar", changefreq: "weekly", priority: "0.8" },
          { path: "/umrah-from-marla-chowk", changefreq: "weekly", priority: "0.8" },
          { path: "/umrah-from-sahiwal", changefreq: "weekly", priority: "0.8" },
          { path: "/umrah-from-pakpattan", changefreq: "weekly", priority: "0.8" },
          { path: "/medical-appointments", changefreq: "monthly", priority: "0.9" },
          { path: "/visit-visas", changefreq: "monthly", priority: "0.9" },
          { path: "/jobs", changefreq: "weekly", priority: "0.9" },
          { path: "/jobs/turkey", changefreq: "weekly", priority: "0.8" },
          { path: "/jobs/poland", changefreq: "weekly", priority: "0.8" },
          { path: "/jobs/albania", changefreq: "weekly", priority: "0.8" },
          { path: "/study-in-germany", changefreq: "monthly", priority: "0.9" },
          { path: "/b2b", changefreq: "monthly", priority: "0.6" },
          { path: "/corporate-travel", changefreq: "monthly", priority: "0.8" },
          { path: "/blogs", changefreq: "daily", priority: "0.8" },
          { path: "/about", changefreq: "monthly", priority: "0.7" },
          { path: "/contact", changefreq: "monthly", priority: "0.8" },
          { path: "/privacy", changefreq: "yearly", priority: "0.3" },
          { path: "/countries", changefreq: "monthly", priority: "0.7" },
          { path: "/study-in-italy", changefreq: "monthly", priority: "0.9" },
          { path: "/study-in-china", changefreq: "monthly", priority: "0.9" },
          { path: "/study-in-hungary", changefreq: "monthly", priority: "0.9" },
          { path: "/study-in-south-korea", changefreq: "monthly", priority: "0.9" },
          { path: "/study-in-turkey", changefreq: "monthly", priority: "0.9" },
        ];
        // Individual blog articles, so new posts are discoverable by crawlers.
        // A failure here must never break the sitemap — fall back to the
        // static list above.
        try {
          const blogs = (await getBlogs()) as { id: string; created_at: string }[];
          for (const b of blogs) {
            entries.push({
              path: `/blogs/${b.id}`,
              changefreq: "weekly",
              priority: "0.7",
              // Real publish date only — no invented lastmod for static pages.
              lastmod: b.created_at ? new Date(b.created_at).toISOString().slice(0, 10) : undefined,
            });
          }
        } catch {
          // Static sitemap only.
        }
        const urls = entries.map(
          (e) =>
            `  <url><loc>${BASE_URL}${e.path}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ""}<changefreq>${e.changefreq}</changefreq><priority>${e.priority}</priority></url>`,
        );
        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");
        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
