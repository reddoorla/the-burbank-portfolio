import { error } from "@sveltejs/kit";
import { NotFoundError, ParsingError, RepositoryNotFoundError } from "@prismicio/client";

import type { PageDocument } from "../../prismicio-types";
import { withDocumentLinks } from "$lib/cms-href";
import { pageMeta } from "$lib/page-meta";
import { linkResolver } from "$lib/prismicio";

/** The minimal client surface the loader needs — method syntax keeps the real
 *  `createClient()` return type assignable, and lets tests pass a stub. */
export type PageClient = {
  getByUID(type: "page", uid: string): Promise<PageDocument>;
};

/** Load one `page` document and the layout's head payload for it, with its
 *  document links resolved (see withDocumentLinks).
 *
 *  Only a genuine miss (Prismic's NotFoundError: no document with that uid)
 *  becomes a 404. Everything else — an outage, a bad access token, a wrong
 *  repository name, a malformed response — is rethrown so it surfaces as a
 *  5xx at runtime and fails a prerender loudly instead of baking a false
 *  "Page not found" into the build.
 *
 *  One more answer means "no such page": Prismic refuses a uid query on a type
 *  that has never had a document published ("unexpected field
 *  'my.page.uid'"), so on a frozen site, which publishes no `page` document,
 *  an unknown path would otherwise be a 500. Only that field's refusal counts;
 *  any other parsing error is rethrown.
 *
 *  A uid holding a backslash or a control character is a 404 before any
 *  query: no Prismic uid can hold one, and @prismicio/client does not escape
 *  `\` when it builds the query, so `/foo%5C` (uid `foo\`) would otherwise
 *  throw a ParsingError and answer 500. (Ported from
 *  reddoorla/reddoor-starter#262, 2026-12-16.)
 *
 *  (The route loaders answer 404 themselves on the placeholder repo before
 *  calling this, so an unconfigured clone still builds.) */
export async function loadPage(client: PageClient, uid: string) {
  if (/[\\\p{Cc}]/u.test(uid)) error(404, "Page not found");
  try {
    const page = withDocumentLinks(await client.getByUID("page", uid), linkResolver);
    return { page, ...pageMeta(page) };
  } catch (err) {
    // RepositoryNotFoundError extends NotFoundError but means "wrong repository
    // name", not "no such page" — that must stay loud.
    if (err instanceof NotFoundError && !(err instanceof RepositoryNotFoundError)) {
      error(404, "Page not found");
    }
    if (err instanceof ParsingError && err.message.includes("unexpected field 'my.page.uid'")) {
      error(404, "Page not found");
    }
    throw err;
  }
}
