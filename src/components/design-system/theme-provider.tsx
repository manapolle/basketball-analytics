"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";

import {
  applyOwnerTheme,
  COLOR_SCHEME_KEY,
  isColorScheme,
  SURFACE_KEY,
  REDUCE_MOTION_KEY,
  type ColorScheme,
  type MotionPref,
  type SurfaceStyle,
} from "@/lib/owner-theme";

type OwnerThemeContextValue = {
  scheme: ColorScheme;
  surface: SurfaceStyle;
  motion: MotionPref;
  resolvedDark: boolean;
  setScheme: (scheme: ColorScheme) => void;
  setSurface: (surface: SurfaceStyle) => void;
  setMotion: (motion: MotionPref) => void;
};

const OwnerThemeContext = createContext<Omit<
  OwnerThemeContextValue,
  "resolvedDark"
> | null>(null);

function readScheme(): ColorScheme {
  if (typeof window === "undefined") return "system";
  const raw = localStorage.getItem(COLOR_SCHEME_KEY);
  return isColorScheme(raw) ? raw : "system";
}

function readSurface(): SurfaceStyle {
  if (typeof window === "undefined") return "glass";
  const raw = localStorage.getItem(SURFACE_KEY);
  if (raw === "solid") return "solid";
  return "glass";
}

function readMotion(): MotionPref {
  if (typeof window === "undefined") return "system";
  return localStorage.getItem(REDUCE_MOTION_KEY) === "reduce" ? "reduce" : "system";
}

const darkListeners = new Set<() => void>();
let darkObserver: MutationObserver | null = null;

/** One observer on <html class> shared by every theme consumer. */
function subscribeDarkClass(onChange: () => void) {
  darkListeners.add(onChange);
  if (!darkObserver) {
    darkObserver = new MutationObserver(() => darkListeners.forEach((fn) => fn()));
    darkObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }
  return () => {
    darkListeners.delete(onChange);
    if (darkListeners.size === 0) {
      darkObserver?.disconnect();
      darkObserver = null;
    }
  };
}

/**
 * Light/dark/surface flips used to snap: some elements had their own color
 * transitions, most had none, and charts re-colored a frame later from JS. So
 * parts of the page faded while the rest popped. Cross-fade the whole page
 * instead. The View Transitions API snapshots the old page, lets us flip
 * everything (React included) while it holds still, then fades to the new
 * one. Browsers without it get a short color transition on every element.
 */
function runThemeChange(update: () => void) {
  const root = document.documentElement;
  const reduced =
    root.hasAttribute("data-reduce-motion") ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced) {
    update();
    return;
  }
  const doc = document as Document & {
    startViewTransition?: (callback: () => Promise<void>) => unknown;
  };
  if (typeof doc.startViewTransition === "function") {
    doc.startViewTransition(async () => {
      update();
      // Let useSyncExternalStore consumers (charts) re-render off the new
      // <html class> before the new snapshot is taken.
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    });
    return;
  }
  root.classList.add("theme-fade");
  update();
  window.setTimeout(() => root.classList.remove("theme-fade"), 360);
}

const readDarkClass = () => document.documentElement.classList.contains("dark");
/** Server HTML is always light; the boot script may add `dark` before hydration. */
const serverDarkClass = () => false;

export function OwnerThemeProvider({ children }: { children: ReactNode }) {
  const [scheme, setSchemeState] = useState<ColorScheme>("system");
  const [surface, setSurfaceState] = useState<SurfaceStyle>("glass");
  const [motion, setMotionState] = useState<MotionPref>("system");
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setSchemeState(readScheme());
    setSurfaceState(readSurface());
    setMotionState(readMotion());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      applyOwnerTheme({
        scheme,
        surface,
        motion,
        prefersDark: media.matches,
      });
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [hydrated, scheme, surface, motion]);

  const latest = useRef({ scheme, surface, motion });
  latest.current = { scheme, surface, motion };

  const change = useCallback(
    (patch: Partial<{ scheme: ColorScheme; surface: SurfaceStyle }>) => {
      runThemeChange(() => {
        const nextScheme = patch.scheme ?? latest.current.scheme;
        const nextSurface = patch.surface ?? latest.current.surface;
        applyOwnerTheme({
          scheme: nextScheme,
          surface: nextSurface,
          motion: latest.current.motion,
          prefersDark: window.matchMedia("(prefers-color-scheme: dark)").matches,
        });
        flushSync(() => {
          if (patch.scheme) setSchemeState(patch.scheme);
          if (patch.surface) setSurfaceState(patch.surface);
        });
      });
    },
    []
  );

  const setScheme = useCallback(
    (next: ColorScheme) => {
      localStorage.setItem(COLOR_SCHEME_KEY, next);
      change({ scheme: next });
    },
    [change]
  );

  const setSurface = useCallback(
    (next: SurfaceStyle) => {
      localStorage.setItem(SURFACE_KEY, next);
      change({ surface: next });
    },
    [change]
  );

  const setMotion = useCallback((next: MotionPref) => {
    if (next === "reduce") localStorage.setItem(REDUCE_MOTION_KEY, "reduce");
    else localStorage.removeItem(REDUCE_MOTION_KEY);
    setMotionState(next);
  }, []);

  const value = useMemo(
    () => ({ scheme, surface, motion, setScheme, setSurface, setMotion }),
    [scheme, surface, motion, setScheme, setSurface, setMotion]
  );

  return (
    <OwnerThemeContext.Provider value={value}>
      {children}
    </OwnerThemeContext.Provider>
  );
}

/**
 * `resolvedDark` is read per consumer from the store, not from context: React
 * then hydrates every boundary (including late streamed ones) against the
 * light server snapshot and updates right after, so dark mode never mismatches.
 */
export function useOwnerTheme(): OwnerThemeContextValue {
  const ctx = useContext(OwnerThemeContext);
  const resolvedDark = useSyncExternalStore(
    subscribeDarkClass,
    readDarkClass,
    serverDarkClass
  );
  if (!ctx) {
    throw new Error("useOwnerTheme must be used within OwnerThemeProvider");
  }
  return useMemo(() => ({ ...ctx, resolvedDark }), [ctx, resolvedDark]);
}
