import { test, expect } from "@playwright/test";

import { axe } from "../interaction/axe";

// The six frozen pages, audited as a visitor gets them. Serious and critical
// only: the brief's bar (P1-145, "axe … 0 serious or critical"). Two were found
// on 2026-12-15 and fixed: /burbank's building links at 2.36:1 (LEDGER
// "[a11y] contrast"), and /properties' building cards, whose img role hid the
// links inside them (axe nested-interactive).
const pages = ["/", "/properties", "/amenities", "/burbank", "/3800-alameda", "/central-park"];

for (const path of pages) {
  test(
    `${path}: no serious or critical axe violation at 390 and 1440`,
    { tag: "@smoke" },
    async ({ browser }) => {
      for (const width of [390, 1440]) {
        const context = await browser.newContext({ viewport: { width, height: 900 } });
        const page = await context.newPage();
        await page.emulateMedia({ reducedMotion: "reduce" });
        await page.goto(path);
        const results = await axe(page)
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
          .analyze();
        const bad = results.violations
          .filter((v) => v.impact === "serious" || v.impact === "critical")
          .map((v) => `${width} ${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
        expect(bad).toEqual([]);
        await context.close();
      }
    },
  );
}
