"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useSmoothScroll } from "@/components/motion/SmoothScrollProvider";
import { SHELL } from "@/lib/content";

/**
 * The first-visit intro: the SecondChance mark draws in at the centre of the
 * hero ground, the wordmark rises out of a mask, a one-line description and
 * the site's purpose follow, a hairline fills as it "loads", and then the
 * screen splits along a teal seam to reveal the page. About 4.25 seconds end
 * to end; 2.4 seconds of plain fades for visitors who ask for reduced motion.
 *
 * Adapted from Animmaster's "Cinematic Loader Entrance" (Hero 20, Pack 003,
 * MIT; see ATTRIBUTION.md): its two clipped panels that part to uncover the
 * page are kept, its eight-second marquee is replaced with the brand mark and
 * copy, and its GSAP timeline is rewritten as CSS keyframes (app/preloader.css).
 *
 * Why CSS rather than a timeline: the head bootstrap marks <html> with
 * `data-intro="play"` before the body is parsed, so the keyframes start on the
 * very first paint, server-rendered, with no wait for JavaScript and no flash
 * of the page underneath. This component only does the housekeeping around
 * it: it holds the page still and unreachable while the intro plays, lets a
 * click or key press skip it, and removes it once the last keyframe ends.
 *
 * It plays once per visit (see PAGE_BOOTSTRAP in lib/pageBootstrap.ts): not on
 * in-app navigation, and not on a refresh.
 */

/** End of the full sequence, with a margin, in case animation events are lost. */
const FALLBACK_MS = 5200;
/** Length of the skip fade in preloader.css. */
const SKIP_MS = 380;
/** Keys that would scroll the page underneath. */
const SCROLL_KEYS = new Set([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"]);
/** Body children that hold no content and need not be made inert. */
const NON_CONTENT = new Set(["SCRIPT", "STYLE", "LINK", "NOSCRIPT", "TEMPLATE"]);

/* The first words a visitor reads about SecondChance, so they assume no prior
   knowledge: what it does, why, and where the data comes from. */
const DESCRIPTION = "Predicts which shelter animals are likely to wait the longest for a home.";
const PURPOSE = "So staff know which animals to help first.";
const SOURCE = "Live data from Austin Animal Center";

function splitWordmark(label: string): { first: string; second: string } {
  const at = label.indexOf("Chance");
  return at > 0 ? { first: label.slice(0, at), second: label.slice(at) } : { first: label, second: "" };
}

export function Preloader() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(true);
  const scroll = useSmoothScroll();

  useEffect(() => {
    const html = document.documentElement;
    const root = rootRef.current;
    if (!root || html.dataset.intro !== "play") {
      setMounted(false);
      return;
    }

    let finished = false;
    const timers: number[] = [];

    // Hold the page still underneath without touching overflow, so the
    // scrollbar does not vanish and shift the layout when the intro lifts.
    const blockScroll = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    const onKey = (event: KeyboardEvent) => {
      if (SCROLL_KEYS.has(event.key)) event.preventDefault();
      skip();
    };

    // Nothing behind the intro can take focus or be read out while it plays.
    // (The body also holds Next's streamed <script> tags; those are skipped.)
    const inerted = Array.from(document.body.children).filter(
      (el): el is HTMLElement =>
        el instanceof HTMLElement &&
        !NON_CONTENT.has(el.tagName) &&
        !el.contains(root) &&
        !el.hasAttribute("inert"),
    );
    for (const el of inerted) el.setAttribute("inert", "");

    const finish = () => {
      if (finished) return;
      finished = true;
      cleanup();
      html.dataset.intro = "done";
      scroll.scrollTo(0, { immediate: true });
      setMounted(false);
    };

    function skip() {
      if (finished || root?.dataset.skip === "true") return;
      if (root) root.dataset.skip = "true";
      timers.push(window.setTimeout(finish, SKIP_MS));
    }

    function cleanup() {
      window.removeEventListener("wheel", blockScroll, { capture: true });
      window.removeEventListener("touchmove", blockScroll, { capture: true });
      window.removeEventListener("keydown", onKey, { capture: true });
      root?.removeEventListener("pointerdown", skip);
      for (const el of inerted) el.removeAttribute("inert");
      for (const id of timers) window.clearTimeout(id);
    }

    window.addEventListener("wheel", blockScroll, { capture: true, passive: false });
    window.addEventListener("touchmove", blockScroll, { capture: true, passive: false });
    window.addEventListener("keydown", onKey, { capture: true });
    root.addEventListener("pointerdown", skip);

    // The root's own keyframe is the last to end (it hides the overlay). If it
    // already ended before hydration on a slow device, `finished` resolves at
    // once. A skip replaces it, which rejects the promise; the skip timer
    // finishes instead.
    const own = root.getAnimations?.().find((a) => a instanceof CSSAnimation) ?? null;
    if (own) {
      own.finished.then(finish, () => undefined);
    }
    timers.push(window.setTimeout(finish, FALLBACK_MS));

    // On unmount (and React's development double-run) release everything and
    // make sure a late animation callback from this run does nothing.
    return () => {
      if (finished) return;
      finished = true;
      cleanup();
    };
  }, [scroll]);

  if (!mounted) return null;

  const { first, second } = splitWordmark(SHELL.wordmark);
  const letters = [...first.split("").map((c) => ({ c, accent: false })), ...second.split("").map((c) => ({ c, accent: true }))];

  return (
    <div ref={rootRef} className="intro" aria-hidden="true">
      <div className="intro__half intro__half--top">
        <div className="intro__ground" />
      </div>
      <div className="intro__half intro__half--bottom">
        <div className="intro__ground" />
      </div>
      <div className="intro__seam" />

      <div className="intro__content">
        <div className="intro__mark">
          <span className="intro__glow" />
          <svg className="intro__ring" viewBox="0 0 100 100" focusable="false">
            <circle cx="50" cy="50" r="48" pathLength={1} />
          </svg>
          <Image
            src="/logo-mark-dark.png"
            alt=""
            width={218}
            height={214}
            priority
            className="intro__logo"
          />
        </div>

        <div className="intro__word">
          {letters.map(({ c, accent }, i) => (
            <span
              key={`${c}-${i}`}
              className={accent ? "intro__char intro__char--accent" : "intro__char"}
              style={{ "--i": i } as CSSProperties}
            >
              {c}
            </span>
          ))}
        </div>

        <p className="intro__line">{DESCRIPTION}</p>
        <p className="intro__purpose">{PURPOSE}</p>

        <div className="intro__foot">
          <span className="intro__bar">
            <span />
          </span>
          <span className="intro__caption">{SOURCE}</span>
        </div>
      </div>
    </div>
  );
}

export default Preloader;
