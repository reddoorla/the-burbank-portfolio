import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  assetsBySha,
  buildSlots,
  originalFile,
  pageData,
  placedOriginals,
  templateSlots,
  withExtras,
  CROPS,
  MEDIA,
  PAGES,
  // @ts-expect-error -- a plain .mjs script with no type declarations
} from "./seed-frozen.mjs";

type Slot = {
  key: string;
  kind: "text" | "image";
  text: { type: string; text: string; spans: unknown[] }[];
  image: { id?: string; url?: string; alt?: string; dimensions?: { width: number } };
  media_url: string | null;
};

const root = join(__dirname, "..", "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const capture = JSON.parse(read("matching/spec/capture/manifest.json"));
const altText: Record<string, { alt: string; decorative: boolean }> = JSON.parse(
  read("scripts/seed/alt-text.json"),
);
const pages = (PAGES as { uid: string; metaTitle: string }[]).map((p) => ({
  ...p,
  template: read(`src/lib/frozen-page/frozen/${p.uid}.html`),
  manifest: withExtras(p.uid, JSON.parse(read(`matching/spec/freeze/${p.uid}.slots.json`))),
}));
const originals: { file: string; sha256: string }[] = placedOriginals(pages, capture);

// One fake upload per placed original and per re-encoded film, as the seed's
// upload step leaves them.
const assetsByFile = new Map<string, { id: string; url: string; width: number; height: number }>(
  [...originals.map((o) => o.file), ...Object.values(MEDIA as Record<string, string>)].map(
    (file, i) => [
      file,
      {
        id: `a${i}`,
        url: `https://images.prismic.io/the-burbank-portfolio/a${i}_${file}?auto=format,compress`,
        width: 2000,
        height: 3000,
      },
    ],
  ),
);
const built = new Map(
  pages.map((p) => [
    p.uid,
    buildSlots({ template: p.template, manifest: p.manifest, assetsByFile, altText }) as Slot[],
  ]),
);

describe("the frozen seed", () => {
  it("seeds the six live pages, home first", () => {
    expect(pages.map((p) => p.uid)).toEqual([
      "home",
      "properties",
      "amenities",
      "burbank",
      "3800-alameda",
      "central-park",
    ]);
  });

  it("titles home with the site's name alone and every other page by its own name", () => {
    expect(pages.map((p) => pageData(p, []).meta_title)).toEqual([
      "The Burbank Portfolio",
      "Properties",
      "Amenities",
      "Burbank",
      "3800 Alameda",
      "Central Park",
    ]);
  });

  it("has alt text, or a decorative mark, for every original it places", () => {
    expect(originals.length).toBeGreaterThan(0);
    expect(originals.filter((o) => !(o.file in altText)).map((o) => o.file)).toEqual([]);
  });

  it.each(pages.map((p) => p.uid))("fills every slot %s's template names, in order", (uid) => {
    const page = pages.find((p) => p.uid === uid)!;
    expect(built.get(uid)!.map((s) => s.key)).toEqual(
      (templateSlots(page.template) as { key: string }[]).map((s) => s.key),
    );
  });

  it.each(pages.map((p) => p.uid))("carries %s's text as live wrote it", (uid) => {
    const page = pages.find((p) => p.uid === uid)!;
    const manifest = new Map<string, string>(
      page.manifest.slots
        .filter((s: { kind: string }) => s.kind === "text")
        .map((s: { key: string; text: string }) => [s.key, s.text]),
    );
    const decode = (s: string) =>
      s
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&#39;|&apos;/g, "'")
        .replace(/&quot;/g, '"');
    for (const slot of built.get(uid)!.filter((s) => s.kind === "text")) {
      const want = decode(manifest.get(slot.key) ?? "");
      expect(slot.text[0]?.text ?? "", slot.key).toBe(want.trim() ? want : "");
    }
  });

  it.each(pages.map((p) => p.uid))("binds every image on %s to an upload", (uid) => {
    for (const slot of built.get(uid)!.filter((s) => s.kind === "image")) {
      expect(Boolean(slot.image.id) || Boolean(slot.media_url), slot.key).toBe(true);
    }
  });

  it("refuses to seed a page while one of its images has no upload", () => {
    // A seed run with a failed upload must stop, not write the page with an
    // empty image field, which would publish a hole where live has a picture.
    const home = pages.find((p) => p.uid === "home")!;
    const missing: string = originalFile(
      home.manifest.slots.find((s: { key: string }) => s.key === "h.i0").url,
    );
    const partial = new Map(assetsByFile);
    partial.delete(missing);
    expect(() =>
      buildSlots({
        template: home.template,
        manifest: home.manifest,
        assetsByFile: partial,
        altText,
      }),
    ).toThrow(`${missing} is not uploaded`);
  });

  it("gives a decorative image an empty alt and every other image its written alt", () => {
    const seen = { decorative: 0, named: 0 };
    for (const page of pages) {
      const urls = new Map(
        page.manifest.slots.map((s: { key: string; url?: string }) => [s.key, s.url ?? ""]),
      );
      for (const slot of built.get(page.uid)!.filter((s) => s.image.id)) {
        const entry = altText[originalFile(urls.get(slot.key)) as string];
        expect(entry, `${page.uid} ${slot.key}`).toBeDefined();
        if (entry!.decorative) {
          expect(slot.image.alt, `${page.uid} ${slot.key}`).toBe("");
          seen.decorative++;
        } else {
          expect(slot.image.alt, `${page.uid} ${slot.key}`).toBe(entry!.alt);
          seen.named++;
        }
      }
    }
    expect(seen.decorative).toBeGreaterThan(0);
    expect(seen.named).toBeGreaterThan(0);
  });

  it("serves the splash's three films from the re-encoded uploads, the mobile cut in its own slot", () => {
    const home = new Map(built.get("home")!.map((s) => [s.key, s]));
    const media = built.get("home")!.filter((s) => s.media_url);
    expect(media).toHaveLength(3);
    expect(home.get("x.film_mobile")?.media_url).toMatch(/portfolio-film-mobile-450\.mp4/);
    expect(media.map((s) => s.media_url!.match(/portfolio-[\w-]+\.mp4/)![0]).sort()).toEqual([
      "portfolio-film-720.mp4",
      "portfolio-film-mobile-450.mp4",
      "portfolio-loop-720.mp4",
    ]);
  });

  it("crops an image live shows cropped, and only those", () => {
    for (const slots of built.values()) {
      for (const slot of slots.filter((s) => s.image.url)) {
        const cropped = Object.keys(CROPS as Record<string, number[]>).some((f) =>
          slot.image.url!.includes(f),
        );
        expect(slot.image.url!.includes("&rect="), slot.key).toBe(cropped);
      }
    }
  });
});

describe("assetsBySha", () => {
  // A re-run must find every asset the last run uploaded, or it uploads all of
  // them again: the seed's only dedupe is the sha256 in an asset's notes.
  const hash = "a".repeat(64);
  const seeded = {
    id: "x1",
    notes: `sha256:${hash} · seeded from https://example.invalid/a.png · alt for client review`,
  };
  const other = { id: "x2", notes: "uploaded by hand" };
  const bare = { id: "x3" };

  it("finds an upload by the sha256 its notes carry", () => {
    expect(assetsBySha([seeded, other, bare]).get(hash)).toBe(seeded);
  });

  it("indexes only the assets whose notes carry a sha256", () => {
    expect([...assetsBySha([seeded, other, bare]).keys()]).toEqual([hash]);
  });
});
