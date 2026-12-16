// Ask Prismic's image CDN for the width a frozen page paints, not the original.
//
// The freeze writes every picture as a CSS background whose slot resolves to a
// Prismic URL (`…?auto=format,compress`) with no width, so the CDN served each
// one at full size: `/central-park`'s hero went out as a 4048px, 765KB file to a
// 412px phone, and Lighthouse mobile measured its LCP at 5.6s against live's
// 2.7s (P5, 2026-12-15). Live's own runtime asks for the element's width.
//
// This does the same without JavaScript, so a visitor with scripts off gets the
// small file too. The freeze measured each slot's painted box at its 1440px
// viewport (`frozen/<uid>.image-boxes.json`, reddoorla/reddoor-maintenance#506):
// - the URL in the markup asks for twice that box, for a 2x desktop screen;
// - a stylesheet overrides it under each narrower viewport, at twice that
//   viewport's width, so a phone fetches a phone-sized file. A narrow screen
//   can paint a picture WIDER than its 1440 box (a column that stacks to full
//   width), so a tier is never derived from the box, only from the viewport;
// - no request ever exceeds `source`, the widest rendition live itself served:
//   an image CDN upscales past the original rather than refusing.
//
// A browser fetches only the background-image that wins the cascade, so the
// overridden URLs are never requested.

export interface ImageBox {
  /** Painted width in CSS px at the freeze's viewport. */
  w: number;
  /** Painted height in CSS px at the freeze's viewport. */
  h: number;
  /** The CDN variant width live served, or null if it declared none. */
  source: number | null;
}

export interface ImageBoxFile {
  /** The viewport the boxes were measured at. */
  viewport: number;
  boxes: Record<string, ImageBox>;
}

/** Device pixels per CSS pixel each request is sized for. */
export const DPR = 2;

/** Viewport tiers, as `max-width` in CSS px, widest first: the stylesheet
 *  writes them in this order, so a narrower tier wins where both match. */
export const TIERS: readonly number[] = [900, 480];

/** The attribute that ties a background element to its tier rules. */
export const SIZED_ATTR = "data-rd-img";

/** Whether `url` is one the CDN can resize: a raster on Prismic's image host.
 *  An SVG has no pixels to drop, and a GIF would lose its frames. */
export function resizable(url: string | undefined): boolean {
  if (!url) return false;
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  return u.hostname === "images.prismic.io" && !/\.(svg|gif)$/i.test(u.pathname);
}

/** `url` asking for `w` pixels wide, keeping its other parameters. */
export function withWidth(url: string, w: number): string {
  const u = new URL(url);
  const q = new URLSearchParams(u.search);
  q.set("w", String(w));
  // URLSearchParams writes `,` as `%2C`; imgix reads either, but keep
  // `auto=format,compress` as Prismic wrote it.
  u.search = q.toString().replace(/%2C/gi, ",");
  return u.toString();
}

export interface SlotWidths {
  /** The width the markup's URL asks for. */
  base: number;
  /** `[max-width, width]` for each tier whose width differs from the rule
   *  that would otherwise apply there. */
  tiers: [number, number][];
}

/** The widths to request for one slot, or null to leave its URL alone. */
export function slotWidths(box: ImageBox | undefined): SlotWidths | null {
  if (!box || !box.source || box.source <= 0 || !(box.w > 0)) return null;
  const cap = (w: number) => Math.min(box.source!, Math.ceil(w));
  const base = cap(box.w * DPR);
  const tiers: [number, number][] = [];
  // A tier is written only where it changes what the next-wider rule asks for:
  // skipping one that merely equals `base` would leave the wider tier's rule
  // matching the narrow screen too.
  let wider = base;
  for (const max of TIERS) {
    const w = cap(max * DPR);
    if (w !== wider) tiers.push([max, w]);
    wider = w;
  }
  return { base, tiers };
}
