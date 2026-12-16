import { render, cleanup } from "@testing-library/svelte";
import { describe, it, expect, afterEach } from "vitest";
import FrozenPage from "./FrozenPage.svelte";

afterEach(() => cleanup());

describe("FrozenPage", () => {
  it("substitutes text + background-image slots, leaks no token", () => {
    const { container } = render(FrozenPage, {
      props: {
        template: `<div class="frozen-root"><h1>⟦t:s0.t0⟧</h1><div class="bg" style="background-image:url(⟦i:s0.i0⟧)"></div></div>`,
        styleCss: ".x{color:red}",
        slots: [
          { key: "s0.t0", kind: "text", text: "Distinguished Design" },
          { key: "s0.i0", kind: "image", url: "https://img.prismic.io/x.jpg" },
        ],
      },
    });
    expect(container.querySelector("h1")?.textContent).toBe("Distinguished Design");
    expect(container.querySelector(".bg")?.getAttribute("style")).toContain(
      "url('https://img.prismic.io/x.jpg')",
    );
    expect(container.innerHTML).not.toContain("⟦");
    // The freeze's stylesheet lands in the head: without it the page renders
    // unstyled and nothing else here would notice.
    expect(document.head.innerHTML).toContain(".x{color:red}");
  });

  it("renders missing slots as empty without leaving a raw token", () => {
    const { container } = render(FrozenPage, {
      props: {
        template: `<div class="frozen-root"><p>⟦t:absent⟧</p></div>`,
        styleCss: "",
        slots: [],
      },
    });
    expect(container.innerHTML).not.toContain("⟦");
  });

  it("sizes a background from its box, in the markup and in the head's tier rules", () => {
    const url = "https://images.prismic.io/r/hero.jpg?auto=format,compress";
    const { container } = render(FrozenPage, {
      props: {
        template: `<div class="frozen-root"><div class="bg" style="background-image:url(⟦i:s0.i0⟧)"></div></div>`,
        styleCss: "",
        imageBoxes: { viewport: 1440, boxes: { "s0.i0": { w: 1440, h: 810, source: 4048 } } },
        slots: [{ key: "s0.i0", kind: "image", url }],
      },
    });
    expect(container.querySelector(".bg")?.getAttribute("style")).toContain(`${url}&w=2880`);
    expect(document.head.innerHTML).toContain(`${url}&w=960`);
  });
});
