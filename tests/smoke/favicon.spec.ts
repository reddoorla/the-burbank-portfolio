import { expect, test } from "@playwright/test";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// The site's favicon is live's own, not the starter's. Live links a w:96 and a
// w:192 rendition, and the builder serves the same 64x64 file for both (one
// sha256 in the capture), so every icon the page links must be byte-for-byte
// that file.
const manifest = JSON.parse(
  readFileSync(
    fileURLToPath(new URL("../../matching/spec/capture/manifest.json", import.meta.url)),
    "utf8",
  ),
) as { files: { url: string; sha256: string }[] };
const captured = (width: number) =>
  manifest.files.find((f) => f.url.includes(`/w:${width}/`) && f.url.includes("24f8580e"))!.sha256;

test(
  "the page's icons are live's own icon, the capture's w:96 and w:192 renditions (one 64x64 file)",
  { tag: "@smoke" },
  async ({ page, request }) => {
    await page.goto("/");
    const links = await page
      .locator('head link[rel="icon"], head link[rel="apple-touch-icon"]')
      .evaluateAll((els) => els.map((e) => (e as HTMLLinkElement).href));
    expect(links.length).toBeGreaterThan(0);
    const hashes = new Set<string>();
    for (const href of links) {
      const res = await request.get(href);
      expect(res.status(), href).toBe(200);
      hashes.add(
        createHash("sha256")
          .update(await res.body())
          .digest("hex"),
      );
    }
    expect(captured(96)).toBe(captured(192));
    expect([...hashes]).toEqual([captured(96)]);
  },
);
