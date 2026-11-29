"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  finishNavigation,
  isNavigationPending,
  startNavigation,
  subscribeNavigation,
} from "@/lib/navigation-progress";

/** How long a navigation may stay "pending" before the loader gives up (e.g. a click that did nothing). */
const SAFETY_MS = 8000;
/** Fast navigations never show the overlay; only the thin bar flashes. */
const OVERLAY_DELAY_MS = 250;

function useNavigationPending() {
  return useSyncExternalStore(
    subscribeNavigation,
    isNavigationPending,
    () => false,
  );
}

/**
 * Global page loader: a brand-coloured bar along the top plus a dimmed overlay with a spinner on
 * the content area while the next page's data is loading. Starts on any internal link click or
 * `useProgressRouter()` navigation and ends when the URL (path or query) changes.
 */
export function NavigationProgress() {
  const pending = useNavigationPending();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const url = `${pathname}?${searchParams.toString()}`;
  const lastUrl = useRef(url);
  const [showOverlay, setShowOverlay] = useState(false);
  const [phase, setPhase] = useState<"idle" | "pending" | "done">("idle");

  // The URL changing means the new page has rendered: navigation done.
  useEffect(() => {
    if (lastUrl.current !== url) {
      lastUrl.current = url;
      finishNavigation();
    }
  }, [url]);

  // Any same-origin link click starts the loader (sidebar, tabs, cards, back links…).
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor = (event.target as Element | null)?.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;
      const next = new URL(anchor.href, location.href);
      if (next.origin !== location.origin) return;
      if (
        next.pathname === location.pathname &&
        next.search === location.search
      )
        return; // hash-only or same page
      startNavigation();
    }
    function onPopState() {
      startNavigation();
    }
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPopState);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  // Bar phases: grow while pending, snap to full and fade when done, then reset without animating.
  useEffect(() => {
    function enterPending() {
      setPhase("pending");
    }
    function finish() {
      setPhase((p) => (p === "pending" ? "done" : p));
    }
    if (pending) {
      enterPending();
      return;
    }
    finish();
    const reset = setTimeout(() => setPhase("idle"), 400);
    return () => clearTimeout(reset);
  }, [pending]);

  // Overlay only after a short delay, and a safety stop so a dead click never leaves it stuck.
  useEffect(() => {
    if (!pending) {
      const clear = () => setShowOverlay(false);
      clear();
      return;
    }
    const overlayTimer = setTimeout(
      () => setShowOverlay(true),
      OVERLAY_DELAY_MS,
    );
    const safetyTimer = setTimeout(finishNavigation, SAFETY_MS);
    return () => {
      clearTimeout(overlayTimer);
      clearTimeout(safetyTimer);
    };
  }, [pending]);

  return (
    <>
      <div
        role="progressbar"
        aria-label="Loading page"
        aria-hidden={!pending}
        className={cn(
          "pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-brand",
          phase === "idle" && "scale-x-0 opacity-0 transition-none",
          phase === "pending" &&
            "scale-x-[0.85] opacity-100 transition-[scale,opacity] ease-out [transition-duration:6000ms,150ms]",
          phase === "done" &&
            "scale-x-100 opacity-0 transition-[scale,opacity] ease-out [transition-duration:150ms,300ms]",
        )}
      />
      <div
        aria-hidden
        className={cn(
          "pointer-events-none fixed inset-0 top-14 bottom-[calc(72px+env(safe-area-inset-bottom))] z-40 flex items-center justify-center bg-background/55 backdrop-blur-[1px] transition-opacity duration-200 md:top-0 md:bottom-0 md:left-16 lg:left-60 collapsed:lg:left-16",
          pending && showOverlay ? "opacity-100" : "opacity-0",
        )}
      >
        <div className="flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-medium shadow-sm">
          <Loader2 className="size-4 animate-spin text-brand" aria-hidden />
          Loading…
        </div>
      </div>
    </>
  );
}

/**
 * Drop-in for `useRouter()` whose push/replace also start the page loader. Use it for programmatic
 * navigations (month picker, filters/toggles, "after delete" redirects).
 */
export function useProgressRouter() {
  const router = useRouter();
  return useMemo(
    () => ({
      ...router,
      push: (href: string, options?: Parameters<typeof router.push>[1]) => {
        startNavigation();
        router.push(href, options);
      },
      replace: (
        href: string,
        options?: Parameters<typeof router.replace>[1],
      ) => {
        startNavigation();
        router.replace(href, options);
      },
    }),
    [router],
  );
}
