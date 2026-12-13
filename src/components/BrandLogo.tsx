/**
 * BrandLogo — crisp inline-SVG lockup (gold globe + plane arc, real text).
 * Replaces the old /images/al-bahr-logo.svg, which was a raster PNG embedded
 * in an SVG wrapper and rendered blurry at every size. Pure vector + site
 * fonts, so it stays sharp on retina and at any scale.
 */
export function BrandLogo({
  variant = "light",
  className = "",
}: {
  /** light = navy text on light background; dark = white text on navy. */
  variant?: "light" | "dark";
  className?: string;
}) {
  const title = variant === "dark" ? "#ffffff" : "#0b2545";
  const sub = variant === "dark" ? "#d8c27a" : "#876715";
  return (
    <span className={`brand-logo ${className}`} role="img" aria-label="AL BAHR HORIZON TRAVELS AND CONSULTANTS (PVT.) LTD.">
      <svg className="brand-logo-mark" viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="brand-gold" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#e8c766" />
            <stop offset="0.55" stopColor="#d4af37" />
            <stop offset="1" stopColor="#a9821f" />
          </linearGradient>
        </defs>
        {/* globe */}
        <circle cx="30" cy="34" r="21" stroke="url(#brand-gold)" strokeWidth="2.6" />
        <ellipse cx="30" cy="34" rx="9.5" ry="21" stroke="url(#brand-gold)" strokeWidth="1.7" />
        <ellipse cx="30" cy="34" rx="17" ry="21" stroke="url(#brand-gold)" strokeWidth="1.2" opacity="0.75" />
        <path d="M9.8 26.5h40.4M9.8 41.5h40.4" stroke="url(#brand-gold)" strokeWidth="1.7" />
        <path d="M13.5 18.8c5 3.4 10.6 5.1 16.5 5.1s11.5-1.7 16.5-5.1M13.5 49.2c5-3.4 10.6-5.1 16.5-5.1s11.5 1.7 16.5 5.1" stroke="url(#brand-gold)" strokeWidth="1.2" opacity="0.75" />
        {/* flight arc + plane */}
        <path d="M8 52C20 30 38 14 57 8" stroke="url(#brand-gold)" strokeWidth="2" strokeLinecap="round" strokeDasharray="0.1 5.5" />
        <path
          d="M57.5 3.5 49 12.6l3.4.7-1.8 3.9 2.6-1.5 2 2.2.9-5.4 4.3-2.2-4.9-.4 2-6.4Z"
          fill="url(#brand-gold)"
        />
      </svg>
      <span className="brand-logo-text">
        <span className="brand-logo-title" style={{ color: title }}>AL-BAHR HORIZON</span>
        <span className="brand-logo-sub" style={{ color: sub }}>TRAVELS &amp; CONSULTANTS (PVT.) LTD.</span>
      </span>
    </span>
  );
}
