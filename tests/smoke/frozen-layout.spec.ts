import { expect, test, type Page } from "@playwright/test";

// The frozen pages' repairs to live's layout, checked as rendered
// (src/lib/frozen-page/enhance.ts FROZEN_ENHANCE_CSS and FrozenPage.svelte;
// matching/LEDGER.md has each one's measurement against live). Each assertion
// is the visible outcome, not a rule's text, so a rule that is present but
// outranked still fails.

const PAGES = ["/", "/properties", "/amenities", "/burbank", "/3800-alameda", "/central-park"];

async function open(page: Page, path: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(path);
}

for (const path of PAGES) {
  test(
    `${path}: the starter's base styles stay off the page`,
    { tag: "@smoke" },
    async ({ page }) => {
      await open(page, path, 1280);
      const got = await page.evaluate(() => {
        const html = getComputedStyle(document.documentElement);
        const content = document.querySelector("#page-content")!.getBoundingClientRect();
        return {
          gutter: html.scrollbarGutter,
          lineHeight: html.lineHeight,
          // Live's page starts at the window's corner and is exactly its width.
          content: [content.left, content.top + scrollY, content.width],
          sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          // Tailwind's preflight, if it reached the template, zeroes list
          // margins and gives every element a solid zero border; live keeps
          // the browser's 16px and none (measured 12-15).
          listMargin: getComputedStyle(document.querySelector("footer ul")!).marginTop,
          border: getComputedStyle(document.querySelector("#page-content div")!).borderTopStyle,
        };
      });
      expect(got).toEqual({
        gutter: "auto",
        lineHeight: "normal",
        content: [0, 0, 1280],
        sideways: 0,
        listMargin: "16px",
        border: "none",
      });
    },
  );

  test(`${path}: every inline SVG keeps its own shapes`, { tag: "@smoke" }, async ({ page }) => {
    // An SVG's presentation attributes are author style, so a revert that
    // reaches inside an <svg> computes every path's `d` to none: the footer
    // logo and the icon sprite drew nothing (12-15). Live draws them all.
    await open(page, path, 390);
    const got = await page.evaluate(() => {
      const paths = [...document.querySelectorAll<SVGPathElement>(".frozen-root svg path[d]")];
      // `/central-park`'s footer has no logo.
      const logo = document.querySelector<SVGSVGElement>("footer svg");
      return {
        paths: paths.length > 0,
        lost: paths.filter((el) => getComputedStyle(el).getPropertyValue("d") === "none").length,
        logo: logo === null || logo.getBBox().width > 0,
      };
    });
    expect(got).toEqual({ paths: true, lost: 0, logo: true });
  });

  test(
    `${path}: no visible text runs past its column from 680 to 1010px`,
    { tag: "@smoke" },
    async ({ page }) => {
      await open(page, path, 1010);
      await page.evaluate(() => document.fonts.ready);
      for (let w = 680; w <= 1010; w += 10) {
        await page.setViewportSize({ width: w, height: 900 });
        const over = await page.evaluate(() => {
          const hits: string[] = [];
          const walker = document.createTreeWalker(
            document.querySelector("#page-content")!,
            NodeFilter.SHOW_TEXT,
          );
          let n: Node | null;
          while ((n = walker.nextNode())) {
            const el = n.parentElement!;
            if (!n.textContent!.trim() || !el.offsetParent) continue;
            if (el.closest('.cagriditem[style*="display:none"]')) continue;
            const col = el.closest(".block-content, .blockcontainer, .cagriditem");
            if (!col) continue;
            const range = document.createRange();
            range.selectNodeContents(n);
            const t = range.getBoundingClientRect();
            const c = col.getBoundingClientRect();
            if (t.width && (t.right - c.right > 1 || c.left - t.left > 1))
              hits.push(n.textContent!.trim().slice(0, 30));
          }
          return hits;
        });
        expect(over, `text past its column at ${w}px`).toEqual([]);
      }
    },
  );
}

