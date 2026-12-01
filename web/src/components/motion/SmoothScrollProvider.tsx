"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import { gsap, ScrollTrigger, prefersReducedMotion } from "./gsapSetup";

/**
 * Smooth wheel scrolling, one instance for the document.
 *
 * Adapted from the Animaster pack's Next.js Lenis wrapper (Scroll Animation
 * 56, `fall-master/src/components/SmoothScroll/Lenis.jsx`; see
 * ATTRIBUTION.md) and tuned to the settings inspected on the deployed
 * Higgins Building Group site: 1.1s exponential ease-out, wheel multiplier 1,
 * touch multiplier 1.5. Two things matter about how it is wired:
 *
 * - GSAP's ticker is the only animation loop. Lenis is driven from it with
 *   `autoRaf` off, and every scroll event is forwarded to ScrollTrigger, so
 *   there is one RAF owner and one scroll position for the whole product.
 * - Touch scrolling stays native (`syncTouch` off). Smoothing a finger is the
 *   fastest way to make a data table feel broken on a phone.
 *
 * Nested scrollers are detected rather than declared: `allowNestedScroll`
 * lets Lenis check whether the element under the pointer can actually scroll
 * in the gesture's direction, and only then hands the wheel to it. A wide
 * table that scrolls sideways therefore still lets a vertical wheel move the
 * page. The drawers still carry `data-lenis-prevent` as a belt-and-braces
 * opt-out, but ordinary `overflow-x-auto` wrappers must not: marking them
 * made Lenis ignore the wheel over most of the queue and planner, so its
 * in-flight animation fought the browser's native scroll.
 *
 * Every page opens at its very top, on desktop and on phones:
 *
 * - A route change lands at the top of the new page (or at its hash target,
 *   when a link asks for one). The position is pinned before paint, then again
 *   on the next two frames, because Next's router, a Lenis frame still in
 *   flight from the previous page, or the browser can each move it after the
 *   commit. The re-pin stands down the moment the visitor scrolls.
 * - A refresh lands at the top of the current page, even when the URL has a
 *   hash. The browser's own restoration is switched off in <head>
 *   (`PAGE_BOOTSTRAP`), and the top is pinned again once the page has loaded,
 *   which is when browsers apply a restored position.
 * - Clicking a link to the page already open scrolls smoothly back to its top.
 */

interface SmoothScroll {
  stop: () => void;
  start: () => void;
  scrollTo: (target: number | string | HTMLElement, options?: { immediate?: boolean; offset?: number }) => void;
}

const SmoothScrollContext = createContext<SmoothScroll | null>(null);

/** Height of the sticky header plus breathing room, for hash targets. */
const HASH_OFFSET = -88;

/** Gestures that mean the visitor has taken over the scroll position. */
const INTERACTION_EVENTS = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

const NOOP: SmoothScroll = {
  stop: () => undefined,
  start: () => undefined,
  scrollTo: (target, options) => {
    if (typeof window === "undefined") return;
    const behavior: ScrollBehavior = options?.immediate ? "instant" : "smooth";
    if (typeof target === "number") {
      window.scrollTo({ top: target, behavior });
      return;
    }
    const node = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
    if (!node) return;
    const top = node.getBoundingClientRect().top + window.scrollY + (options?.offset ?? 0);
    window.scrollTo({ top: Math.max(0, top), behavior });
  },
};

export function useSmoothScroll(): SmoothScroll {
  return useContext(SmoothScrollContext) ?? NOOP;
}

/** Keep the browser from restoring an old position on its own. */
function disableNativeRestoration(): void {
  if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
}

/** The very top of the document, now, with no animation. */
function pinTop(lenis: Lenis | null): void {
  lenis?.scrollTo(0, { immediate: true, force: true });
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

function isReload(): boolean {
  const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return entry?.type === "reload";
}

function hashTarget(): HTMLElement | null {
  const hash = window.location.hash;
  return hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
}

export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);
  const firstRoute = useRef(true);
  const pathname = usePathname();

  useEffect(() => {
    if (prefersReducedMotion()) return;
    // A coarse pointer means wheel smoothing has nothing to smooth.
    if (window.matchMedia("(hover: none) and (pointer: coarse)").matches) return;

    const lenis = new Lenis({
      duration: 1.1,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.5,
      syncTouch: false,
      autoRaf: false,
      anchors: true,
      allowNestedScroll: true,
      prevent: (node) => node.hasAttribute("data-lenis-prevent"),
    });
    lenisRef.current = lenis;

    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Every route opens at its very top; see the note at the top of the file.
  useLayoutEffect(() => {
    disableNativeRestoration();
    const initial = firstRoute.current;
    firstRoute.current = false;

    // A refresh always goes to the top. A link (or a first visit) that names a
    // hash goes to that section instead.
    const target = initial && isReload() ? null : hashTarget();
    if (target) {
      const lenis = lenisRef.current;
      if (lenis) lenis.scrollTo(target, { immediate: true, force: true, offset: HASH_OFFSET });
      else NOOP.scrollTo(target, { immediate: true, offset: HASH_OFFSET });
      return;
    }

    pinTop(lenisRef.current);

    let interacted = false;
    const standDown = () => {
      interacted = true;
    };
    const repin = () => {
      if (!interacted) pinTop(lenisRef.current);
    };
    for (const name of INTERACTION_EVENTS) window.addEventListener(name, standDown, { passive: true });

    let second = 0;
    const first = requestAnimationFrame(() => {
      repin();
      second = requestAnimationFrame(repin);
    });
    // On the first load the browser applies any restored position around the
    // load event, which can come after hydration.
    const onLoad = () => repin();
    if (initial && document.readyState !== "complete") window.addEventListener("load", onLoad, { once: true });

    return () => {
      cancelAnimationFrame(first);
      cancelAnimationFrame(second);
      window.removeEventListener("load", onLoad);
      for (const name of INTERACTION_EVENTS) window.removeEventListener(name, standDown);
    };
  }, [pathname]);

  // Next records its router state with history.replaceState after the commit;
  // assert manual restoration again once that has happened.
  useEffect(() => {
    disableNativeRestoration();
  }, [pathname]);

  // A page restored from the back/forward cache keeps its old position. Send it
  // to the top like any other arrival.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      disableNativeRestoration();
      pinTop(lenisRef.current);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  // A route change can swap a tall page for a short one. Give ScrollTrigger a
  // frame to see the new layout so its positions are not the old page's.
  useEffect(() => {
    const frame = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  const api = useMemo<SmoothScroll>(
    () => ({
      stop: () => lenisRef.current?.stop(),
      start: () => lenisRef.current?.start(),
      scrollTo: (target, options) => {
        const lenis = lenisRef.current;
        if (lenis) lenis.scrollTo(target, options);
        else NOOP.scrollTo(target, options);
      },
    }),
    [],
  );

  // A plain click on a link to the page already open (the logo on the
  // dashboard, the current item in the menu) is a request to start over at
  // the top. Next does not count it as a route change, so it is handled here.
  // Filter links change the query string and are left alone, as are hash
  // links, new tabs, downloads and modified clicks.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if ((anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      const here = window.location;
      if (url.origin !== here.origin || url.pathname !== here.pathname || url.search !== here.search || url.hash) {
        return;
      }
      if (window.scrollY > 0) api.scrollTo(0);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [api]);

  return <SmoothScrollContext.Provider value={api}>{children}</SmoothScrollContext.Provider>;
}

export default SmoothScrollProvider;
