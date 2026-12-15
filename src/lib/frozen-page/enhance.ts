// Render-time repairs for the frozen live-page markup, each one a line in the
// matching ledger ("2026-12-14, the frozen home page"). The committed
// artifact stays byte-faithful to the freeze; these run on every render.

/**
 * Decode one Cloudflare email-protection payload: first hex byte is the XOR
 * key, the rest are the address's chars.
 */
export function decodeCfEmail(hex: string): string {
  const key = parseInt(hex.slice(0, 2), 16);
  let out = "";
  for (let i = 2; i < hex.length; i += 2) {
    out += String.fromCharCode(parseInt(hex.slice(i, i + 2), 16) ^ key);
  }
  return out;
}

/**
 * The original site sat behind Cloudflare, whose email obfuscation rewrote
 * mailto links to `/cdn-cgi/l/email-protection#<hex>` hrefs and `[email
 * protected]` placeholder spans carrying `data-cfemail="<hex>"`. The decoding
 * script is gone with the CDN, so restore both from the baked payloads:
 * hrefs become real `mailto:`, placeholder text becomes the address.
 */
export function rewriteCfEmails(html: string): string {
  return html
    .replace(
      /href="\/cdn-cgi\/l\/email-protection#([0-9a-fA-F]+)"/g,
      (_, hex: string) => `href="mailto:${decodeCfEmail(hex)}"`,
    )
    .replace(
      /(<[^>]*data-cfemail="([0-9a-fA-F]+)"[^>]*>)[^<]*(<)/g,
      (_, open: string, hex: string, close: string) => `${open}${decodeCfEmail(hex)}${close}`,
    );
}

/**
 * The privacy policy, linked from the footer (the original brief's done-when
 * 3; the GA disclosure check in the launch runbook, step 7). Appended as the
 * last item of the footer's contact column, in that column's own markup.
 * LEDGER "[patch] privacy link".
 */
export function addPrivacyLink(html: string): string {
  return html.replace(
    /<\/ul><\/div><\/div><\/footer>/,
    '<li class="footer0ulli" style="display: block;"><a class="footer0ullia rd-privacy" href="/privacy">Privacy</a></li></ul></div></div></footer>',
  );
}

/**
 * The mobile menu's toggle is a bare checkbox whose label holds only the three
 * drawn lines, so it has no accessible name (axe "label"). Name it "Menu".
 * LEDGER "[patch] nav anchors".
 */
export function nameMenuToggle(html: string): string {
  return html.replace(
    /<input id="navigation0-menuicon" type="checkbox"(?![^>]*aria-label)/,
    '<input id="navigation0-menuicon" type="checkbox" aria-label="Menu"',
  );
}

/**
 * The bands' container is the page's main content: live has no `<main>`, so
 * `/` had no main landmark and the layout's skip link had nowhere to go. It
 * gets `role="main"` and is the skip link's target (`+layout.svelte`).
 */
export function markMainLandmark(html: string): string {
  return html.replace(
    /<div id="page-content">/,
    '<div id="page-content" role="main" tabindex="-1">',
  );
}

/**
 * The freeze caught the mobile menu button with the builder's desktop
 * script-set inline position (`right: 82px`), set while the button is hidden
 * above 800px. At phone width live's script sets `right: 4px` (measured at 390
 * on 12-15: the button at x=356, 30px wide), so the frozen button sat 78px
 * left of live's, over the logo at 320.
 */
