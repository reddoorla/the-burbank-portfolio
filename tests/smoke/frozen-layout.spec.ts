import { expect, test, type Locator, type Page } from "@playwright/test";

// The frozen pages' repairs to live's layout, checked as rendered
// (src/lib/frozen-page/enhance.ts FROZEN_ENHANCE_CSS and FrozenPage.svelte;
// matching/LEDGER.md has each one's measurement against live). Each assertion
// is the visible outcome, not a rule's text, so a rule that is present but
// outranked still fails.
//
// The tests that hold live's own numbers (an offset, a weight, a colour) are
// untagged: they were written to match live, and a design change may move them.

const PAGES = ["/", "/properties", "/amenities", "/burbank", "/3800-alameda", "/central-park"];

async function open(page: Page, path: string, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(path);
}

for (const path of PAGES) {
  test(`${path}: the starter's base styles stay off the page`, async ({ page }) => {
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
  });

  test(`${path}: the page never scrolls sideways`, { tag: "@smoke" }, async ({ page }) => {
    for (const width of [390, 900, 1280]) {
      await open(page, path, width);
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(sideways, `${width}px`).toBe(0);
    }
  });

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

test("the pages' own web font arrives", { tag: "@smoke" }, async ({ page }) => {
  await open(page, "/properties", 1280);
  // The menu's own family, so that the serif Adobe serves cannot pass for it.
  await expect
    .poll(() =>
      page.evaluate(() => {
        const name = (family: string) => family.split(",")[0]!.trim().replace(/["']/g, "");
        const own = name(
          getComputedStyle(document.querySelector("nav .navigation0ullia")!).fontFamily,
        );
        return [...document.fonts].some((f) => name(f.family) === own && f.status === "loaded");
      }),
    )
    .toBe(true);
});

test("the frozen pages' body and nav text is Montserrat, self-hosted", async ({ page }) => {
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
  const weights = await page.evaluate(() => {
    // Whether a unicodeRange ("U+41, U+4??, U+0-7F") covers code point 0x41.
    const coversA = (range: string) =>
      range.split(",").some((part) => {
        const p = part.trim().replace(/^U\+/i, "");
        const [lo, hi] = p.includes("?")
          ? [parseInt(p.replace(/\?/g, "0"), 16), parseInt(p.replace(/\?/g, "F"), 16)]
          : p.includes("-")
            ? p.split("-").map((h) => parseInt(h, 16))
            : [parseInt(p, 16), parseInt(p, 16)];
        return lo <= 0x41 && 0x41 <= hi;
      });
    return [...document.fonts]
      .filter((f) => f.family.replace(/"/g, "") === "Montserrat" && coversA(f.unicodeRange))
      .map((f) => f.weight);
  });
  // Live declares one face per weight (400, 500, 600) and none at 300, so its
  // font-weight:300 rules render at 400. A single "300 600" range face would
  // render them at 300 (LEDGER "[fix] Montserrat faces"). Each weight must
  // have a face covering Latin capital A; a set of weights alone let a deleted
  // latin face through (review round 2).
  expect([...new Set(weights)].sort()).toEqual(["400", "500", "600"]);
});

test(
  "the mobile menu opens, shows its links, and closes again",
  { tag: "@smoke" },
  async ({ page }) => {
    for (const width of [320, 390]) {
      await open(page, "/properties", width);
      const contact = page.locator("nav .navigation0h-d a", { hasText: "Contact Us" });
      const button = page.locator('label[for="navigation0-menuicon"]');
      await expect(contact).not.toBeInViewport();
      await button.click();
      await expect(contact).toBeInViewport({ ratio: 1 });
      // The close button stays with the header, not adrift over the page.
      await expect
        .poll(() => button.evaluate((el) => el.getBoundingClientRect().bottom / window.innerHeight))
        .toBeLessThan(0.25);
      await button.click();
      await expect(contact).not.toBeInViewport();
    }
  },
);

test("the mobile menu opens where live's does: close button at the top, live's links", async ({
  page,
}) => {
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
    // (live at 320: each link fills its row, 294px).
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLAnchorElement>(".navigation0h-d a.navigation0ullia")].map(
        (a) => {
          const box = a.getBoundingClientRect();
          return {
            link: box.width,
            row: a.parentElement!.getBoundingClientRect().width,
            left: box.left,
            right: box.right,
            vw: document.documentElement.clientWidth,
          };
        },
      ),
    );
    for (const r of rows) {
      // A closed menu measures 0 against a 0-wide row, so the width match
      // alone passes; a visible link must be wider than half the viewport.
      expect(r.link, `link visible at ${width}px`).toBeGreaterThan(r.vw / 2);
      expect(Math.abs(r.link - r.row), `link width at ${width}px`).toBeLessThanOrEqual(1);
      expect(r.left).toBeGreaterThanOrEqual(0);
      expect(r.right).toBeLessThanOrEqual(r.vw);
    }
  }
});

// What a visitor could see of a button's focus ring: the outline and shadow
// colours that stand out from white by 3:1 (WCAG 1.4.11), once any transition
// has ended. A white ring alone would vanish on a light ground.
const ring = (button: Locator) =>
  button.evaluate(async (el) => {
    const cs = getComputedStyle(el);
    void cs.outlineColor;
    await Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {})));
    const outlined = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0;
    const colours = [
      ...(outlined ? [cs.outlineColor] : []),
      ...(cs.boxShadow.match(/rgba?\([^)]+\)/g) ?? []),
    ];
    return colours
      .filter((colour) => {
        const [r = 0, g = 0, b = 0, alpha = 1] = colour.match(/[\d.]+/g)!.map(Number);
        const [lr, lg, lb] = [r, g, b].map((v) =>
          v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4,
        ) as [number, number, number];
        return alpha > 0.5 && 1.05 / (0.2126 * lr + 0.7152 * lg + 0.0722 * lb + 0.05) >= 3;
      })
      .join(" ");
  });