test(
  "the frozen pages' body and nav text is Montserrat, self-hosted",
  { tag: "@smoke" },
  async ({ page }) => {
    await open(page, "/properties", 1280);
    await page.evaluate(() => document.fonts.ready);
    const got = await page.evaluate(() => ({
      loaded: [...document.fonts].some(
        (f) => f.family.replace(/"/g, "") === "Montserrat" && f.status === "loaded",
      ),
      nav: getComputedStyle(document.querySelector("nav .navigation0ullia")!).fontFamily,
    }));
    expect(got.loaded).toBe(true);
    expect(got.nav.replace(/"/g, "")).toMatch(/^Montserrat/);
    const weights = await page.evaluate(() =>
      [...document.fonts]
        .filter((f) => f.family.replace(/"/g, "") === "Montserrat")
        .map((f) => f.weight),
    );
    // Live declares one face per weight (400, 500, 600) and none at 300, so its
    // font-weight:300 rules render at 400. A single "300 600" range face would
    // render them at 300 (LEDGER "[fix] Montserrat faces").
    expect([...new Set(weights)].sort()).toEqual(["400", "500", "600"]);
  },
);

test(
  "the mobile menu opens where live's does: close button at the top, live's links",
  { tag: "@smoke" },
  async ({ page }) => {
    for (const width of [320, 390]) {
      await open(page, "/properties", width);
      await page.locator("#navigation0-menuicon").check({ force: true });
      // Measured on live at 320 and 390 (12-15): the button at the bar's top,
      // the four links in Montserrat 400.
      await expect
        .poll(() =>
          page.evaluate(() => ({
            button: Math.round(
              document.querySelector(".navigation0-menu")!.getBoundingClientRect().top,
            ),
            links: [...document.querySelectorAll<HTMLElement>(".navigation0h-d a.navigation0ullia")]
              .filter((a) => a.textContent!.trim())
              .map((a) => [a.textContent!.trim(), getComputedStyle(a).fontWeight]),
          })),
        )
        .toEqual({
          button: 10,
          links: [
            ["Properties", "400"],
            ["Amenities", "400"],
            ["Burbank", "400"],
            ["Contact Us", "400"],
          ],
        });
      // Live's links are full-width rows (its runtime swaps in the `-m` classes,
      // display:block). Each link fills its li, and the li fits the viewport
      // (measured on live at 320: each link 294px wide, x=13).
      const rows = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLAnchorElement>(".navigation0h-d a.navigation0ullia")].map(
          (a) => ({
            link: a.getBoundingClientRect().width,
            row: a.parentElement!.getBoundingClientRect().width,
            fits: a.getBoundingClientRect().width <= document.documentElement.clientWidth,
          }),
        ),
      );
      for (const r of rows) {
        expect(Math.abs(r.link - r.row), `link width at ${width}px`).toBeLessThanOrEqual(1);
        expect(r.fits, `link fits the viewport at ${width}px`).toBe(true);
      }
    }
  },
);

test("keyboard focus shows on the slider arrows", { tag: "@smoke" }, async ({ page }) => {
  await open(page, "/amenities", 1280);
  await page.locator("#page-block-7-left").focus();
  await page.keyboard.press("Tab");
  // The template's `transition150` animates the ring in, so read it settled.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const e = document.activeElement!;
        const cs = getComputedStyle(e);
        return { id: e.id, outline: `${cs.outlineStyle} ${cs.outlineWidth}`, ring: cs.boxShadow };
      }),
    )
    .toEqual({
      id: "page-block-7-right",
      outline: "solid 2px",
      ring: "rgb(75, 75, 110) 0px 0px 0px 4px",
    });
});

