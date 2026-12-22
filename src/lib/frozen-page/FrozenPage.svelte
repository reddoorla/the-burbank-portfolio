<script lang="ts">
  import { onDestroy, onMount } from "svelte";

  import { afterNavigate } from "$app/navigation";

  import { enhanceFrozenHtml, FROZEN_ENHANCE_CSS, useKitSerif } from "$lib/frozen-page/enhance";
  import { hydrateCarousels } from "$lib/frozen-page/carousel";
  import { hydrateFrozenMap } from "$lib/frozen-page/frozen-map";
  import { glideOnceLoaded } from "$lib/frozen-page/glide";
  import { hydrateMasonry } from "$lib/frozen-page/masonry";
  import { hydrateSplashFilm } from "$lib/frozen-page/splash-film";
  import type { ImageBoxFile } from "$lib/frozen-page/image-size";
  import { imageSizeCss, substitute, styleTag, type SlotValue } from "$lib/frozen-page/substitute";

  // A frozen page = the live page's own settled markup (byte-faithful layout,
  // 316 inline styles) with editable leaves tokenized. We inject the extracted
  // <style> and substitute the tokens with current content, so the
  // render matches the live site exactly while copy/images stay CMS-editable.

  interface FrozenSlot {
    key: string;
    kind: "text" | "image";
    text?: string;
    url?: string;
    alt?: string;
    width?: number;
    height?: number;
  }

  let {
    template,
    styleCss,
    imageBoxes,
    slots,
    hideNavAtTop = false,
  }: {
    /** Tokenized `<body>` inner HTML from the freeze (repo build artifact). */
    template: string;
    /** Extracted `<style>` block + reveal-force override. */
    styleCss: string;
    /** The measured image boxes, which size each image request. */
    imageBoxes?: ImageBoxFile | undefined;
    /** Content slots: image → resolved url, text → HTML-safe string. */
    slots: FrozenSlot[];
    /** `/` only: live hides the nav until the page scrolls past 600px. */
    hideNavAtTop?: boolean;
  } = $props();

  const values = $derived(
    new Map<string, SlotValue>(
      slots.map((s) => [
        s.key,
        s.kind === "image"
          ? { url: s.url, alt: s.alt, width: s.width, height: s.height }
          : { text: s.text },
      ]),
    ),
  );
  const html = $derived(enhanceFrozenHtml(substitute(template, values, imageBoxes)));
  const sizeCss = $derived(imageSizeCss(template, values, imageBoxes));

  // Progressive enhancement on the frozen markup (the bare frozen route owns
  // the whole document, so page-scoped document queries are safe here):
  // 1. Scroll-reveal: the freeze force-bakes every `.block-effects` element
  //    visible (right for no-JS/SEO/reduced-motion). With JS + motion allowed,
  //    re-arm a fade-up for elements still below the fold — never above-fold
  //    ones, so nothing already visible ever flashes. It runs in afterNavigate
  //    (below), not onMount, so it can tell a Back/Forward from a visit
  //    (review round 2).
  // 2. Map and slider: see the calls below.
  onMount(() => {
    const cleanups: (() => void)[] = [];

    // In-page links glide once the page has loaded, not before (glide.ts).
    cleanups.push(glideOnceLoaded());

    // Sticky nav: live's runtime (`fixed:"sticky-over"`,
    // `stickyScrollOffset:600`) flips the nav from its settled
    // position:absolute to fixed once the page has scrolled past 600px
    // (measured 12-15 at 1440: absolute at 599, fixed at 601). On `/` its
    // custom script (the builder's `custom_0a61e9db`) also keeps the nav invisible until
    // then; a keyboard user who tabs into it still sees it (FROZEN_ENHANCE_CSS).
    // The nav is out of flow either way, so the flip never shifts layout.
    const stickyNav = document.querySelector<HTMLElement>('nav[data-type^="sticky"]');
    if (stickyNav) {
      const pin = () => {
        const pinned = window.scrollY > 600;
        stickyNav.style.position = pinned ? "fixed" : "absolute";
        stickyNav.classList.toggle("rd-nav-hidden", hideNavAtTop && !pinned);
      };
      pin();
      window.addEventListener("scroll", pin, { passive: true });
      cleanups.push(() => window.removeEventListener("scroll", pin));
    }

    cleanups.push(hydrateSplashFilm());

    // Mobile menu: the hamburger is a pure-CSS checkbox hack, so without
    // the live site's JS the overlay stays open after tapping an anchor. Close it on
    // any nav-link click.
    const menuToggle = document.querySelector<HTMLInputElement>('input[id$="-menuicon"]');
    if (menuToggle) {
      const closeMenu = (e: Event) => {
        if ((e.target as HTMLElement).closest("a")) menuToggle.checked = false;
      };
      document.addEventListener("click", closeMenu);
      cleanups.push(() => document.removeEventListener("click", closeMenu));
    }

    // The Burbank map, drawn with MapLibre into the freeze's map mount, and
    // its legend chips (frozen-map.ts).
    cleanups.push(hydrateFrozenMap());

    // The sliders: the freeze pins each to its first slide; this rebinds
    // their arrows and auto-advance (carousel.ts).
    cleanups.push(hydrateCarousels());
    cleanups.push(hydrateMasonry());

    return () => {
      for (const fn of cleanups) fn();
    };
  });

  // Scroll-reveal, armed once per mount, after the navigation that mounted the
  // page. On Back/Forward (`popstate`) nothing is armed: the visitor has seen
  // the page. Reading the fold here instead was not reliable in practice:
  // kit's source restores the scroll before this callback, and a run with a
  // 500ms stay read scrollY 3000 here, but a Back taken straight after the
  // click read 0 here and 3000 afterwards (review rounds 2 and 3). Arming at
  // scrollY 0 fades in the blocks in view and leaves the blocks above it
  // hidden until scrolled back to.
  let revealArmed = false;
  let io: IntersectionObserver | undefined;
  afterNavigate((navigation) => {
    if (revealArmed) return;
    revealArmed = true;
    if (navigation.type === "popstate") return;
    const reduced =
      typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || typeof IntersectionObserver === "undefined") return;
    io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          io?.unobserve(el);
          requestAnimationFrame(() => {
            el.classList.add("rd-fx-run");
            el.classList.remove("rd-fx-wait");
          });
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    // Only elements FULLY below the viewport animate — anything partially
    // visible at load stays put (hiding it would blink: wait-class, then an
    // immediate IO reveal).
    for (const el of document.querySelectorAll<HTMLElement>(".block-effects")) {
      if (el.getBoundingClientRect().top > window.innerHeight) {
        el.classList.add("rd-fx-wait");
        io.observe(el);
      }
    }
  });
  onDestroy(() => io?.disconnect());
</script>

<svelte:head>
  <link rel="preconnect" href="https://use.typekit.net" crossorigin="anonymous" />
  <link rel="preconnect" href="https://p.typekit.net" crossorigin="anonymous" />
  <link rel="stylesheet" href="https://use.typekit.net/noj4tji.css" />
  <!-- eslint-disable-next-line svelte/no-at-html-tags -- trusted freeze-emitted style block (build-time, no user input) -->
  {@html styleTag(useKitSerif(styleCss) + FROZEN_ENHANCE_CSS + sizeCss)}
</svelte:head>

<!-- eslint-disable-next-line svelte/no-at-html-tags -- trusted freeze template; tokens substituted for CMS content -->
{@html html}
