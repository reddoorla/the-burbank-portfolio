import { describe, it, expect } from "vitest";
import {
  decodeCfEmail,
  rewriteCfEmails,
  enhanceFrozenHtml,
  FROZEN_ENHANCE_CSS,
  markMainLandmark,
  fixMenuButton,
  contactAnchor,
  linkDataLinks,
  useKitSerif,
} from "./enhance";
import { substitute } from "./substitute";
import { frozenArtifacts } from "./artifacts";
import { readFileSync } from "node:fs";

const pages = Object.entries(frozenArtifacts).map(([uid, art]) => [uid, art.template] as const);

describe("decodeCfEmail", () => {
  it("decodes a real payload from the-pointe's footer", () => {
    expect(decodeCfEmail("7e2a111a1a503a11101b073e1d1c0c1b501d1113")).toBe("Todd.Doney@cbre.com");
  });
});

describe("rewriteCfEmails", () => {
  it("turns email-protection hrefs into mailto: and fills placeholder text", () => {
    const html =
      '<a class="footer0ullia" href="/cdn-cgi/l/email-protection#7e2a111a1a503a11101b073e1d1c0c1b501d1113">' +
      '<span class="__cf_email__" data-cfemail="7e2a111a1a503a11101b073e1d1c0c1b501d1113">[email&#160;protected]</span></a>';
    const out = rewriteCfEmails(html);
    expect(out).toContain('href="mailto:Todd.Doney@cbre.com"');
    expect(out).toContain(">Todd.Doney@cbre.com<");
    expect(out).not.toContain("email&#160;protected");
    expect(out).not.toContain("cdn-cgi");
  });
});

describe("enhanceFrozenHtml + css", () => {
  it("repairs the email links on the way out", () => {
    const html =
      '<a href="/cdn-cgi/l/email-protection#7e2a111a1a503a11101b073e1d1c0c1b501d1113">mail</a>';
    expect(enhanceFrozenHtml(html)).toContain('href="mailto:Todd.Doney@cbre.com"');
  });

  it("ships the reveal + anchor css", () => {
    expect(FROZEN_ENHANCE_CSS).toContain(".rd-fx-wait");
    expect(FROZEN_ENHANCE_CSS).toContain(".rd-fx-run");
    expect(FROZEN_ENHANCE_CSS).toContain("scroll-margin-top");
    expect(FROZEN_ENHANCE_CSS).toContain("prefers-reduced-motion");
  });

  it("re-centers the map plus/minus glyph relatively (both states)", () => {
    expect(FROZEN_ENHANCE_CSS).toContain(".map_icon_plusm:before{top:calc(50% - 7px)");
    expect(FROZEN_ENHANCE_CSS).toContain(
      '.map_icon[data-clicked="1"] .map_icon_plusm:before{top:50%;height:0}',
    );
  });
});

