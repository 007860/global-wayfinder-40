/**
 * BrandLogo — the ORIGINAL company lockup artwork, exactly as supplied
 * (gold globe + plane, "AL-BAHR HORIZON / TRAVELS & CONSULTANTS (PVT.) LTD.").
 * Do not redraw: the owner rejected a redrawn globe in round 4.
 *
 * Assets already in the repo (1397×220 source, displayed ≤330px wide,
 * so >4x retina headroom — sharp when shown at correct aspect ratio):
 *  - light backgrounds: /images/al-bahr-logo.svg      (black text)
 *  - dark backgrounds:  /images/al-bahr-logo-gold.svg (gold text)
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
    />
  );
}
