"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Animates its height to match whatever is inside, so swapping content (sign-in ↔ create account,
 * forgot-password view) slides smoothly instead of jumping. Height is `auto` until first measured,
 * so server rendering and the first paint are unaffected.
 */
export function AnimatedHeight({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    function measure() {
      setHeight(el!.getBoundingClientRect().height);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className={cn(
        "overflow-hidden transition-[height] duration-300 ease-out",
        className,
      )}
      style={{ height: height === null ? "auto" : height }}
    >
      <div ref={inner}>{children}</div>
    </div>
  );
}