export function fixMenuButton(html: string): string {
  return html.replace(
    /(<div id="navigation0-menu" class="navigation0-menu" style=")right: 82px;/,
    "$1right: 4px;",
  );
}

/**
 * Live's "Contact Us" nav link is `href="#"`, and a custom script (the builder's
 * `custom_57e1b14f`) scrolls to `footer0`, the leasing team, on click. With JS
 * off the link went nowhere, and on /central-park, whose footer is `footer1`,
 * it went nowhere with JS on too. It now points at the page's own footer, so it
 * works without JS on every page. LEDGER "[patch] nav anchors".
 */
export function contactAnchor(html: string): string {
  const footer = /<footer id="([\w-]+)"/.exec(html)?.[1];
  if (!footer) return html;
  return html.replace(
    /<a class="navigation0ullia data-hashlink" href="#">/g,
    `<a class="navigation0ullia data-hashlink" href="#${footer}">`,
  );
}

const REPAIRS: ReadonlyArray<(html: string) => string> = [
  rewriteCfEmails,
  fixMenuButton,
  nameMenuToggle,
  contactAnchor,
  addPrivacyLink,
  markMainLandmark,
];

export function enhanceFrozenHtml(html: string): string {
  return REPAIRS.reduce((out, repair) => repair(out), html);
}

/**
 * Appended AFTER the artifact CSS (same injected <style>), so these win over
 * the freeze's reveal-force block by both order and specificity:
 * - `.rd-fx-wait/.rd-fx-run`: scroll-reveal for below-fold `.block-effects`
 *   elements — FrozenPage's hydration adds `wait` only to elements below the
 *   viewport (above-fold content never flashes) and swaps to `run` on
 *   intersection. No-JS and reduced-motion users keep the force-visible page.
 * - `scroll-margin-top`: anchor targets clear the pinned nav, 67px tall
 *   (40px at 800px and under), as live's own scroll offset does.
 * - `scroll-behavior`: smooth native anchor scrolling, motion-gated.
 */
export const FROZEN_ENHANCE_CSS = [
  ".block-effects.rd-fx-wait{opacity:0!important;transform:translateY(18px)!important;transition:none!important}",
  ".block-effects.rd-fx-run{opacity:1!important;transform:none!important;transition:opacity .65s cubic-bezier(.2,.55,.88,.95),transform .65s cubic-bezier(.2,.55,.88,.95)!important}",
  // Anchor targets clear the fixed nav (67px tall above 800px, 40px below).
  '[id^="page-block-"],footer[id^="footer"],#page-content{scroll-margin-top:67px}',
  '@media (max-width:800px){[id^="page-block-"],footer[id^="footer"],#page-content{scroll-margin-top:40px}}',
  // The starter's base `html` rule reserves a scrollbar gutter and pads anchor
  // jumps; Tailwind's preflight sets `line-height:1.5` on html, which every
  // line box with an inline-block in it inherits. Live has none of these (the
  // Tower's gate found all three, 12-14). Unlayered, so it beats `@layer base`.
  "html{scrollbar-gutter:auto;scroll-padding-top:0;line-height:normal}",
  // Keyboard focus that shows. Above 800px the menu checkbox is hidden with
  // its menu, so it leaves the tab order instead of being an invisible stop;
  // below, its focus rings the menu button.
  "@media not all and (max-width:800px){#navigation0-menuicon{display:none}}",
  "#navigation0-menuicon:focus-visible~.navigation0-menu .navigation0-menuiconholder{outline:2px solid #4b4b6e;outline-offset:6px}",
  // The slider arrows sit on photographs and on white, and the template's
  // own rules leave them no focus ring at all (every arrow on four pages,
  // measured 12-15). A white ring inside a #4b4b6e one shows on either ground.
  ".icon-arrows:focus-visible{outline:2px solid #fff;outline-offset:0;box-shadow:0 0 0 4px #4b4b6e}",
  // Open, live's script moves the button to the top of the bar (inline
  // `top: 10px; margin-top: 0px`, measured at 320 and 390 on 12-15); without
  // it the close button sat mid-screen, at half the open menu's height. The
  // freeze's inline `top: 50%` is outranked only by !important.
  "#navigation0-menuicon:checked~.navigation0-menu{top:10px!important;margin-top:0!important}",
  // On `/` live's script hides the nav until the page scrolls (the builder's
  // `custom_0a61e9db`; FrozenPage.svelte). A keyboard user who tabs into it
  // sees it.
  "nav.rd-nav-hidden{opacity:0!important}nav.rd-nav-hidden:focus-within{opacity:1!important}",
  // The splash logo on `/` (`data-rd-swap`): live's media loader swaps it by
  // the logo's own width, to a one-line cut under 700px and a stacked one
  // under 500px (`data-swaps="700,500"`, ratios 9.625% and 52.06%; measured
  // 12-15 from 320 to 1440). The logo's block is exactly as wide as the logo
  // below 900px, so a container query on it reads the same width.
  ".block-content:has(>[data-rd-swap]){container-type:inline-size}@container (width < 700px){[data-rd-swap]{background-image:var(--rd-swap-700)!important}[data-rd-swap]>.mediaRatio{padding-bottom:9.625%!important}}@container (width < 500px){[data-rd-swap]{background-image:var(--rd-swap-500)!important}[data-rd-swap]>.mediaRatio{padding-bottom:52.0588%!important}}",
  // /properties' masonry grid (masonry.ts): the freeze holds its 1440
  // positions, three columns at every width. Under 600px of grid, live's
  // runtime stacks the cards full width, 20px apart; this gives that layout
  // before any script runs, so a phone does not shift when masonry.ts lays
  // the grid out again (to the same place). Wider, masonry.ts places them.
  ".block-sub-item-container:has(>.cagrid[data-masonry-execref]){container-type:inline-size}@container (width < 600px){.cagrid[data-masonry-execref]{height:auto!important}.cagrid[data-masonry-execref]>.cagriditem{position:static!important;width:100%!important;margin:0 0 20px!important;transform:none!important;top:auto!important;left:auto!important}}",
  // In the open mobile menu live's script swaps the links to their `-m`
  // classes (weight 400, 20px padding, no margin); give the frozen links the
  // same styles at the stylesheet's own mobile breakpoint. Live's `-m` links are
  // display:block, so each is a full-width row and the 300px logo shrinks to the
  // column (round 1: at 320 the logo link was 340px in a 294px column and was
  // clipped), hence display:block on the link too.
  ".navigation0h-m .navigation0ullia{padding:20px;margin:0;display:block}.navigation0h-m .navigation0ulli{display:block;white-space:normal;list-style-type:none}",
  "@media (max-width:800px){.navigation0h-d .navigation0ullia{font-weight:400;padding:20px;margin:0;border:0;display:block}.navigation0h-d .navigation0ulli{display:block;white-space:normal}}",
  // Tailwind's preflight (`@layer base`) restyles every element the template's
  // CSS leaves to the browser: border-box sizing, a solid zero border, list
  // margins, link underlines, block images. Live has none of it. The order
  // statement puts this layer after Tailwind's four even though this style
  // lands before app.css in the head (layers rank by first mention), so it
  // outranks preflight, and it reverts each property to the browser's default
  // inside the frozen page only; the template's own CSS is unlayered and still
  // wins over it. `properties` must come first, or older Safari and Firefox
  // rank it above the utilities (the Tower's review round 2).
  //
  // Not inside an `<svg>`: an SVG's presentation attributes (`d`, `transform`,
  // `fill`) count as author style, so `all:revert` throws them away, every
  // path computes `d: none`, and the footer's logo and the icon sprite draw
  // nothing (found 12-15 on the round-1 screenshots; the Tower carries it too).
  // Preflight sets nothing inside an SVG that the page relies on.
  "@layer properties,theme,base,components,utilities,frozen-ua;@layer frozen-ua{.frozen-root,.frozen-root :not(svg *),.frozen-root ::before,.frozen-root ::after{all:revert}}",
  // The headline face: live's web-font family `lstb` is FreightText Pro Medium
  // (its name table, matching/spec/capture), an Adobe Fonts face this site
  // holds no licence to self-host. Until the operator settles that
  // (docs/launch-handoff.md), `lstb` is Newsreader Medium (OFL, self-hosted),
  // scaled 93.4% so its advance widths match FreightText's on the site's own
  // headlines (mean ratio 1.071 unscaled, 1.038 to 1.102). Live's kit carried
  // only weight 500, so 400 requests also land on it, as on live.
  '@font-face{font-family:lstb;font-style:normal;font-weight:400 500;font-display:swap;size-adjust:93.4%;src:url("/fonts/newsreader-latin.woff2") format("woff2")}',
  "@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth}}",
  // Map legend plus/minus glyph: the live CSS centers the horizontal bar at
  // 50% of the chip but hardcodes the vertical bar at top:10px (and the active
  // collapse at 17px), correct only for a 34px chip. Center both bars.
  ".map_icon_plusm:before{top:calc(50% - 7px);height:14px}",
  '.map_icon[data-clicked="1"] .map_icon_plusm:before{top:50%;height:0}',
  // The map's inactive legend chips: live is white on #919fad, 2.70:1, under AA
  // for 14px text. The band set's slate (#52667e, 5.90:1). The active chip
  // keeps live's #4b4b6e on white. LEDGER "[a11y]".
  '.map_icon:not([data-clicked="1"]){background-color:#52667e}',
].join("");