test("keyboard focus shows on the slider arrows", { tag: "@smoke" }, async ({ page }) => {
  await open(page, "/amenities", 1280);
  const arrow = page.locator("#page-block-7-right");
  const atRest = await ring(arrow);
  await page.locator("#page-block-7-left").focus();
  await page.keyboard.press("Tab");
  await expect(arrow).toBeFocused();
  const focused = await ring(arrow);
  expect(focused).not.toBe("");
  // Compared with the button at rest, so a shadow it always wears does not count.
  expect(focused).not.toBe(atRest);
});

test("the slider arrows' focus ring is live's outline and the repair's ring", async ({ page }) => {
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
    `${path}: every slider steps through its slides and back to the first, at one height`,
    { tag: "@smoke" },
    async ({ page }) => {
      for (const width of [390, 900, 1280]) {
        await open(page, path, width);
        for (const id of ids) {
          const height = () =>
            page.evaluate((id) => document.getElementById(id)!.getBoundingClientRect().height, id);
          const shown = () =>
            page.evaluate(
              (id) =>
                [...document.getElementById(id)!.querySelector(".caslider")!.children]
                  .map((el, i) => (getComputedStyle(el).display === "none" ? -1 : i))
                  .filter((i) => i >= 0),
              id,
            );
          await expect(page.locator(`#${id} .caslider`)).toHaveAttribute(
            "aria-roledescription",
            "carousel",
          );
          const n = await page.locator(`#${id} .caslider`).evaluate((el) => el.children.length);
          expect(n, `slides in ${id}`).toBeGreaterThan(1);
          const first = await height();
          for (let i = 0; i < n; i++) {
            await expect.poll(shown, `${id} at ${width}px`).toEqual([i]);
            // Else the page below the slider jumps on each click.
            expect(
              Math.abs((await height()) - first),
              `${id} at ${width}px, height at slide ${i}`,
            ).toBeLessThanOrEqual(1);
            await page.locator(`#${id}-right`).dispatchEvent("click");
          }
          await expect.poll(shown, `${id} at ${width}px, back to the first`).toEqual([0]);
        }
      }
    },
  );

  test(
    `${path}: every slider is as tall without scripts, so nothing jumps when they start`,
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
          if (javaScriptEnabled)
            for (const id of ids)
              await expect(page.locator(`#${id} .caslider`)).toHaveAttribute(
                "aria-roledescription",
                "carousel",
              );
          const out = await page.evaluate(
            (ids) => ids.map((id) => document.getElementById(id)!.getBoundingClientRect().height),
            ids,
          );
          await context.close();
          return out;
        };
        const [withJs, without] = await Promise.all([heights(true), heights(false)]);
        ids.forEach((id, i) =>
          expect(
            Math.abs(withJs[i]! - without[i]!),
            `${id} at ${width}px, JS against none`,
          ).toBeLessThan(1),
        );
      }
    },
  );
}

