// Build-time only: sends this repository's Prismic Content API requests to the
// local fake (matching/fake-prismic.mjs), so a production build can prerender
// the seeded documents before they are published. Load it with
//   NODE_OPTIONS="--import ./matching/prismic-redirect.mjs" FAKE_PRISMIC=http://127.0.0.1:4590 pnpm build
// Nothing here ships: it patches the build process's fetch, not the site.
const target = process.env.FAKE_PRISMIC;
if (target) {
  const real = globalThis.fetch;
  const HOST = /^https:\/\/the-burbank-portfolio\.(cdn\.)?prismic\.io\//;
  globalThis.fetch = (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (HOST.test(url)) return real(url.replace(HOST, `${target}/`), init);
    return real(input, init);
  };
}
