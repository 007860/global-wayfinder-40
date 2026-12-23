import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ErrorComponentProps } from "@tanstack/react-router";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { Suspense, lazy } from "react";

const Toaster = lazy(() =>
  import("sonner").then((m) => ({ default: m.Toaster })),
);
import { FloatingEmailButton } from "@/components/FloatingEmailButton";
import { InstallAppPrompt } from "@/components/b2b/InstallAppPrompt";
import { TopUtilityStrip } from "@/components/TopUtilityStrip";
import { BurgerMenu } from "@/components/BurgerMenu";
import { SiteFooter } from "@/components/SiteFooter";
import { SITE_URL, SITE_NAME, LOGO_URL, SOCIAL_URLS } from "@/lib/seo";

import appCss from "../styles.css?url";

const SITE_DESC =
  "Embassy-grade travel consultancy and strategic visa logistics for Pakistani travellers. Umrah packages from Lahore & Karachi, Gulf medical (GAMCA/Wafid) appointments, visit visas, jobs abroad and study in Germany — serving Lahore, Islamabad, Bahawalnagar, Marla Chowk, Sahiwal and Pakpattan.";

// Sitewide JSON-LD graph: WebSite + Organization. Page-specific schemas
// (BreadcrumbList, CollectionPage, FAQPage, ...) live on each leaf route.
const SITE_GRAPH = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: SITE_NAME,
      alternateName: ["Al Bahr Horizon Travels", "Al-Bahr Travels", "Albahr Travels", "Al Bahar Horizon Travels", "albahrtravels.com"],
      url: SITE_URL,
      inLanguage: "en",
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    {
      "@type": ["TravelAgency", "LocalBusiness"],
      "@id": `${SITE_URL}/#organization`,
      name: SITE_NAME,
      legalName: "AL BAHR HORIZON TRAVELS AND CONSULTANTS",
      alternateName: ["Al Bahr Horizon Travels", "Al-Bahr Travels & Consultants", "Albahr Travels", "Al Bahar Horizon Travels", "Al Bahr Travels Lahore", "albahrtravels.com"],
      description: SITE_DESC,
      email: "albahrtravelconsultants@gmail.com",
      url: SITE_URL,
      telephone: "+923257938125",
      logo: LOGO_URL,
      image: LOGO_URL,
      address: {
        "@type": "PostalAddress",
        streetAddress: "78 E Block, Architect Engineering Housing Society",
        addressLocality: "Lahore",
        addressRegion: "Punjab",
        postalCode: "54600",
        addressCountry: "PK",
      },
      openingHoursSpecification: [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
          opens: "10:00",
          closes: "19:00",
        },
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: "Saturday",
          opens: "10:00",
          closes: "17:00",
        },
      ],
      areaServed: [
        // Pakistan focus cities first, then destination countries.
        "Lahore, Pakistan",
        "Islamabad, Pakistan",
        "Bahawalnagar, Pakistan",
        "Marla Chowk, Pakistan",
        "Sahiwal, Pakistan",
        "Pakpattan, Pakistan",
        "Pakistan",
        "Saudi Arabia",
        "Qatar",
        "United Arab Emirates",
        "Kuwait",
        "Oman",
        "Bahrain",
        "United Kingdom",
        "Italy",
        "Germany",
        "France",
        "Spain",
        "Poland",
        "Netherlands",
        "Turkey",
        "Albania",
        "Gulf",
        "Europe",
        "International",
      ],

      founder: [
        {
          "@type": "Person",
          name: "Mubashir Ali",
          jobTitle: "Chief Executive Officer",
        },
        {
          "@type": "Person",
          name: "Muhammad Khan",
          jobTitle: "Director",
        },
      ],
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "customer service",
          telephone: "+923257938125",
          email: "albahrtravelconsultants@gmail.com",
          areaServed: ["PK", "SA", "QA", "AE", "KW", "OM", "BH", "EU"],
          availableLanguage: ["en", "ur"],
          url: "https://wa.me/923434762264",
        },
      ],
      sameAs: [
        SOCIAL_URLS.facebook,
        SOCIAL_URLS.instagram,
        SOCIAL_URLS.tiktok,
        SOCIAL_URLS.linkedin,
        SOCIAL_URLS.youtube,
        "https://wa.me/923434762264",
      ],
      priceRange: "$$",
      knowsAbout: [
        "Umrah packages from Lahore",
        "Umrah packages from Islamabad",
        "Best Umrah packages in Lahore",
        "Cheap economy Umrah packages from Pakistan",
        "15 days and 21 days Umrah packages",
        "Ramadan Umrah packages 2027",
        "Umrah visa from Pakistan",
        "Overseas jobs for Pakistanis",
        "Work visa consultancy Lahore",
        "Visit visa rates in Pakistan",
        "GAMCA medical token and Wafid slip",
        "GAMCA medical appointment",
        "Wafid medical appointment booking",
        "Saudi medical token online",
        "Jobs abroad for Pakistanis",
        "Turkey jobs for Pakistani workers",
        "Poland work permit for Pakistanis",
        "Albania work permit",
        "Study in Germany from Pakistan",
        "Study in Italy",
        "Study in China",
        "Study in Hungary",
        "Study in South Korea",
        "Study in Turkey",
        "Schengen visa appointment pipeline",
        "Europe work visa consultancy",
        "Qatar visa processing agency",
        "UAE visa",
        "Air ticketing",
        "Hotel reservation",
      ],
    },
  ],
};

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <TopUtilityStrip />
      <BurgerMenu />
      <main className="grid flex-1 place-items-center px-5 py-16">
        <div className="w-full max-w-md rounded-md border border-border bg-card p-8 text-center shadow-sm">
        <h1 className="text-7xl font-bold text-gold-gradient">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Page Not Found</h2>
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

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-5 py-16">
      <div className="w-full max-w-md rounded-md border border-border bg-card p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold">This page didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">Something went wrong.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-gold-gradient px-5 py-2.5 text-sm font-bold text-[var(--midnight)] shadow-gold transition-opacity hover:opacity-90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-border bg-card px-5 py-2.5 text-sm font-semibold text-foreground shadow-sm transition-colors hover:border-primary hover:bg-secondary"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#0b2545" },
      // PWA: lets iPhone users Add to Home Screen (required for web push).
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "apple-mobile-web-app-title", content: "Al Bahr" },
      // Sitewide defaults only — page-specific title, description and social
      // tags belong on each leaf route so no duplicate tags are served.
      { name: "author", content: SITE_NAME },
      { name: "robots", content: "index, follow, max-image-preview:large" },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:image", content: LOGO_URL },
      { property: "og:locale", content: "en_PK" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: LOGO_URL },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico" },
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400..700;1,9..144,400&family=Manrope:wght@400..800&display=swap" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(SITE_GRAPH),
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-PK">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <FloatingEmailButton />
      {/* Unified app: service-worker registration + install offer on
          every page (the card hides itself in the installed app). */}
      <InstallAppPrompt />
      <Suspense fallback={null}>
        <Toaster theme="light" position="top-center" richColors />
      </Suspense>
    </QueryClientProvider>
  );
}