test("the menu follows a reader down the page", { tag: "@smoke" }, async ({ page }) => {
  for (const path of ["/", "/properties"]) {
    await open(page, path, 1280);
    await page.evaluate(() => window.scrollTo(0, 1500));
    const contact = page.locator("nav .navigation0h-d a", { hasText: "Contact Us" });
    await expect(contact, path).toBeInViewport();
    await expect(page.locator('nav[data-type^="sticky"]'), path).not.toHaveCSS("opacity", "0");
  }
});

test("the nav pins past 600px, and on the splash stays hidden until then", async ({ page }) => {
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
});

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
  "/properties: the property cards fit the screen, hold their text, and none covers another",
  { tag: "@smoke" },
  async ({ browser }) => {
    for (const javaScriptEnabled of [true, false]) {
      for (const width of javaScriptEnabled ? [390, 900, 1440] : [390]) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          javaScriptEnabled,
        });
        const page = await context.newPage();
        await page.goto("/properties");
        // The scripts lay the cards out again, so judge them once those ran.
        if (javaScriptEnabled)
          await expect(page.locator("#page-block-8 .caslider")).toHaveAttribute(
            "aria-roledescription",
            "carousel",
          );
        const faults = () =>
          page.evaluate(() => {
            const els = [...document.querySelectorAll("#page-block-5 .cagrid > *")];
            const cards = els.map((el) => el.getBoundingClientRect());
            const out = cards.length > 1 ? [] : ["no cards"];
            els.forEach((el, i) => {
              const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
              const range = document.createRange();
              for (let n = walker.nextNode(); n; n = walker.nextNode()) {
                if (!n.textContent!.trim()) continue;
                range.selectNodeContents(n);
                const t = range.getBoundingClientRect();
                const c = cards[i]!;
                if (
                  t.width &&
                  (t.left < c.left - 1 || t.right > c.right + 1 || t.bottom > c.bottom + 1)
                )
                  out.push(`card ${i} cuts off "${n.textContent!.trim().slice(0, 30)}"`);
              }
            });
            cards.forEach((a, i) => {
              if (!a.width || !a.height || a.left < 0 || a.right > window.innerWidth + 1)
                out.push(`card ${i} is off the screen`);
              cards.slice(i + 1).forEach((b, j) => {
                const across = Math.min(a.right, b.right) - Math.max(a.left, b.left);
                const down = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
                if (across > 1 && down > 1) out.push(`card ${i} covers card ${i + 1 + j}`);
              });
            });
            return out;
          });
        await expect.poll(faults, `${width}px, scripts ${javaScriptEnabled}`).toEqual([]);
        await context.close();
      }
    }
  },
);

test("/properties: the property cards take live's layout at 390, 900 and 1440, and a phone's without JS", async ({
  browser,
}) => {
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
});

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

test("the splash logo shows a picture at each width", { tag: "@smoke" }, async ({ page }) => {
  for (const width of [390, 720, 1440]) {
    await open(page, "/", width);
    const logo = page.locator("[data-rd-swap]");
    await expect(logo).toBeVisible();
    const drawn = await logo.evaluate(async (el) => {
      const url = getComputedStyle(el).backgroundImage.match(/url\("(.+?)"\)/)?.[1];
      const img = new Image();
      img.src = url ?? "";
      await img.decode().catch(() => {});
      return img.naturalWidth > 0;
    });
    expect(drawn, `logo at ${width}px`).toBe(true);
  }
});

