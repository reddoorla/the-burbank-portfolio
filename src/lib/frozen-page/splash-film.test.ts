import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enhanceFrozenHtml } from "./enhance";
import { frozenArtifacts } from "./artifacts";
import { substitute } from "./substitute";
import {
  hydrateSplashFilm,
  OVERLAY_ID,
  PLAY_LABEL,
  TRIGGER_ID,
  wantsMobileCut,
} from "./splash-film";

const FILM = "https://cdn.example/film.mp4";
const MOBILE = "https://cdn.example/film-mobile.mp4";

const mount = () => {
  const template = frozenArtifacts.home!.template;
  const film = /<video src="⟦i:([\w.]+)⟧" data-mobile-src/.exec(template)![1]!;
  document.body.innerHTML = enhanceFrozenHtml(
    substitute(
      template,
      new Map([
        [film, { url: FILM }],
        ["x.film_mobile", { url: MOBILE }],
      ]),
    ),
  );
  const video = document.querySelector<HTMLVideoElement>(`#${OVERLAY_ID} video`)!;
  video.play = vi.fn(() => Promise.resolve());
  video.pause = vi.fn();
  return {
    trigger: document.getElementById(TRIGGER_ID)!,
    overlay: document.getElementById(OVERLAY_ID)!,
    close: document.getElementById("close-layer-button")!,
    video,
  };
};
const key = (el: EventTarget, k: string) => {
  const e = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
};

describe("wantsMobileCut", () => {
  it("is live's test: 1024px and narrower, or iOS", () => {
    expect(wantsMobileCut(1024, "")).toBe(true);
    expect(wantsMobileCut(1025, "")).toBe(false);
    expect(wantsMobileCut(1440, "Mozilla/5.0 (iPad; CPU OS 17_0)")).toBe(true);
  });
});

describe("the splash film", () => {
  let cleanup = () => {};
  beforeEach(() => {
    vi.useFakeTimers();
    window.innerWidth = 1440;
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  it("finds live's play block and overlay in the committed template", () => {
    const { trigger, overlay, close, video } = mount();
    expect(trigger).not.toBeNull();
    expect(overlay.style.display).toBe("none");
    expect(close).not.toBeNull();
    expect(video.getAttribute("src")).toBe(FILM);
  });

  it("makes the play block a named button reachable by keyboard", () => {
    const { trigger, overlay, close } = mount();
    cleanup = hydrateSplashFilm();
    expect(trigger.getAttribute("role")).toBe("button");
    expect(trigger.getAttribute("tabindex")).toBe("0");
    expect(trigger.getAttribute("aria-label")).toBe(PLAY_LABEL);
    expect(overlay.getAttribute("role")).toBe("dialog");
    expect(close.getAttribute("aria-label")).toBe("Close the film");
  });

  it("opens on Enter from the start, with focus on CLOSE, and fades in", async () => {
    const { trigger, overlay, close, video } = mount();
    cleanup = hydrateSplashFilm();
    video.currentTime = 12;
    expect(key(trigger, "Enter").defaultPrevented).toBe(true);
    expect(overlay.style.display).toBe("");
    expect(video.currentTime).toBe(0);
    expect(video.play).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(close);
    await vi.advanceTimersByTimeAsync(10);
    expect(overlay.style.opacity).toBe("1");
  });

  it("keeps Tab on CLOSE while open, and leaves Tab alone once closed", async () => {
    const { trigger, close } = mount();
    cleanup = hydrateSplashFilm();
    trigger.click();
    expect(key(document.body, "Tab").defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(close);
    key(document, "Escape");
    expect(key(document.body, "Tab").defaultPrevented).toBe(false);
  });

  it("closes on Escape, a click or the film's end: pauses, fades out, hides, returns focus", async () => {
    for (const how of ["escape", "click", "ended"] as const) {
      const { trigger, overlay, video } = mount();
      cleanup = hydrateSplashFilm();
      trigger.click();
      if (how === "escape") key(document, "Escape");
      if (how === "click") overlay.click();
      if (how === "ended") video.dispatchEvent(new Event("ended"));
      expect(video.pause, how).toHaveBeenCalledOnce();
      expect(overlay.style.opacity, how).toBe("0");
      expect(document.activeElement, how).toBe(trigger);
      await vi.advanceTimersByTimeAsync(500);
      expect(overlay.style.display, how).toBe("none");
      cleanup();
    }
  });

  it("plays the mobile cut at 1024px and narrower", () => {
    window.innerWidth = 1024;
    const { video } = mount();
    cleanup = hydrateSplashFilm();
    expect(video.src).toBe(MOBILE);
  });

  it("does nothing on a page without the overlay", () => {
    document.body.innerHTML = "<div>no film</div>";
    expect(() => hydrateSplashFilm()()).not.toThrow();
  });
});
