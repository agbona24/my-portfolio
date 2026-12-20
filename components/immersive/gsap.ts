"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
  // Mobile browsers resize the viewport as the URL bar shows and hides; don't
  // recalculate every scene each time that happens.
  ScrollTrigger.config({ ignoreMobileResize: true });
}

/**
 * Breakpoints shared by every scene. Pinned and horizontal scenes only run on
 * `desktop`; `compact` gets scrubbed 3D depth scenes without pinning; `reduce`
 * renders everything static. gsap.matchMedia reverts each branch (and its
 * ScrollTriggers) automatically.
 */
export const MQ = {
  desktop: "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
  compact: "(max-width: 1023px) and (prefers-reduced-motion: no-preference)",
  motion: "(prefers-reduced-motion: no-preference)",
} as const;

/** Fired on window when the opening title sequence has finished (or was skipped). */
export const TITLES_DONE = "im:titles-done";

/** Run `fn` once the opening title sequence is out of the way. */
export function afterTitles(fn: () => void) {
  if (typeof window === "undefined") return () => {};
  if (document.documentElement.dataset.titles !== "running") {
    fn();
    return () => {};
  }
  window.addEventListener(TITLES_DONE, fn, { once: true });
  return () => window.removeEventListener(TITLES_DONE, fn);
}

/**
 * Rack focus: text pulls from soft and far to sharp, like a focus puller
 * finding the subject. Plays once when the element enters.
 */
export function rackFocus(targets: gsap.TweenTarget, trigger: Element | undefined, opts: { stagger?: number; start?: string } = {}) {
  return gsap.from(targets, {
    opacity: 0,
    y: 40,
    filter: "blur(14px)",
    scale: 1.04,
    stagger: opts.stagger ?? 0.08,
    duration: 1.3,
    ease: "expo.out",
    clearProps: "filter",
    scrollTrigger: { trigger, start: opts.start ?? "top 82%" },
  });
}

/**
 * Touch-screen 3D: each element swings in from depth as it scrolls up the
 * screen and tilts away as it leaves, scrubbed to the finger. No pinning,
 * so mobile scrolling stays native.
 */
export function depthScroll(
  el: Element,
  opts: { rotateX?: number; rotateY?: number; z?: number; exit?: boolean; origin?: string } = {},
) {
  const { rotateX = 38, rotateY = 0, z = -260, exit = true, origin = "50% 60%" } = opts;
  gsap.set(el, { transformPerspective: 1100, transformOrigin: origin, force3D: true });
  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: { trigger: el, start: "top bottom", end: exit ? "bottom top" : "top 45%", scrub: 0.6 },
  });
  tl.fromTo(el, { rotateX, rotateY, z, opacity: 0.15 }, { rotateX: 0, rotateY: 0, z: 0, opacity: 1, duration: exit ? 0.45 : 1 });
  if (exit) {
    tl.to(el, { duration: 0.25 }).to(el, { rotateX: -16, z: -140, opacity: 0.35, duration: 0.3 });
  }
  return tl;
}

export { gsap, ScrollTrigger, useGSAP };
