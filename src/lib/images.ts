// Responsive variants for remote cover images. Blog covers are Pexels CDN
// URLs carrying a `w=` width parameter (audit P2: list/article pages were
// shipping the w=1600 file, 507–869 KB, to phones with no srcset at all).
// For Pexels URLs we can derive smaller renditions by rewriting `w` (and
// dropping any fixed `h`, which would distort the crop); any other URL is
// returned untouched with no srcset, so non-Pexels covers keep working.

function pexelsVariant(url: string, width: number): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.hostname !== "images.pexels.com") return null;
  parsed.searchParams.set("w", String(width));
  parsed.searchParams.delete("h");
  if (!parsed.searchParams.has("auto")) parsed.searchParams.set("auto", "compress");
  return parsed.toString();
}

/** Single rendition at `width` for Pexels URLs; original URL otherwise. */
export function sizedImage(url: string, width: number): string {
  return pexelsVariant(url, width) ?? url;
}

/** `srcset` string for Pexels URLs; undefined for anything else. */
export function imageSrcSet(url: string, widths: number[]): string | undefined {
  const parts: string[] = [];
  for (const w of widths) {
    const variant = pexelsVariant(url, w);
    if (!variant) return undefined;
    parts.push(`${variant} ${w}w`);
  }
  return parts.join(", ");
}