test("the splash logo takes live's cut at each width", async ({ page }) => {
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

// Not @smoke: it depends on motion (the fade-up and its timing), so it runs in
// `test:scaffold` and never gates a merge.
test("Back to a scrolled page shows the blocks in view without a fade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page, "/amenities", 1280);
  await expect
    .poll(() =>
      page.evaluate(() => document.querySelectorAll(".caslider[aria-roledescription]").length),
    )
    .toBe(4);
  await page.evaluate(() => window.scrollTo(0, 3000));
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(3000);
  await page.locator('nav a[href$="/burbank"]').first().click();
  await page.waitForURL(/\/burbank$/);
  await page.goBack();
  await page.waitForURL(/\/amenities$/);
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(3000);
  // Every block in view or above it was on screen or passed: none may have
  // been armed to fade (`rd-fx-wait`, then `rd-fx-run`, which stays). Reading
  // opacity alone passed once the fade had finished (round 2's fold, its
  // mutant), so the classes are what is checked, and opacity besides.
  const inView = () =>
    page.evaluate(() => {
      const els = [...document.querySelectorAll<HTMLElement>(".block-effects")].filter(
        (el) => el.getBoundingClientRect().top < window.innerHeight,
      );
      const visible = els.filter((el) => el.getBoundingClientRect().bottom > 0);
      return {
        count: visible.length,
        armed: els
          .filter((el) => el.classList.contains("rd-fx-wait") || el.classList.contains("rd-fx-run"))
          .map((el) => el.id || el.className),
        notOpaque: visible.map((el) => getComputedStyle(el).opacity).filter((o) => o !== "1"),
      };
    });
  await expect.poll(inView).toMatchObject({ armed: [], notOpaque: [] });
  expect((await inView()).count, "blocks in view").toBeGreaterThan(0);
});

// Chromium holds a section in place as the page above it changes; WebKit and
// Firefox do not always. The second case is theirs: the growth comes with the
// load event, with Chromium's own hold switched off.
for (const [when, atLoad] of [
  ["late", false],
  ["as it finishes loading, unheld by the browser", true],
] as const)
  test(
    `a link opened straight to a section lands on it when the page above grows ${when}`,
    { tag: "@smoke" },
    async ({ page }) => {
      // The web fonts rewrap the text above a section after the browser has
      // aimed at it. The growth is made here instead, on the first frame the page
      // has scrolled, so the test needs no font to be slow. The gate asks for
      // reduced motion everywhere; the fault needs motion on. It measures a box
      // and is still @smoke: it compares the page with its own scroll margin, so
      // no change of size can turn it red, and a link that misses is a client's
      // bug. Dropping the glide on purpose does turn it red, at the last step.
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.route("**/held-until-started.png", async (route) => {
        // Landed, and the page's own script running: it is what pins the bar.
        await page.waitForFunction(
          () =>
            document.querySelector<HTMLElement>('nav[data-type^="sticky"]')?.style.position ===
            "fixed",
        );
        await route.abort();
      });
      await page.addInitScript((atLoad) => {
        const grow = () => {
          const above = document.querySelector<HTMLElement>("#page-block-4");
          if (!above || window.scrollY === 0) return void requestAnimationFrame(grow);
          if (atLoad) document.documentElement.style.overflowAnchor = "none";
          const before = above.offsetHeight;
          above.style.paddingBottom = `${parseFloat(getComputedStyle(above).paddingBottom) + 300}px`;
          document.documentElement.dataset.grew = String(above.offsetHeight - before);
        };
        if (!atLoad) return void requestAnimationFrame(grow);
        window.addEventListener("load", grow);
        // A picture on its way holds the load event back.
        new Image().src = "/held-until-started.png";
      }, atLoad);
      await page.goto("/#footer0");
      await expect
        .poll(() => page.evaluate(() => Number(document.documentElement.dataset.grew ?? 0)))
        .toBeGreaterThan(100);
      // How far the page rests from where the section's own scroll margin puts
      // it, or from the page's end where that comes first.
      const off = () =>
        page.evaluate(() => {
          const target = document.getElementById("footer0")!;
          const wanted =
            target.getBoundingClientRect().top +
            window.scrollY -
            parseFloat(getComputedStyle(target).scrollMarginTop);
          const end = document.documentElement.scrollHeight - window.innerHeight;
          return Math.abs(window.scrollY - Math.min(wanted, end));
        });
      await expect.poll(off).toBeLessThanOrEqual(8);
      // Once the page is in, menu clicks glide, and switching that on moved nothing.
      await expect
        .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior))
        .toBe("smooth");
      await expect.poll(off).toBeLessThanOrEqual(8);
    },
  );
