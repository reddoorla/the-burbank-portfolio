import { frozenSlotsFromDoc, type FrozenRenderSlot } from "./from-doc";
import { getFrozenPageDoc, type FrozenPageDoc } from "./frozen-page-doc";
import { frozenArtifacts, type FrozenArtifact } from "./artifacts";
import type { ImageBoxFile } from "./image-size";

// Production frozen-page resolution for the shared `[[preview]]` routes. A repo is
// a frozen site iff it has BOTH a committed per-uid template artifact AND a
// published `frozen_page` doc. The committed artifact is checked FIRST (a cheap,
// build-time gate), so a non-frozen repo pays no extra Prismic query and falls
// straight through to the normal `getPageDoc` → `SliceZone` path.

/**
 * Image slots that are decorative in their place, whatever the field's alt
 * says, by page uid. Prismic fills an empty image alt from the asset's library
 * alt, so an editor cannot clear it to mark one decorative; the place decides
 * (the Tower's review round 1). Every slot here is a placement of an image
 * scripts/seed/alt-text.json marks decorative (icons beside their own labels,
 * the footer wordmarks, the arrow chevrons), except `home` `s0.i1`: the play
 * icon, inside the play button that splash-film.ts names. load.test.ts derives
 * the set from the templates and the alt file, so a re-freeze that moves a key
 * fails there instead of naming an icon.
 */
export const DECORATIVE_SLOTS: Readonly<Record<string, ReadonlySet<string>>> = {
  home: new Set(["s0.i1", "s1.i0", "s2.i1", "s2.i3", "s2.i5", "h.i1"]),
  properties: new Set([
    "s0.i1",
    "h.i1",
    "s1.i1",
    "s2.i1",
    "s2.i3",
    "s2.i5",
    "s2.i7",
    "s3.i1",
    "h.i4",
    "s4.i1",
    "s4.i3",
    "s4.i5",
    "s4.i7",
    "s4.i9",
    "s5.i0",
    "s5.i1",
    "s5.i2",
    "s6.i1",
    "s6.i3",
    "s6.i5",
    "s6.i7",
    "h.i5",
  ]),
  amenities: new Set([
    "s0.i1",
    "h.i1",
    "s1.i0",
    "s2.i1",
    "s3.i0",
    "h.i2",
    "s4.i0",
    "s4.i4",
    "s4.i8",
    "s5.i1",
    "s5.i3",
    "s5.i5",
    "s5.i7",
    "s5.i9",
    "h.i3",
  ]),
  burbank: new Set([
    "s0.i1",
    "h.i1",
    "s1.i0",
    "s1.i1",
    "s1.i2",
    "s2.i1",
    "s2.i3",
    "s2.i5",
    "h.i2",
    "s4.i1",
    "s4.i3",
    "s4.i5",
    "s4.i7",
    "h.i3",
  ]),
  "3800-alameda": new Set([
    "s0.i1",
    "s1.i0",
    "s1.i1",
    "s1.i2",
    "s1.i3",
    "h.i1",
    "h.i4",
    "s2.i1",
    "s2.i3",
    "s2.i5",
    "s2.i7",
    "h.i5",
  ]),
  "central-park": new Set([
    "s0.i1",
    "s1.i0",
    "s1.i1",
    "s1.i2",
    "s1.i3",
    "h.i1",
    "h.i4",
    "s2.i1",
    "s2.i3",
    "s2.i5",
    "s2.i7",
    "h.i6",
  ]),
};

export interface FrozenPageData {
  frozen: true;
  uid: string;
  template: string;
  styleCss: string;
  imageBoxes?: ImageBoxFile | undefined;
  slots: FrozenRenderSlot[];
  // SEO/head keys mirror `pageMeta()` (snake_case) — the root +layout.svelte
  // <Seo> reads `page.data.meta_title|meta_description|meta_image|meta_image_alt`,
  // so both load paths must agree on this shape or a frozen page's meta is dropped.
  title: string;
  meta_title?: string | undefined;
  meta_description?: string | undefined;
  meta_image?: string | undefined;
  meta_image_alt?: string | undefined;
}

/** Compose a committed artifact + a Prismic `frozen_page` doc into the render
 * shape `<FrozenPage>` wants. Slots are decoded via the shared mapper; SEO meta
 * comes from the doc (same keys as `pageMeta`). */
export function buildFrozenData(art: FrozenArtifact, doc: FrozenPageDoc): FrozenPageData {
  const decorative = DECORATIVE_SLOTS[doc.uid];
  return {
    frozen: true,
    uid: doc.uid,
    template: art.template,
    styleCss: art.styleCss,
    imageBoxes: art.imageBoxes,
    slots: frozenSlotsFromDoc(doc.data.slots).map((s) =>
      decorative?.has(s.key) ? { ...s, alt: "" } : s,
    ),
    title: doc.data.title ?? "",
    meta_title: doc.data.meta_title || undefined,
    meta_description: doc.data.meta_description || undefined,
    meta_image: doc.data.meta_image?.url || undefined,
    meta_image_alt: doc.data.meta_image?.alt || undefined,
  };
}

type FrozenReadClient = Parameters<typeof getFrozenPageDoc>[0];

/**
 * Frozen render data for `uid`, or `null` to fall through to the normal path.
 * `artifacts` is injectable for testing; it defaults to the glob-built map.
 */
export async function resolveFrozen(
  client: FrozenReadClient,
  uid: string,
  artifacts: Record<string, FrozenArtifact> = frozenArtifacts,
): Promise<FrozenPageData | null> {
  // Own-key check (not a bracket read): a plain object inherits Object.prototype
  // members, so `artifacts["toString"|"constructor"|"__proto__"|…]` would be a
  // truthy INHERITED value and wrongly trigger a Prismic query on a non-frozen
  // repo. `Object.hasOwn` keeps the "no artifact → no query" invariant exact.
  if (!Object.hasOwn(artifacts, uid)) return null; // not a frozen site → fall through
  const art = artifacts[uid]!;
  const doc = await getFrozenPageDoc(client, uid);
  return doc ? buildFrozenData(art, doc) : null;
}