test(
  "a page reached by a nav click hydrates like a fresh load",
  { tag: "@smoke" },
  async ({ page }) => {
    // Without the key on the frozen page's root, the router reused the
    // component across the nav click and `onMount` never ran again, so the
    // sliders never hydrated (round 1, 12-15).
    await open(page, "/burbank", 1280);
    // Wait for the router, so the click is a client-side navigation and not a
    // full load (which would hydrate the new page whatever the key did).
    await expect
      .poll(() =>
        page.evaluate(() => document.querySelectorAll(".caslider[aria-roledescription]").length),
      )
      .toBe(2);
    await page.evaluate(
      () => ((window as unknown as { __sameDocument: boolean }).__sameDocument = true),
    );
    await page.locator('nav a[href$="/amenities"]').first().click();
    await page.waitForURL(/\/amenities$/);
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelectorAll(".caslider")].map((t) =>
            t.getAttribute("aria-roledescription"),
          ),
        ),
      )
      .toEqual(["carousel", "carousel", "carousel", "carousel"]);
    expect(
      await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument),
    ).toBe(true);
  },
);

// Every slider the freeze settled, by page (src/lib/frozen-page/carousel.test.ts
// counts them in the templates).
const SLIDERS: Record<string, string[]> = {
  "/properties": ["page-block-8", "page-block-10"],
  "/amenities": [
    "page-block-6-item-0-item-1",
    "page-block-6-item-1-item-1",
    "page-block-6-item-2-item-1",
    "page-block-7",
  ],
  "/burbank": ["page-block-3", "page-block-6"],
  "/3800-alameda": ["page-block-5"],
  "/central-park": ["page-block-5"],
};

for (const [path, ids] of Object.entries(SLIDERS)) {
  test(
    `${path}: every slider keeps one height, whichever slide shows, and its no-JS height`,
    { tag: "@smoke" },
    async ({ browser }) => {
      for (const width of [390, 900]) {
        const heights = async (javaScriptEnabled: boolean) => {
          const context = await browser.newContext({
            viewport: { width, height: 900 },
            javaScriptEnabled,
          });
          const page = await context.newPage();
          await page.goto(path);
          const out: Record<string, number[]> = {};
          for (const id of ids) {
            const box = () =>
              page.evaluate(
                (id) => document.getElementById(id)!.getBoundingClientRect().height,
                id,
              );
            out[id] = [await box()];
            if (javaScriptEnabled) {
              const n = await page.evaluate(
                (id) => document.getElementById(id)!.querySelector(".caslider")!.children.length,
                id,
              );
              for (let i = 1; i < n; i++) {
                await page.locator(`#${id}-right`).dispatchEvent("click");
                await page.waitForTimeout(700);
                out[id]!.push(await box());
              }
            }
          }
          await context.close();
          return out;
        };
        const withJs = await heights(true);
        const without = await heights(false);
        for (const id of ids) {
          const hs = withJs[id]!;
          // Within a pixel (sub-pixel layout). Live holds one height on all of
          // them (measured 12-15 at 390, 900 and 1280).
          expect(Math.max(...hs) - Math.min(...hs), `${id} at ${width}px`).toBeLessThanOrEqual(1);
          expect(
            Math.abs(hs[0]! - without[id]![0]!),
            `${id} at ${width}px, JS against none`,
          ).toBeLessThan(1);
        }
      }
    },
  );
}

test(
  "the nav pins past 600px, and on the splash stays hidden until then",
  { tag: "@smoke" },
  async ({ page }) => {
    const state = () =>
      page.evaluate(() => {
        const nav = document.querySelector<HTMLElement>('nav[data-type^="sticky"]')!;
        return [getComputedStyle(nav).position, getComputedStyle(nav).opacity];
      });
    for (const [path, hiddenAtTop] of [
      ["/", true],
      ["/properties", false],
    ] as const) {
      await open(page, path, 1280);
      await expect.poll(state, path).toEqual(["absolute", hiddenAtTop ? "0" : "1"]);
      await page.evaluate(() => window.scrollTo(0, 601));
      await expect.poll(state, path).toEqual(["fixed", "1"]);
      await page.evaluate(() => window.scrollTo(0, 0));
      await expect.poll(state, path).toEqual(["absolute", hiddenAtTop ? "0" : "1"]);
    }
  },
);

