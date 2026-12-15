// The home page's film overlay, as live's custom script (the builder's
// `custom_d5695787`) runs it, rebuilt here because the builder's runtime is
// gone. The frozen template keeps live's markup: a hidden, fixed, full-screen
// `#custom-video-overlay` holding a `<video>` and a CLOSE button, and the play
// icon's block beside "13 Buildings / 3,200,000 SF / Endless Possibilities".
//
// Live's behaviour, kept: a click on the play block shows the overlay (a
// 0.5s fade) and plays the film from the start, with sound, because the
// visitor asked for it; a click anywhere on the overlay, or the film ending,
// pauses it and fades it out. At 1024px and below (and on iOS) live plays a
// smaller cut; the template names it in `data-mobile-src` (seed EXTRA_SLOTS).
//
// Added, because live's play icon is a bare `div` with a click handler and
// its overlay traps nobody: the play block is a named button reachable by
// keyboard (Enter or Space), focus moves to CLOSE when the film opens and back
// to the play button when it closes, Tab stays on CLOSE while it is open,
// Escape closes it, and CLOSE is named.

export const TRIGGER_ID = "page-block-0-item-1-item-1-item-0";
export const OVERLAY_ID = "custom-video-overlay";
export const PLAY_LABEL = "Play the Burbank Portfolio film";

/** Live's test for the mobile cut (its script, verbatim in intent). */
export function wantsMobileCut(width: number, userAgent: string): boolean {
  return width <= 1024 || /iPad|iPhone|iPod/.test(userAgent);
}

export function hydrateSplashFilm(root: Document = document): () => void {
  const trigger = root.getElementById(TRIGGER_ID);
  const overlay = root.getElementById(OVERLAY_ID);
  const video = overlay?.querySelector("video");
  if (!trigger || !overlay || !video) return () => {};
  const close = overlay.querySelector<HTMLElement>("#close-layer-button");

  const mobile = video.getAttribute("data-mobile-src");
  if (mobile && wantsMobileCut(window.innerWidth, navigator.userAgent)) video.src = mobile;

  trigger.setAttribute("role", "button");
  trigger.setAttribute("tabindex", "0");
  trigger.setAttribute("aria-label", PLAY_LABEL);
  trigger.style.cursor = "pointer";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("aria-label", "The Burbank Portfolio film");
  close?.setAttribute("aria-label", "Close the film");

  let timer: ReturnType<typeof setTimeout> | undefined;
  let open = false;

  const show = () => {
    clearTimeout(timer);
    open = true;
    overlay.style.display = "";
    timer = setTimeout(() => (overlay.style.opacity = "1"), 10);
    video.currentTime = 0;
    void video.play().catch(() => {});
    close?.focus();
  };
  const hide = () => {
    if (!open) return;
    open = false;
    video.pause();
    overlay.style.opacity = "0";
    clearTimeout(timer);
    timer = setTimeout(() => (overlay.style.display = "none"), 500);
    trigger.focus();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      show();
    }
  };
  // While the film is open the dialog is modal: Escape closes it, and Tab
  // stays on CLOSE, its only control (the film has no controls, as on live).
  const onEscape = (e: KeyboardEvent) => {
    if (!open) return;
    if (e.key === "Escape") hide();
    else if (e.key === "Tab") {
      e.preventDefault();
      close?.focus();
    }
  };

  trigger.addEventListener("click", show);
  trigger.addEventListener("keydown", onKey);
  overlay.addEventListener("click", hide);
  video.addEventListener("ended", hide);
  root.addEventListener("keydown", onEscape);
  return () => {
    clearTimeout(timer);
    trigger.removeEventListener("click", show);
    trigger.removeEventListener("keydown", onKey);
    overlay.removeEventListener("click", hide);
    video.removeEventListener("ended", hide);
    root.removeEventListener("keydown", onEscape);
  };
}
