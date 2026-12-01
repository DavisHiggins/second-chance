/**
 * Runs as an inline script in <head>, before the body is parsed and before any
 * bundle loads. Two decisions have to be made that early:
 *
 * 1. Scroll restoration. Every page load, refresh and route change opens at the
 *    very top. The browser's own restoration runs on refresh and can land after
 *    React has hydrated, so it is switched off here, before it gets the chance.
 *    SmoothScrollProvider then pins the top on every route change.
 *
 * 2. The intro. The preloader plays once per visit (per browser tab session),
 *    never on in-app navigation and never on a refresh. Deciding here, and
 *    marking the result on <html>, lets the intro's CSS start on the very first
 *    paint, so there is no flash of the page before it and no blank frame
 *    while the JavaScript loads. If storage is unavailable the intro is skipped
 *    rather than risked.
 *
 * This module has no "use client" marker on purpose: the layout (a server
 * component) reads the string, and the Preloader reads the key.
 */

export const INTRO_STORAGE_KEY = "secondchance:intro-played";

export const PAGE_BOOTSTRAP = `(function(){try{if("scrollRestoration" in history){history.scrollRestoration="manual";}}catch(e){}try{var d=document.documentElement;var s=window.sessionStorage;if(s.getItem("${INTRO_STORAGE_KEY}")){d.setAttribute("data-intro","done");}else{s.setItem("${INTRO_STORAGE_KEY}","1");d.setAttribute("data-intro","play");}}catch(e){}})();`;
