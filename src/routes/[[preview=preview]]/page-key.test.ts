import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/svelte";
import { tick } from "svelte";
import Page from "./[uid]/+page.svelte";
import HomePage from "./+page.svelte";

afterEach(() => cleanup());

// A Prismic preview refresh reruns `load` with the same uid and new data. The
// frozen page is keyed on the load result, so that refresh remounts it and
// `onMount` re-hydrates the sliders, masonry, map and film; keyed on the uid,
// `{@html}` would swap the DOM and nothing would re-bind.
const frozen = () => ({
  isPreviewSession: false,
  frozen: true as const,
  uid: "burbank",
  title: "Burbank",
  template: '<div class="frozen-root"><p>a</p></div>',
  styleCss: "",
  slots: [],
});

describe("frozen route key", () => {
  it.each([
    ["/[uid]", Page],
    ["/ (home)", HomePage],
  ])(
    "%s remounts the frozen markup when load returns new data for the same uid",
    async (_name, Route) => {
      const { container, rerender } = render(Route, { props: { data: frozen() } });
      const old = container.querySelector(".frozen-root");
      expect(old).not.toBeNull();
      await rerender({ data: frozen() });
      await tick();
      expect(container.querySelector(".frozen-root")).not.toBe(old);
    },
  );
});
