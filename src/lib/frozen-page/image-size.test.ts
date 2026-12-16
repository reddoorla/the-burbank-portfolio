import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { DPR, resizable, slotWidths, TIERS, withWidth, type ImageBoxFile } from "./image-size";

const PRISMIC =
  "https://images.prismic.io/the-burbank-portfolio/K_CJ_2dd09346.jpg?auto=format,compress";

describe("resizable", () => {
  it("is a raster on Prismic's image host", () => {
    expect(resizable(PRISMIC)).toBe(true);
  });
  it("is not an SVG, a GIF, another host, a relative path or nothing", () => {
    expect(resizable("https://images.prismic.io/r/logo.svg?auto=compress")).toBe(false);
    expect(resizable("https://images.prismic.io/r/loop.GIF")).toBe(false);
    expect(resizable("https://cdn.example.com/a.jpg")).toBe(false);
    expect(resizable("/favicon.png")).toBe(false);
    expect(resizable(undefined)).toBe(false);
  });
});

describe("withWidth", () => {
  it("adds a width and keeps Prismic's own parameters as written", () => {
    expect(withWidth(PRISMIC, 960)).toBe(`${PRISMIC}&w=960`);
  });
  it("replaces a width already there", () => {
    expect(withWidth(`${PRISMIC}&w=4000`, 960)).toBe(`${PRISMIC}&w=960`);
  });
});

describe("slotWidths", () => {
  it("sizes /central-park's hero for a 2x desktop and each narrower tier", () => {
    // The 1440px-wide hero whose 4048px original was LCP on a phone (P5).
    expect(slotWidths({ w: 1440, h: 810, source: 4048 })).toEqual({
      base: 2880,
      tiers: [
        [900, 1800],
        [480, 960],
      ],
    });
  });

  it("never asks for more than the widest rendition live served", () => {
    // An icon live already served at its box: the CDN would upscale it.
    expect(slotWidths({ w: 51, h: 7, source: 51 })).toEqual({ base: 51, tiers: [] });
    expect(slotWidths({ w: 757, h: 1068, source: 2000 })).toEqual({
      base: 1514,
      tiers: [
        [900, 1800],
        [480, 960],
      ],
    });
  });

  it("writes a phone tier that only equals the desktop width, so the tablet rule does not reach the phone", () => {
    // base 960, tablet 1800, phone 960: without its own phone rule the
    // tablet's max-width:900 rule would serve 1800 to the phone.
    expect(slotWidths({ w: 480, h: 300, source: 2000 })?.tiers).toEqual([
      [900, 1800],
      [480, 960],
    ]);
  });

  it("leaves a slot it cannot size alone", () => {
    expect(slotWidths(undefined)).toBeNull();
    expect(slotWidths({ w: 300, h: 10, source: null })).toBeNull();
    expect(slotWidths({ w: 0, h: 0, source: 900 })).toBeNull();
  });

  it("orders the tiers widest first, so the narrower rule comes later and wins", () => {
    expect([...TIERS].sort((a, b) => b - a)).toEqual([...TIERS]);
    expect(DPR).toBeGreaterThanOrEqual(2);
  });
});

describe("the committed boxes", () => {
  // Every frozen page carries its freeze's boxes, and every image slot of its
  // template has one: a slot without a box goes out at full size, the defect.
  const dir = join(__dirname, "frozen");
  const pages = readdirSync(dir)
    .filter((f) => f.endsWith(".html"))
    .map((f) => f.slice(0, -5));

  it.each(pages)("%s has a box for every background slot", (uid) => {
    const boxes = JSON.parse(
      readFileSync(join(dir, `${uid}.image-boxes.json`), "utf8"),
    ) as ImageBoxFile;
    const template = readFileSync(join(dir, `${uid}.html`), "utf8");
    const keys = [...template.matchAll(/background-image:url\(⟦i:([^⟧]+)⟧\)/g)].map((m) => m[1]!);
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) expect(boxes.boxes[key], key).toBeDefined();
  });
});
