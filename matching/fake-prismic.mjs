#!/usr/bin/env node
// A local stand-in for the Prismic Content API, serving the seed's fixture
// documents (scripts/seed/seed-frozen.mjs --fixtures <dir>), so the matching
// gate, the smoke tests and Lighthouse can run against a production build
// before the operator publishes the Migration release. Nothing here ships.
//
//   node matching/fake-prismic.mjs <fixtures-dir> [port]
//   VITE_PRISMIC_ENVIRONMENT=http://127.0.0.1:<port>/api/v2 pnpm build
//
// It answers the two calls the site makes: the repository (`/api/v2`) and a
// document search by type, or by type and uid. Any other query is a 400, so a
// new kind of query fails loudly instead of quietly returning nothing.
import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
const port = Number(process.argv[3] ?? 4590);
if (!dir) {
  console.error("usage: node matching/fake-prismic.mjs <fixtures-dir> [port]");
  process.exit(2);
}
const docs = readdirSync(dir)
  .filter((f) => f.endsWith(".json"))
  .map((f) => JSON.parse(readFileSync(join(dir, f), "utf8")));

const REF = "fixture-master";
const json = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

/** Every predicate in a `q` value: `[[at(path, "value")]]` pairs. */
export function predicates(q) {
  return [...q.matchAll(/at\(\s*([\w.]+)\s*,\s*"([^"]*)"\s*\)/g)].map((m) => ({
    path: m[1],
    value: m[2],
  }));
}

/** The documents a search matches, or null for a query this stand-in cannot answer. */
export function search(all, qs) {
  let out = all;
  for (const q of qs) {
    for (const { path, value } of predicates(q)) {
      if (path === "document.type") out = out.filter((d) => d.type === value);
      else if (/^my\.\w+\.uid$/.test(path)) {
        const type = path.split(".")[1];
        out = out.filter((d) => d.type === type && d.uid === value);
      } else return null;
    }
  }
  return out;
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${port}`);
  if (url.pathname === "/api/v2" || url.pathname === "/api/v2/") {
    return json(res, 200, {
      refs: [{ id: "master", ref: REF, label: "Master", isMasterRef: true }],
      bookmarks: {},
      types: Object.fromEntries([...new Set(docs.map((d) => d.type))].map((t) => [t, t])),
      languages: [{ id: "en-us", name: "English - United States" }],
      tags: [],
      forms: {},
      oauth_initiate: "",
      oauth_token: "",
      version: "fake",
      license: "All Rights Reserved",
      experiments: { draft: [], running: [] },
    });
  }
  if (url.pathname === "/api/v2/documents/search") {
    const found = search(docs, url.searchParams.getAll("q"));
    if (found === null) return json(res, 400, { message: `unsupported query ${url.search}` });
    const pageSize = Number(url.searchParams.get("pageSize") ?? 20);
    const page = Number(url.searchParams.get("page") ?? 1);
    const results = found.slice((page - 1) * pageSize, page * pageSize);
    return json(res, 200, {
      page,
      results_per_page: pageSize,
      results_size: results.length,
      total_results_size: found.length,
      total_pages: Math.max(1, Math.ceil(found.length / pageSize)),
      next_page: null,
      prev_page: null,
      results,
    });
  }
  json(res, 404, { message: "not found" });
});
server.listen(port, "127.0.0.1", () =>
  console.log(`fake prismic: ${docs.length} documents on http://127.0.0.1:${port}/api/v2`),
);
