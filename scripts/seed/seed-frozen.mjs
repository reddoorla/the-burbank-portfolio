#!/usr/bin/env node
// Seeds the Burbank Portfolio's six frozen pages into Prismic: one
// `frozen_page` document per live page, whose slots fill
// src/lib/frozen-page/frozen/<uid>.html.
//
//   node scripts/seed/seed-frozen.mjs --media-dir <dir> [--dry-run] [--uploads-only]
//   node scripts/seed/seed-frozen.mjs --media-dir <dir> --fixtures <dir>
//
// Needs PRISMIC_TOKEN_THE_BURBANK_PORTFOLIO (or PRISMIC_WRITE_TOKEN). Re-runnable
// once the Migration release is published (it finds documents through the
// Content API, which sees only published ones; a second run before that would
// create a second draft per page). Run it once, then wait for the publish:
//
// - The slots are each template's own tokens, in page order: one slot per
//   `⟦t:KEY⟧` / `⟦i:KEY⟧`, so every token has a value and nothing else is kept
//   (the freeze's manifest also lists slots no template names, such as the
//   doctype it read as text, and those are dropped).
// - Text comes from the freeze's manifest (matching/spec/freeze/<uid>.slots.json),
//   the live page's own strings, with the HTML entities the manifest keeps
//   (`&amp;`) decoded: the render re-escapes them (from-doc.ts).
// - Images are the live originals from Blux's originals host, each fetched,
//   checked against matching/spec/capture/manifest.json's sha256 and uploaded
//   once with its alt text (scripts/seed/alt-text.json, marked for client
//   review) and a note `sha256:<hash>`. A later run finds each by that note and
//   uploads nothing. A slot names a width rendition (`w:996/<uuid>.png`, or
//   `w:96/from:jpg/<uuid>.png` for a jpg converted to png); its original is
//   `<uuid>.<ext>` on the originals host.
// - The splash's three films are re-encoded first (docs/launch-handoff.md has
//   the commands); --media-dir holds the results, uploaded the same way and
//   bound as `media_url` (an Image field rejects a video).
//
// It writes through the Migration API: drafts in the repository's Migration
// release, published from the Prismic dashboard. A document that is already
// published is updated in place; --fixtures instead writes each document as
// the Content API would return it, for the local fake Prismic the matching
// gate builds against before anything is published (matching/fake-prismic.mjs).
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
export const REPOSITORY = "the-burbank-portfolio";
export const SITE_NAME = "The Burbank Portfolio";
const ORIGINALS = "https://dv4tl7yyk1zlp.cloudfront.net/48547cc1-bd7a-48ac-b9bd-b3a23118e374";

/**
 * The six live pages. `metaTitle` is the page's own name, which the layout
 * composes into "<name> | The Burbank Portfolio" (src/lib/seo.ts); live's
 * "Home - The Burbank Portfolio" becomes the site's name alone.
 */
export const PAGES = [
  { uid: "home", path: "/", metaTitle: SITE_NAME },
  { uid: "properties", path: "/properties", metaTitle: "Properties" },
  { uid: "amenities", path: "/amenities", metaTitle: "Amenities" },
  { uid: "burbank", path: "/burbank", metaTitle: "Burbank" },
  { uid: "3800-alameda", path: "/3800-alameda", metaTitle: "3800 Alameda" },
  { uid: "central-park", path: "/central-park", metaTitle: "Central Park" },
];

/** The re-encoded films, by the live original they replace. */
export const MEDIA = {
  // The splash's muted background loop.
  "72cb5791-d474-434f-8951-3bc5fb06ceaf.mp4": "portfolio-loop-720.mp4",
  // The overlay film with sound, desktop (live swaps to the mobile cut at
  // 1024px and below, and on iOS).
  "93b75de2-b7d2-4c9c-a23c-356eaf13ea60.mp4": "portfolio-film-720.mp4",
  "3947ffad-2521-4e93-8c6b-f80ebe7c534e.mp4": "portfolio-film-mobile-450.mp4",
};

