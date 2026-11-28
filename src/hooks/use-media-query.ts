"use client";

import { useEffect, useState } from "react";

/** Returns whether `query` matches; `undefined` until mounted (avoid hydration flicker). */
export function useMediaQuery(query: string): boolean | undefined {
  const [matches, setMatches] = useState<boolean | undefined>(undefined);

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatches(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);

  return matches;
}

/** Tailwind `md` breakpoint: dialogs on desktop, bottom sheets below. */
export function useIsDesktop(): boolean | undefined {
  return useMediaQuery("(min-width: 768px)");
}
