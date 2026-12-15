import { error, redirect } from "@sveltejs/kit";

import { frozenArtifacts } from "$lib/frozen-page/artifacts";
import { resolveFrozen } from "$lib/frozen-page/load";
import { loadPage } from "$lib/page-load";
import { createClient, isPlaceholderRepo } from "$lib/prismicio";

export async function load({ params, fetch, cookies }) {
  if (params.uid === "home") redirect(308, "/");

  // See the root route: an unconfigured template answers 404 rather than
  // asking a repository that does not exist.
  if (isPlaceholderRepo) error(404, "Page not found");

  const client = createClient({ fetch, cookies });

  // Every live page of this site is the live page's own markup, frozen
  // (src/lib/frozen-page/frozen/<uid>.html), filled from the `frozen_page`
  // document with that uid (the operator, 12-14: the home base's
  // decisions/2026-12-14-2209-p1-145-switch-to-frozen-page.md). A uid with no
  // committed artifact, or no document, falls through to the `page` path.
  const frozen = await resolveFrozen(client, params.uid);
  if (frozen) return frozen;
  return loadPage(client, params.uid);
}

// Prerender every frozen page at its live path, and every `page` document.
// "home" renders at "/" via the root route, so it is excluded here. Empty on
// an unconfigured starter so `pnpm build` succeeds before the Prismic repo is
// wired. (No SvelteKit `fetch` here — `entries()` has no request event; the
// client falls back to global fetch, which is fine at build time.)
export async function entries() {
  if (isPlaceholderRepo) return [];

  const frozen = Object.keys(frozenArtifacts);
  const pages = await createClient().getAllByType("page");
  const uids = new Set([...frozen, ...pages.map((page) => page.uid)]);
  uids.delete("home");
  return [...uids].map((uid) => ({ uid }));
}
