// Live's masonry grid, re-laid out at every width as live's runtime does.
//
// /properties' four property cards (`#page-block-5`) sit in a masonry grid.
// Live's server markup carries no positions: its runtime (`DOM().masonry(...)`
// in the page's inline script, config `{columns:3, spacing:20,
// columnWidth:300}`) places the cards about 10ms after load, and again on
// resize. The freeze took the DOM after that ran at 1440, so the template
// holds the three-column positions at every width. Measured on live (12-15):
// one column while the grid is under 600px wide (viewport ≤ 641), two up to
// 899px (viewport ≤ 961), three from 900px; each card goes to the shortest
// column, 20px apart, and the grid is as tall as its tallest column plus one
// gutter (820, 1230, 2460px at 1440, 900, 390).
//
// `layoutMasonry` is that function, ported: the column count, the
// shortest-column placement, the width and left calc() strings and the grid
// height are live's own arithmetic. `FROZEN_ENHANCE_CSS` gives the one-column
// layout without JS, so a phone does not shift when this runs.

export const MASONRY = { columns: 3, spacing: 20, columnWidth: 300 } as const;

export function layoutMasonry(grid: HTMLElement, cfg: typeof MASONRY = MASONRY): void {
  const columns = Math.min(
    cfg.columns,
    Math.floor((grid.offsetWidth || window.innerWidth) / cfg.columnWidth),
  );
  const items = [...grid.children].filter((el): el is HTMLElement =>
    el.classList.contains("cagriditem"),
  );
  const space = cfg.spacing;

  if (columns <= 1) {
    for (const el of items) {
      el.style.transform = "";
      el.style.position = "static";
      el.style.width = "100%";
      el.style.top = "";
      el.style.left = "";
      el.style.margin = `0 0 ${space}px 0`;
      el.style.marginTop = "0";
    }
    grid.style.height = "";
    return;
  }

  const total = space * (columns - 1);
  const colY: number[] = Array.from({ length: columns }, () => 0);
  for (const el of items) {
    // The first strictly shorter column wins, as live's loop does.
    let c = 0;
    for (let k = 1; k < columns; k++) if (colY[k]! < colY[c]!) c = k;
    el.style.transform = "translate3d(0px, 0px, 0px)";
    el.style.position = "absolute";
    el.style.top = `${colY[c]}px`;
    el.style.width = `calc(${100 / columns}% - ${total / columns}px)`;
    el.style.left = `calc(${c * (100 / columns)}% + ${(total / (columns * (columns - 1))) * c}px)`;
    el.style.margin = "";
    el.style.marginTop = "";
    colY[c]! += el.offsetHeight + space;
  }
  grid.style.height = `${Math.max(...colY)}px`;
}

/** Lays out every masonry grid now and on resize; returns the cleanup. */
export function hydrateMasonry(root: ParentNode = document): () => void {
  const grids = [...root.querySelectorAll<HTMLElement>(".cagrid[data-masonry-execref]")];
  if (!grids.length) return () => {};
  const run = () => grids.forEach((g) => layoutMasonry(g));
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Live debounces its resize by 100ms; fonts that land late can change a
  // card's height, so the layout runs again once they are ready.
  const onResize = () => {
    clearTimeout(timer);
    timer = setTimeout(run, 100);
  };
  run();
  void document.fonts?.ready.then(run);
  window.addEventListener("resize", onResize);
  return () => {
    clearTimeout(timer);
    window.removeEventListener("resize", onResize);
  };
}