describe.each(pages)("the render-time patches on the committed %s template", (uid, tpl) => {
  // Rendered as production renders it: substitution, then the repairs.
  const page = () =>
    new DOMParser().parseFromString(enhanceFrozenHtml(substitute(tpl, new Map())), "text/html");

  it("asks no other host for fonts: Montserrat is self-hosted", () => {
    expect(tpl).not.toMatch(/<link\b[^>]*fonts\.(googleapis|gstatic)\.com/);
    expect(tpl).not.toMatch(/typekit|use\.blux/i);
  });

  it("links the privacy policy from the footer, once", () => {
    const links = [...page().querySelectorAll<HTMLAnchorElement>("footer a")];
    expect(links.filter((a) => a.getAttribute("href") === "/privacy")).toHaveLength(1);
  });

  it("names the menu toggle", () => {
    expect(tpl).toMatch(/<input id="navigation0-menuicon" type="checkbox" style/);
    expect(page().getElementById("navigation0-menuicon")?.getAttribute("aria-label")).toBe("Menu");
  });

  it("has exactly one h1, live's own (the splash's is its three stat lines)", () => {
    expect(page().querySelectorAll("h1")).toHaveLength(1);
  });

  it("marks one main landmark, the skip link's target", () => {
    const main = page().querySelectorAll('[role="main"]');
    expect(main).toHaveLength(1);
    expect(main[0]?.id).toBe("page-content");
  });

  it("puts the mobile menu button where live's script does at phone width", () => {
    expect(tpl).toContain(
      'class="navigation0-menu" style="right: 82px; top: 50%; margin-top: -10px;"',
    );
    expect(page().getElementById("navigation0-menu")?.getAttribute("style")).toBe(
      "right: 4px; top: 50%; margin-top: -10px;",
    );
  });

  it("sends Contact Us to the page's own footer, with JS or without", () => {
    const footer = page().querySelector("footer")?.id;
    expect(footer).toMatch(/^footer\d$/);
    const contact = [...page().querySelectorAll<HTMLAnchorElement>("nav a")].filter((a) =>
      a.classList.contains("data-hashlink"),
    );
    expect(contact.length).toBeGreaterThan(0);
    for (const a of contact) expect(a.getAttribute("href")).toBe(`#${footer}`);
    expect(page().querySelector('nav a[href="#"]')).toBeNull();
  });
});

describe("the repairs leave markup they do not target alone", () => {
  it.each([markMainLandmark, fixMenuButton, contactAnchor])("%o", (repair) => {
    expect(repair("<div>x</div>")).toBe("<div>x</div>");
  });

  it("contactAnchor reads the footer id from the page, not a constant", () => {
    const html =
      '<a class="navigation0ullia data-hashlink" href="#">Contact Us</a><footer id="footer1">';
    expect(contactAnchor(html)).toContain('href="#footer1"');
  });
});

describe("the headline face", () => {
  it("names the kit family for lstb and leaves other families alone", () => {
    expect(useKitSerif(".text0{font-family:lstb,serif;font-size:7px}")).toBe(
      '.text0{font-family:"freight-text-pro",serif;font-size:7px}',
    );
    expect(useKitSerif(".text2{font-family:lstb;}")).toBe(
      '.text2{font-family:"freight-text-pro";}',
    );
    expect(useKitSerif(".a{font-family:Montserrat,sans-serif}")).toBe(
      ".a{font-family:Montserrat,sans-serif}",
    );
  });

  it("leaves no lstb in any committed frozen stylesheet once useKitSerif runs", () => {
    // Read from disk: vitest stubs a CSS import, raw or not, to "".
    for (const [uid] of pages) {
      const css = readFileSync(`src/lib/frozen-page/frozen/${uid}.style.css`, "utf8");
      expect(css, uid).toMatch(/font-family:lstb/);
      expect(useKitSerif(css), uid).not.toMatch(/font-family:\s*lstb\b/);
      expect(useKitSerif(css), uid).toMatch(/font-family:"freight-text-pro"/);
    }
  });
});

describe("the home tiles link to their pages (MarkUp 12-17)", () => {
  const home = () =>
    new DOMParser().parseFromString(
      enhanceFrozenHtml(substitute(frozenArtifacts.home.template, new Map())),
      "text/html",
    );

  it("each of the three tiles is a named link to its page, as production renders it", () => {
    const links = [...home().querySelectorAll<HTMLAnchorElement>("[data-link] > a.rd-datalink")];
    const pairs = links.map((a) => [a.getAttribute("href"), a.getAttribute("aria-label")]);
    for (const pair of [
      ["/properties", "Properties"],
      ["/amenities", "Amenities"],
      ["/burbank", "Burbank"],
    ])
      expect(pairs).toContainEqual(pair);
  });

  it("leaves an unknown or unsafe target alone", () => {
    for (const html of [
      '<div id="a" data-link="javascript:alert(1)"><div class="block-holder">',
      '<div id="a" data-link="/elsewhere"><div class="block-holder">',
      '<div id="a" data-link="constructor"><div class="block-holder">',
    ])
      expect(linkDataLinks(html)).toBe(html);
  });
});
