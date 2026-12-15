// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { hydrateMasonry, layoutMasonry } from "./masonry";

// /properties' four cards: two 800px tall, two 390px, as live renders them.
const HEIGHTS = [800, 800, 390, 390];

function grid(width: number): HTMLElement {
  document.body.innerHTML =
    `<div class="block-grid-container cagrid" data-columns="3" data-masonry-execref="content/pages/1/items/5.masonry" style="height: 820px;">` +
    HEIGHTS.map(
      () =>
        `<div class="block-subcontent cagriditem top grid-3 " style="position: absolute; top: 0px; width: calc(33.3333% - 13.3333px); left: calc(0% + 0px);"></div>`,
    ).join("") +
    `</div>`;
  const g = document.querySelector<HTMLElement>(".cagrid")!;
  Object.defineProperty(g, "offsetWidth", { value: width, configurable: true });
  [...g.children].forEach((el, i) =>
    Object.defineProperty(el, "offsetHeight", { value: HEIGHTS[i], configurable: true }),
  );
  return g;
}
const place = (g: HTMLElement) =>
  [...g.children].map((el) => {
    const s = (el as HTMLElement).style;
    // A browser serialises 100/3 as 33.3333; jsdom keeps every digit.
    const r = (v: string) => v.replace(/\d+\.\d+/g, (n) => String(+(+n).toFixed(4)));
    return [s.position, s.top, r(s.left), r(s.width)];
  });

afterEach(() => {
  document.body.innerHTML = "";
});

// Each case is live's own layout, measured on www.theburbankportfolio.com on
// 12-15 (grid width, the cards' tops and columns, the grid's height).
describe("layoutMasonry", () => {
  it("lays three columns from a 900px grid, the short cards stacked in the third (1440: 820px)", () => {
    const g = grid(1165);
    layoutMasonry(g);
    expect(place(g)).toEqual([
      ["absolute", "0px", "calc(0% + 0px)", "calc(33.3333% - 13.3333px)"],
      ["absolute", "0px", "calc(33.3333% + 6.6667px)", "calc(33.3333% - 13.3333px)"],
      ["absolute", "0px", "calc(66.6667% + 13.3333px)", "calc(33.3333% - 13.3333px)"],
      ["absolute", "410px", "calc(66.6667% + 13.3333px)", "calc(33.3333% - 13.3333px)"],
    ]);
    expect(g.style.height).toBe("820px");
  });

  it("lays two columns from a 600px grid, two rows of cards (900: 1230px)", () => {
    const g = grid(828);
    layoutMasonry(g);
    expect(place(g)).toEqual([
      ["absolute", "0px", "calc(0% + 0px)", "calc(50% - 10px)"],
      ["absolute", "0px", "calc(50% + 10px)", "calc(50% - 10px)"],
      ["absolute", "820px", "calc(0% + 0px)", "calc(50% - 10px)"],
      ["absolute", "820px", "calc(50% + 10px)", "calc(50% - 10px)"],
    ]);
    expect(g.style.height).toBe("1230px");
  });

  it("stacks the cards full width under a 600px grid, and drops the frozen height (390)", () => {
    const g = grid(359);
    layoutMasonry(g);
    for (const el of g.children) {
      const s = (el as HTMLElement).style;
      expect([s.position, s.width, s.top, s.left, s.margin]).toEqual([
        "static",
        "100%",
        "",
        "",
        "0px 0px 20px",
      ]);
    }
    expect(g.style.height).toBe("");
  });

  it("switches at live's boundaries: 599px of grid is one column, 600 two, 899 two, 900 three", () => {
    const cols = (w: number) => {
      const g = grid(w);
      layoutMasonry(g);
      return new Set(place(g).map((p) => p[2])).size;
    };
    expect([cols(599), cols(600), cols(899), cols(900)]).toEqual([1, 2, 2, 3]);
  });
});

describe("hydrateMasonry", () => {
  it("lays out a masonry grid on hydration and leaves other grids alone", () => {
    const g = grid(828);
    document.body.insertAdjacentHTML(
      "beforeend",
      `<div class="cagrid" style="height: 5px"><div class="cagriditem" style="top: 7px"></div></div>`,
    );
    const stop = hydrateMasonry();
    expect(g.style.height).toBe("1230px");
    const other = document.querySelectorAll<HTMLElement>(".cagrid")[1]!;
    expect(other.style.height).toBe("5px");
    expect((other.firstElementChild as HTMLElement).style.top).toBe("7px");
    stop();
  });

  it("relays out when the window resizes", () => {
    const g = grid(1165);
    const stop = hydrateMasonry();
    expect(place(g).map((p) => p[2])).toEqual([
      "calc(0% + 0px)",
      "calc(33.3333% + 6.6667px)",
      "calc(66.6667% + 13.3333px)",
      "calc(66.6667% + 13.3333px)",
    ]);
    vi.useFakeTimers();
    // The window narrows to 828px: the grid is now 828px wide.
    Object.defineProperty(g, "offsetWidth", { value: 828, configurable: true });
    window.dispatchEvent(new Event("resize"));
    vi.advanceTimersByTime(100);
    vi.useRealTimers();
    // Two columns, as the 828px test expects.
    expect(place(g)).toEqual([
      ["absolute", "0px", "calc(0% + 0px)", "calc(50% - 10px)"],
      ["absolute", "0px", "calc(50% + 10px)", "calc(50% - 10px)"],
      ["absolute", "820px", "calc(0% + 0px)", "calc(50% - 10px)"],
      ["absolute", "820px", "calc(50% + 10px)", "calc(50% - 10px)"],
    ]);
    stop();
  });
});