/** Live's crops, as `[x, y, w, h]` on the original (the template's `data-opt`,
 *  Blux's `crop:<w>x<h>x<x>x<y>`). */
export const CROPS = {
  // central-park's building drawing: `crop:2000x2820x320x200` on a 2550x3300 file.
  "18a4b8ac-73e6-4f8f-8553-f3eb7d7d6879.png": [320, 200, 2000, 2820],
};

/**
 * Slots a template names that the freeze could not see. Live's splash script
 * (Blux custom code `custom_d5695787`) swaps the overlay film for a mobile cut
 * at 1024px and below; the cut is named only in that script, so the template's
 * overlay `<video>` carries it as `data-mobile-src="⟦i:x.film_mobile⟧"`
 * (matching/LEDGER.md "artifact edits"). The splash logo swaps too: live's
 * media loader (`data-swaps="700,500"`) shows a one-line cut while the logo
 * is under 700px wide and a stacked one under 500px, which the 1440 freeze
 * never loaded; the template names them `x.logo_700` and `x.logo_500`.
 */
export const EXTRA_SLOTS = {
  home: [
    {
      key: "x.film_mobile",
      kind: "image",
      url: "//dv4tl7yyk1zlp.cloudfront.net/48547cc1-bd7a-48ac-b9bd-b3a23118e374/3947ffad-2521-4e93-8c6b-f80ebe7c534e.mp4",
    },
    {
      key: "x.logo_700",
      kind: "image",
      url: "//d3syaxnfm3oj0e.cloudfront.net/48547cc1-bd7a-48ac-b9bd-b3a23118e374/w:1600/a87614e6-4e3e-4e60-b324-f56ca7a73676.png",
    },
    {
      key: "x.logo_500",
      kind: "image",
      url: "//d3syaxnfm3oj0e.cloudfront.net/48547cc1-bd7a-48ac-b9bd-b3a23118e374/w:1360/45123b2e-8a79-4d8e-9e87-9f70ef8cea80.png",
    },
  ],
};

/** A page's freeze manifest with its extra slots. @param {string} uid @param {any} manifest */
export function withExtras(uid, manifest) {
  const extra = /** @type {Record<string, any[]>} */ (EXTRA_SLOTS)[uid] ?? [];
  return { ...manifest, slots: [...manifest.slots, ...extra] };
}

/**
 * @typedef {{ id: string, url: string, width?: number, height?: number, filename?: string, notes?: string }} Asset
 * @typedef {Record<string, { title: string, alt: string, decorative: boolean, clientReview: boolean, note?: string }>} AltText
 * @typedef {{ key: string, kind: "text" | "image" }} TemplateSlot
 */

/**
 * Every slot the template names, in the order it first names them.
 * @param {string} template
 * @returns {TemplateSlot[]}
 */
export function templateSlots(template) {
  /** @type {Map<string, TemplateSlot>} */
  const seen = new Map();
  for (const m of template.matchAll(/⟦([ti]):([^⟧]+)⟧/g)) {
    const key = /** @type {string} */ (m[2]);
    if (!seen.has(key)) seen.set(key, { key, kind: m[1] === "t" ? "text" : "image" });
  }
  return [...seen.values()];
}

/**
 * The live original a slot's url names: `//…/w:996/<uuid>.png` → `<uuid>.png`,
 * `//…/w:96/from:jpg/<uuid>.png` → `<uuid>.jpg`.
 * @param {string} url
 */
export function originalFile(url) {
  const file = /** @type {string} */ (url.split("?")[0]?.split("/").pop());
  const from = /\/from:(\w+)\//.exec(url)?.[1];
  return from ? file.replace(/\.\w+$/, `.${from}`) : file;
}

/** The entities the freeze keeps in text (it reads raw markup). @param {string} s */
export function decodeEntities(s) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");
}

