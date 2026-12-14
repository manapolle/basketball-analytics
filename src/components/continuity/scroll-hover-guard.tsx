"use client";

import { useEffect, useRef } from "react";

const SETTLE_MS = 150;
/** Past this many px the page counts as scrolled (header has content behind it). */
const SCROLLED_PX = 8;

/**
 * While the page scrolls, content slides under a resting cursor and keeps
 * firing hover: tooltips open and glide, cards lift and dim. During page
 * scroll a transparent shield covers the viewport so nothing underneath is
 * hovered until it settles. Only the page scroll counts, so a table or strip
 * scrolling on its own keeps its wheel target.
 *
 * The shield is one element on purpose: toggling an inherited property such
 * as pointer-events on body restyles every element on the page, twice per
 * scroll gesture.
 *
 * This also keeps `data-scrolled` on <html> (touch devices included): set once
 * the page is off the top. CSS uses it to stop the page-wash drift and to
 * frost the header only when content is behind it, which keeps frames cheap.
 * Only narrow selectors read the flag, and it flips rarely, so it doesn't
 * restyle the page.
 */
export function ScrollHoverGuard() {
  const shield = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = shield.current;
    const root = document.documentElement;
    const canHover = window.matchMedia("(hover: hover)").matches;
    let timer = 0;
    let scrolled = false;
    const syncScrolled = () => {
      const next = window.scrollY > SCROLLED_PX;
      if (next === scrolled) return;
      scrolled = next;
      root.toggleAttribute("data-scrolled", next);
    };
    const settle = () => {
      timer = 0;
      el?.removeAttribute("data-active");
    };
    const onScroll = () => {
      syncScrolled();
      if (!canHover) return;
      if (timer) window.clearTimeout(timer);
      else el?.setAttribute("data-active", "");
      timer = window.setTimeout(settle, SETTLE_MS);
    };
    syncScrolled();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(timer);
      root.removeAttribute("data-scrolled");
      el?.removeAttribute("data-active");
    };
  }, []);

  return <div ref={shield} aria-hidden data-scroll-shield />;
}
