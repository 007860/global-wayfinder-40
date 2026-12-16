/**
 * BrandLogo — the ORIGINAL company lockup artwork, exactly as supplied
 * (gold globe + plane, "AL-BAHR HORIZON / TRAVELS & CONSULTANTS (PVT.) LTD.").
 * Do not redraw: the owner rejected a redrawn globe in round 4.
 *
 * Assets already in the repo (displayed ≤330px wide; the SVG wrappers keep
 * the 1397×220 viewBox but embed a 698px palette PNG — 2x display size —
 * after the re-audit found the originals shipping 135 KB + 266 KB on every
 * page, both preloaded):
 *  - light backgrounds: /images/al-bahr-logo.svg      (black text, header)
 *  - dark backgrounds:  /images/al-bahr-logo-gold.svg (gold text, footer)
 * The dark/footer lockup is below the fold, so it loads lazily at low
 * priority instead of competing with the LCP element.
 */
export function BrandLogo({
  variant = "light",
  className = "",
}: {
  /** light = black-text lockup on light background; dark = gold-text on navy. */
  variant?: "light" | "dark";
  className?: string;
}) {
  return (
    <img
      className={`brand-logo-img ${className}`}
      src={variant === "dark" ? "/images/al-bahr-logo-gold.svg" : "/images/al-bahr-logo.svg"}
      width={1397}
      height={220}
      alt="AL BAHR HORIZON TRAVELS AND CONSULTANTS (PVT.) LTD."
      decoding="async"
      loading={variant === "dark" ? "lazy" : "eager"}
      fetchPriority={variant === "dark" ? "low" : "auto"}
    />
  );
}