/**
 * The alt text an image carries. Throws on a file with none written, so a new
 * image cannot be seeded silently unnamed.
 * @param {string} file
 * @param {AltText} altText
 */
export function altFor(file, altText) {
  const entry = altText[file];
  if (entry === undefined) throw new Error(`no alt text written for ${file}`);
  return entry.decorative ? "" : entry.alt;
}

/**
 * An image field for a live original: its upload, live's crop, and its alt.
 * @param {string} file
 * @param {Map<string, Asset>} assetsByFile
 * @param {AltText} altText
 */
export function imageField(file, assetsByFile, altText) {
  const a = assetsByFile.get(file);
  if (!a) throw new Error(`${file} is not uploaded`);
  const crop = /** @type {Record<string, number[]>} */ (CROPS)[file];
  const [x, y, w, h] = crop ?? [0, 0, a.width ?? 0, a.height ?? 0];
  const base = a.url.split("?")[0];
  return {
    id: a.id,
    url: crop ? `${base}?auto=format,compress&rect=${x},${y},${w},${h}&w=${w}&h=${h}` : a.url,
    dimensions: { width: w, height: h },
    edit: { x: 0, y: 0, zoom: 1, background: "transparent" },
    alt: altFor(file, altText),
    copyright: null,
  };
}

/**
 * One page's slot items, in the Migration API's shape.
 * @param {{
 *   template: string,
 *   manifest: { slots: Array<{ key: string, kind: string, text?: string, url?: string }> },
 *   assetsByFile: Map<string, Asset>,
 *   altText: AltText,
 * }} input
 */
export function buildSlots({ template, manifest, assetsByFile, altText }) {
  const byKey = new Map(manifest.slots.map((s) => [s.key, s]));
  return templateSlots(template).map(({ key, kind }) => {
    const from = byKey.get(key);
    if (!from) throw new Error(`the freeze manifest has no slot ${key}`);
    if (from.kind !== kind) throw new Error(`slot ${key} is ${from.kind} in the manifest`);
    if (kind === "text") {
      const text = decodeEntities(from.text ?? "");
      return {
        key,
        kind,
        text: text.trim() ? [{ type: "paragraph", text, spans: [] }] : [],
        image: {},
        media_url: null,
      };
    }
    const file = originalFile(from.url ?? "");
    const media = /** @type {Record<string, string>} */ (MEDIA)[file];
    if (media) {
      const a = assetsByFile.get(media);
      if (!a) throw new Error(`${media} is not uploaded`);
      return { key, kind, text: [], image: {}, media_url: a.url };
    }
    return { key, kind, text: [], image: imageField(file, assetsByFile, altText), media_url: null };
  });
}

/**
 * Every live original the six templates place (images and films), with the
 * capture's sha256 and its source url. A film is replaced by its re-encode.
 * @param {Array<{ template: string, manifest: any }>} pages
 * @param {{ files: Array<{ url: string, sha256: string, type: string }> }} capture
 */
export function placedOriginals(pages, capture) {
  const byFile = new Map(
    capture.files
      .filter((f) => f.url.startsWith(ORIGINALS))
      .map((f) => [/** @type {string} */ (f.url.split("/").pop()), f]),
  );
  /** @type {Map<string, { file: string, sha256: string, url: string }>} */
  const out = new Map();
  for (const { template, manifest } of pages) {
    const byKey = new Map(manifest.slots.map((/** @type {any} */ s) => [s.key, s]));
    for (const { key, kind } of templateSlots(template)) {
      if (kind !== "image") continue;
      const file = originalFile(byKey.get(key)?.url ?? "");
      if (/** @type {Record<string, string>} */ (MEDIA)[file]) continue;
      const f = byFile.get(file);
      if (!f) throw new Error(`${file} (slot ${key}) is not in the capture`);
      out.set(file, { file, sha256: f.sha256, url: f.url });
    }
  }
  return [...out.values()];
}