test(
  "Contact Us lands on the leasing contacts without JS",
  { tag: "@smoke" },
  async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      javaScriptEnabled: false,
    });
    const page = await context.newPage();
    for (const path of ["/properties", "/central-park"]) {
      await page.goto(path);
      await page.locator("nav .navigation0h-d a", { hasText: "Contact Us" }).click();
      await expect(page.locator("footer"), path).toBeInViewport();
    }
    await context.close();
  },
);

// /properties' four property cards (src/lib/frozen-page/masonry.ts). Live's
// runtime lays them out at every width; measured on live 12-15: the grid's
// height and each card's [left, top, width] relative to the grid.
const MASONRY: Record<number, [number, [number, number, number][]]> = {
  390: [
    2460,
    [
      [0, 0, 359],
      [0, 820, 359],
      [0, 1640, 359],
      [0, 2050, 359],
    ],
  ],
  900: [
    1230,
    [
      [0, 0, 404],
      [424, 0, 404],
      [0, 820, 404],
      [424, 820, 404],
    ],
  ],
  1440: [
    820,
    [
      [0, 0, 375],
      [395, 0, 375],
      [790, 0, 375],
      [790, 410, 375],
    ],
  ],
};

test(
  "/properties: the property cards take live's layout at 390, 900 and 1440, and a phone's without JS",
  { tag: "@smoke" },
  async ({ browser }) => {
    const layout = async (width: number, javaScriptEnabled: boolean) => {
      const context = await browser.newContext({
        viewport: { width, height: 900 },
        javaScriptEnabled,
      });
      const page = await context.newPage();
      await page.goto("/properties");
      if (javaScriptEnabled) await page.waitForTimeout(400);
      const out = await page.evaluate(() => {
        const g = document.querySelector<HTMLElement>("#page-block-5 .cagrid")!;
        const gr = g.getBoundingClientRect();
        return [
          Math.round(gr.height),
          [...g.children].map((c) => {
            const b = c.getBoundingClientRect();
            return [Math.round(b.left - gr.left), Math.round(b.top - gr.top), Math.round(b.width)];
          }),
        ];
      });
      await context.close();
      return out;
    };
    for (const [width, want] of Object.entries(MASONRY)) {
      expect(await layout(+width, true), `at ${width}px`).toEqual(want);
    }
    // No script yet on a phone: the same single column, so nothing shifts.
    expect(await layout(390, false), "at 390px without JS").toEqual(MASONRY[390]);
  },
);

// The splash logo on `/` swaps by its own width, as live's media loader does
// (`data-swaps="700,500"`). Measured on live 12-15: the stacked cut at 390 and
// 600 (logo 299 and 492px wide), the one-line cut at 720 (602px), the desktop
// logo from 834 (707px).
const LOGO: [number, string, string][] = [
  [390, "45123b2e", "52.0588%"],
  [600, "45123b2e", "52.0588%"],
  [720, "a87614e6", "9.625%"],
  [834, "b9524c8e", "18.75%"],
  [1440, "b9524c8e", "18.75%"],
];

test("the splash logo takes live's cut at each width", { tag: "@smoke" }, async ({ page }) => {
  for (const [width, file, ratio] of LOGO) {
    await open(page, "/", width);
    const got = await page.evaluate(() => {
      const el = document.querySelector<HTMLElement>("[data-rd-swap]")!;
      return [
        getComputedStyle(el).backgroundImage,
        getComputedStyle(el.querySelector(".mediaRatio")!).paddingBottom,
        el.getBoundingClientRect().width,
      ] as const;
    });
    expect(got[0], `logo file at ${width}px`).toContain(file);
    // padding-bottom resolves to px: the ratio of the logo's own width.
    expect(parseFloat(got[1]) / got[2], `logo ratio at ${width}px`).toBeCloseTo(
      parseFloat(ratio) / 100,
      3,
    );
  }
});