/** @param {Asset[]} assets */
export function assetsBySha(assets) {
  return new Map(
    assets.flatMap((a) =>
      (/sha256:([0-9a-f]{64})/.exec(a.notes ?? "") ?? []).slice(1).map((h) => [h, a]),
    ),
  );
}

/**
 * The document data for one page. Typed `any`: the generated tuple type of
 * `slots` cannot be met from JSDoc, and buildSlots' own test pins the shape.
 * @param {{ metaTitle: string }} page
 * @param {any[]} slots
 * @returns {any}
 */
export function pageData(page, slots) {
  return {
    title: page.metaTitle,
    meta_title: page.metaTitle,
    meta_description: null,
    meta_image: {},
    slots,
  };
}

/** @param {Uint8Array} bytes */
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

// ---------------------------------------------------------------------------
// The network part: run only from the command line.

/** @param {string} token @returns {Promise<Asset[]>} */
async function listAssets(token) {
  /** @type {Asset[]} */
  const all = [];
  let cursor;
  for (;;) {
    const url = new URL("https://asset-api.prismic.io/assets");
    url.searchParams.set("limit", "100");
    if (cursor) url.searchParams.set("cursor", cursor);
    const res = await fetch(url, {
      headers: { repository: REPOSITORY, authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Asset API list: HTTP ${res.status}`);
    const body = await res.json();
    all.push(...(body.items ?? []));
    if (!body.cursor || (body.items ?? []).length === 0) return all;
    cursor = body.cursor;
  }
}

/** @param {string} url */
async function fetchBytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** @param {string[]} args @param {string} flag */
function arg(args, flag) {
  const i = args.indexOf(flag);
  const v = i >= 0 ? args[i + 1] : undefined;
  if (i >= 0 && (!v || v.startsWith("--"))) throw new Error(`${flag} needs a value`);
  return v;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const uploadsOnly = args.includes("--uploads-only");
  const mediaDir = arg(args, "--media-dir");
  const fixtures = arg(args, "--fixtures");
  if (!mediaDir) throw new Error("--media-dir <dir> is required (the re-encoded films)");
  const token = process.env.PRISMIC_TOKEN_THE_BURBANK_PORTFOLIO || process.env.PRISMIC_WRITE_TOKEN;
  if (!token) throw new Error("PRISMIC_TOKEN_THE_BURBANK_PORTFOLIO is not set");

  const capture = JSON.parse(
    await readFile(join(root, "matching/spec/capture/manifest.json"), "utf8"),
  );
  const altText = JSON.parse(await readFile(join(here, "alt-text.json"), "utf8"));
  const pages = await Promise.all(
    PAGES.map(async (p) => ({
      ...p,
      template: await readFile(join(root, `src/lib/frozen-page/frozen/${p.uid}.html`), "utf8"),
      manifest: withExtras(
        p.uid,
        JSON.parse(await readFile(join(root, `matching/spec/freeze/${p.uid}.slots.json`), "utf8")),
      ),
    })),
  );

  /** @type {Array<{ file: string, sha256?: string, source: { url?: string, path?: string } }>} */
  const uploads = [
    ...placedOriginals(pages, capture).map((o) => ({
      file: o.file,
      sha256: o.sha256,
      source: { url: o.url },
    })),
    ...Object.values(MEDIA).map((file) => ({ file, source: { path: join(mediaDir, file) } })),
  ];

  const prismic = await import("@prismicio/client");
  const writeClient = prismic.createWriteClient(REPOSITORY, { writeToken: token });
  const bySha = assetsBySha(await listAssets(token));

  /** @type {Map<string, Asset>} */
  const assets = new Map();
  let uploaded = 0;
  for (const u of uploads) {
    const bytes = u.source.path
      ? await readFile(u.source.path)
      : await fetchBytes(u.source.url ?? "");
    const hash = sha256(bytes);
    if (u.sha256 && hash !== u.sha256)
      throw new Error(`${u.file}: sha256 ${hash} is not the capture's`);
    const found = bySha.get(hash);
    if (found) {
      assets.set(u.file, found);
      continue;
    }
    const alt = altText[u.file]?.decorative ? undefined : altText[u.file]?.alt || undefined;
    if (dryRun) {
      assets.set(u.file, {
        id: `dry-${u.file}`,
        url: `https://example.invalid/${u.file}`,
        width: 1,
        height: 1,
        filename: u.file,
      });
    } else {
      // createAsset is the client's own upload call (public in its JS, private
      // in its types); the Migration helper would re-upload on every run.
      const asset = await /** @type {any} */ (writeClient).createAsset(bytes, u.file, {
        alt,
        notes: `sha256:${hash} · seeded from ${u.source.url ?? u.file} · alt for client review`,
        tags: ["portfolio-seed"],
      });
      assets.set(u.file, asset);
    }
    uploaded++;
    console.log(`upload ${u.file} (${bytes.length} bytes)${dryRun ? " [dry]" : ""}`);
  }
  console.log(
    `assets: ${uploads.length} in all, ${uploaded} uploaded, ${uploads.length - uploaded} already there`,
  );
  if (uploadsOnly) return;

  const docs = pages.map((p) => ({
    page: p,
    data: pageData(
      p,
      buildSlots({ template: p.template, manifest: p.manifest, assetsByFile: assets, altText }),
    ),
  }));
  for (const { page, data } of docs) {
    /** @type {Array<{ kind: string, image: { id?: string }, media_url: string | null }>} */
    const slots = data.slots;
    const images = slots.filter((s) => s.kind === "image");
    const bound = images.filter((s) => s.image.id || s.media_url).length;
    console.log(
      `frozen_page/${page.uid}: ${slots.length} slots (${bound} of ${images.length} images bound, ${slots.length - images.length} text)`,
    );
  }

  if (fixtures) {
    await mkdir(fixtures, { recursive: true });
    for (const { page, data } of docs) {
      const doc = {
        id: `fixture-${page.uid}`,
        uid: page.uid,
        type: "frozen_page",
        lang: "en-us",
        tags: [],
        alternate_languages: [],
        first_publication_date: "2026-12-15T00:00:00+0000",
        last_publication_date: "2026-12-15T00:00:00+0000",
        href: "",
        url: null,
        slugs: [page.uid],
        linked_documents: [],
        data,
      };
      await writeFile(join(fixtures, `${page.uid}.json`), JSON.stringify(doc, null, 2) + "\n");
    }
    console.log(`fixtures: ${docs.length} documents in ${fixtures}`);
    return;
  }

  const client = prismic.createClient(REPOSITORY);
  const migration = prismic.createMigration();
  for (const { page, data } of docs) {
    // Only "not found" means there is no document to update. Anything else stops
    // the run rather than creating a second one.
    const existing = await client
      .getByUID("frozen_page", page.uid)
      .catch((e) =>
        e instanceof prismic.NotFoundError || e instanceof prismic.ParsingError
          ? null
          : Promise.reject(e),
      );
    const title = `${page.metaTitle} (frozen)`;
    if (dryRun) {
      console.log(`dry run: would ${existing ? `update ${existing.id}` : "create"} ${page.uid}`);
      continue;
    }
    if (existing) migration.updateDocument({ ...existing, data }, title);
    else
      migration.createDocument({ type: "frozen_page", uid: page.uid, lang: "en-us", data }, title);
  }
  if (dryRun) return;
  await writeClient.migrate(migration, {
    reporter: (e) =>
      e.type.endsWith(":done") || e.type === "end" ? console.log(e.type) : undefined,
  });
  console.log(
    "frozen_page documents written to the Migration release: publish it in the dashboard",
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    if (e?.response) console.error(JSON.stringify(e.response, null, 2));
    process.exit(1);
  });
}
